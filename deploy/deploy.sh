#!/usr/bin/env bash
# Publish the AI interviewer (voice/) to the Lightsail box.
#
#   deploy/deploy.sh            build the image here, load it on the box, switch to it
#   deploy/deploy.sh --setup    the same, and first write ~/ai-interviewer/env on the
#                               box if it is missing (the OpenAI key, copied on the
#                               box from Delta Drills' env file; it never leaves the box)
#   deploy/deploy.sh --rollback switch back to the image that ran before the current one,
#                               with the compose.yml it ran with (data is left as it is)
#
# A publish that does not answer afterwards (inside the box, then from outside,
# then OpenAI with the key on the box) goes back by itself to the image and the
# compose.yml that were running.
#
# On the box, all under ~/ai-interviewer:
#   compose.yml                 the running release's copy of deploy/compose.yml
#   compose.prev.yml            the one :prev ran with
#   env                         OPENAI_API_KEY, mode 600, never in Git
#   data/accounts.db            who is signed in, whose sitting is whose
#   data/sessions/              one log per sitting + the recorded answers
#   data/tts/                   Del's lines as audio (a cache)
#   data/backup/                accounts.db copied before each publish (last 10)
#   images  ai-interviewer:<stamp>  one per publish (last 5 kept)
#           ai-interviewer:current  the one running
#           ai-interviewer:prev     the one before it (what --rollback goes to)
# The site's name is routed by the stack's front Caddy (~/stack/Caddyfile); that
# block is set by hand once, see README.md and deploy/front.Caddyfile.snippet.
# Until it is, the outside check tells you so and the container stays up.
set -euo pipefail

HOST="${AI_AWS_HOST:-ubuntu@44.194.42.25}"
KEY="${AI_AWS_SSH_KEY:-$HOME/.ssh/aws_lightsail}"
URL="${AI_URL:-https://ais-match.44-194-42-25.sslip.io}"
KEEP=5

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(dirname "$here")"
# The funder the questions are written from, as compose.yml sets it (may be none).
evaluator="$(sed -n 's/^ *VOICE_EVALUATOR: *\([a-z0-9-]*\).*/\1/p' "$here/compose.yml" | head -1)"
# Written some other way than `VOICE_EVALUATOR: name` (quoted, say): better to stop than to check the wrong thing.
if grep -q '^ *VOICE_EVALUATOR' "$here/compose.yml" && [ -z "$evaluator" ]; then
  echo "deploy: cannot read VOICE_EVALUATOR from deploy/compose.yml (write it as: VOICE_EVALUATOR: name)" >&2; exit 1
fi
fail() { echo "deploy: $*" >&2; exit 1; }

[ -r "$KEY" ] || fail "no SSH key at $KEY (set AI_AWS_SSH_KEY)"
# One publish or rollback at a time from this machine: two at once would mix up
# which image and which compose.yml are "current" and "previous" on the box.
exec 9>"${TMPDIR:-/tmp}/ai-interviewer-deploy.lock"
flock -n 9 || fail "another deploy/deploy.sh is running"
SSH=(ssh -i "$KEY" -o BatchMode=yes -o ConnectTimeout=15)
remote() { "${SSH[@]}" "$HOST" "$@"; }

# Up, seen from outside = the page loads, the API answers, and it refuses
# someone who is not signed in (both to say who they are and to start a sitting).
check() {
  local code n
  for n in 1 2 3 4 5 6 7 8 9 10; do
    code="$(curl -s -o /dev/null -m 10 -w '%{http_code}' "$URL/api/health")" || true
    [ "$code" = 200 ] && break
    sleep 2
  done
  [ "$code" = 200 ] || { echo "deploy: $URL/api/health answered $code, expected 200" >&2; return 1; }
  local body                # fetched whole, then looked at: no pipe for grep to close early
  body="$(curl -s -m 20 "$URL/")" || true
  [[ "$body" == *app.js* ]] || { echo "deploy: $URL/ is not the interview page" >&2; return 1; }
  body="$(curl -s -m 20 "$URL/api/config")" || true
  [[ "$body" == *apps.googleusercontent.com* ]] \
    || { echo "deploy: $URL/api/config names no Google client: sign-in would be off" >&2; return 1; }
  code="$(curl -s -o /dev/null -m 20 -w '%{http_code}' "$URL/api/me")" || true
  [ "$code" = 401 ] || { echo "deploy: $URL/api/me without a session answered $code, expected 401" >&2; return 1; }
  code="$(curl -s -o /dev/null -m 20 -w '%{http_code}' -X POST -H 'X-Requested-With: del-voice' "$URL/api/voice/session")" || true
  [ "$code" = 401 ] || { echo "deploy: starting a sitting without a session answered $code, expected 401" >&2; return 1; }
  # The funder in compose.yml (VOICE_EVALUATOR) must be the one being served:
  # without it the page would not ask for the project, and Del would ask questions.json.
  if [ -n "$evaluator" ]; then
    body="$(curl -s -m 20 "$URL/api/config")" || true
    [[ "$body" == *'"project":{'* ]] \
      || { echo "deploy: $URL/api/config offers no project step, though compose.yml names the funder $evaluator" >&2; return 1; }
    # shellcheck disable=SC2029  # $evaluator is meant to be filled in here: it is [a-z0-9-] only
    remote "docker exec ai-interviewer python -c 'import server, sys; sys.exit(server.EVALUATOR_ID != \"$evaluator\")'" >/dev/null 2>&1 \
      || { echo "deploy: the running container is not serving the funder $evaluator" >&2; return 1; }
  fi
  # Del's voice: the OpenAI key on the box must be one OpenAI accepts, for the
  # model that speaks and the model that writes the questions. (Nothing is
  # spoken or written, so this costs nothing.)
  remote 'docker exec ai-interviewer python -c "
import asyncio, server
asyncio.run(server._client().models.retrieve(server.TTS_MODEL))
asyncio.run(server._client().models.retrieve(server.question_writer.MODEL))"' >/dev/null 2>&1 \
    || { echo "deploy: OpenAI refused the key in ~/ai-interviewer/env (or cannot be reached) for Del's voice or the model that writes the questions" >&2; return 1; }
  echo "deploy: $URL is up"
}

# Run the image tagged $1 as :current, with the compose file $2 (a file in
# ~/ai-interviewer); not done until it answers inside the box. If it does not,
# the image and the compose.yml that were running are put back and started again.
#   activate <tag> <conf>            and remember what ran before as :prev + compose.prev.yml
#   activate <tag> <conf> keep-prev  going back after a failed publish: :prev is left
#                                    alone, so it never comes to name the failed release
activate() {
  remote "bash -s -- '$1' '$2' '${3:-}'" <<'REMOTE'
set -euo pipefail
tag="$1" conf="$2" keep="$3"
cd ~/ai-interviewer
docker image inspect "ai-interviewer:$tag" >/dev/null 2>&1 || { echo "deploy: image ai-interviewer:$tag is missing" >&2; exit 1; }
[ -f "$conf" ] || { echo "deploy: $conf is missing on the box" >&2; exit 1; }
cp -p "$conf" compose.next.yml          # a copy: $conf may be a file this switch rewrites
docker compose -f compose.next.yml config -q || { rm -f compose.next.yml; echo "deploy: $conf does not parse; nothing was switched" >&2; exit 1; }
old="$(docker image inspect -f '{{.Id}}' ai-interviewer:current 2>/dev/null || true)"
new="$(docker image inspect -f '{{.Id}}' "ai-interviewer:$tag")"
rm -f compose.before.yml
[ ! -f compose.yml ] || cp -p compose.yml compose.before.yml
# up <image id>: start a new container from :current and wait until it answers.
# The container is always made anew: compose does not notice that the :current
# tag moved to another image, and would leave the old container running. And
# it only counts if the container that answers runs the image that was meant.
up() {
  docker compose up -d --force-recreate >/dev/null 2>&1 || return 1
  for n in $(seq 1 40); do
    if docker exec ai-interviewer python -c "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/api/health', timeout=3)" >/dev/null 2>&1; then
      [ "$(docker inspect -f '{{.Image}}' ai-interviewer 2>/dev/null)" = "$1" ] && return 0
      echo "deploy: the container that answers is not running the image it should" >&2
      return 1
    fi
    sleep 1
  done
  return 1
}
docker tag "$new" ai-interviewer:current
mv -f compose.next.yml compose.yml
if up "$new"; then
  # :prev + compose.prev.yml = what ran before this switch.
  if [ -n "$old" ] && [ -f compose.before.yml ] && [ "$keep" != keep-prev ]; then
    docker tag "$old" ai-interviewer:prev
    mv -f compose.before.yml compose.prev.yml
  fi
  rm -f compose.before.yml
  echo "deploy: now running ai-interviewer:$tag"
  exit 0
fi
echo "deploy: ai-interviewer:$tag did not come up" >&2
docker logs --tail 30 ai-interviewer >&2 2>&1 || true
if [ -n "$old" ] && [ -f compose.before.yml ]; then
  echo "deploy: putting back the image and the compose.yml that were running" >&2
  docker tag "$old" ai-interviewer:current
  mv -f compose.before.yml compose.yml
  up "$old" || echo "deploy: the earlier release does not come up either; look at the box" >&2
fi
exit 1
REMOTE
}

mode="${1:-}"
case "$mode" in
  ''|--setup|--rollback) ;;
  *) fail "unknown option: $mode" ;;
esac

if [ "$mode" = --rollback ]; then
  remote 'docker image inspect ai-interviewer:prev >/dev/null 2>&1 && test -f ~/ai-interviewer/compose.prev.yml' \
    || fail "no earlier release to go back to"
  # What is running now becomes :prev, so a second rollback comes forward again.
  activate prev compose.prev.yml || fail "could not switch back"
  check || fail "switched back, but the site does not answer as it should"
  exit 0
fi

[ -f "$repo/voice/server.py" ] && [ -f "$repo/voice/static/index.html" ] || fail "voice/ is incomplete"
# Changed or new files alike (what Git ignores is not in the image either: voice/.dockerignore).
[ -z "$(git -C "$repo" status --porcelain -- voice deploy 2>/dev/null)" ] \
  || echo "deploy: note: voice/ or deploy/ has changes that are not committed; publishing the files as they are" >&2
sha="$(git -C "$repo" rev-parse --short HEAD 2>/dev/null || echo nogit)"
stamp="$(date -u +%Y%m%dT%H%M%SZ)-$sha"

# Build here, not on the box: a build there slows every other site on it.
case "$(remote uname -m)" in
  x86_64) platform=linux/amd64 ;;
  aarch64|arm64) platform=linux/arm64 ;;
  *) fail "unknown processor type on the box" ;;
esac
echo "deploy: building the image for $platform"
docker build -q --platform "$platform" -t "ai-interviewer:$stamp" "$repo/voice" >/dev/null
# It must start, with sign-in on and the funder compose.yml names (its files are
# in the image, its general questions pass their checks), and refuse a visitor
# who is not signed in.
docker run --rm --platform "$platform" -e VOICE_DATA=/tmp/check -e VOICE_FAKE=1 -e GOOGLE_CLIENT_ID=check \
  -e VOICE_EVALUATOR="$evaluator" "ai-interviewer:$stamp" python -c '
import os
from fastapi.testclient import TestClient
import server
c = TestClient(server.app, headers={"X-Requested-With": "del-voice"})
assert c.get("/api/health").status_code == 200 and c.get("/").status_code == 200
assert c.get("/api/me").status_code == 401 and c.post("/api/voice/session").status_code == 401
assert c.post("/api/voice/project", json={"text": "x" * 400}).status_code == 401
assert bool(c.get("/api/config").json()["project"]) == bool(os.environ["VOICE_EVALUATOR"])
' >/dev/null || fail "the image does not start, cannot serve the funder in compose.yml, or lets a visitor in without sign-in"

# (Nothing is made inside data/ from here: after the first publish that folder
# is closed to everyone but the container's user. data/backup is made further down.)
remote 'mkdir -p ~/ai-interviewer/data && chmod 700 ~/ai-interviewer'
# The new compose.yml waits beside the running one until the switch.
rsync -a -e "${SSH[*]}" "$here/compose.yml" "$HOST:ai-interviewer/compose.new.yml"
rsync -a -e "${SSH[*]}" "$here/front.Caddyfile.snippet" "$HOST:ai-interviewer/"

if [ "$mode" = --setup ]; then
  # The OpenAI key, copied on the box from Delta Drills' own env file. Nothing
  # is printed and nothing leaves the box.
  remote 'bash -s' <<'REMOTE'
set -euo pipefail
cd ~/ai-interviewer
if ! grep -q '^OPENAI_API_KEY=.' env 2>/dev/null; then
  umask 077
  line="$(grep -m1 '^OPENAI_API_KEY=.' ~/stack/env/dd-backend.env)" || { echo "deploy: no OPENAI_API_KEY in ~/stack/env/dd-backend.env; write ~/ai-interviewer/env by hand" >&2; exit 1; }
  printf '%s\n' "$line" > env.new
  mv -f env.new env          # whole file or nothing
  echo "deploy: wrote ~/ai-interviewer/env"
fi
chmod 600 env
REMOTE
fi
remote 'grep -q "^OPENAI_API_KEY=." ~/ai-interviewer/env && chmod 600 ~/ai-interviewer/env' 2>/dev/null \
  || fail "~/ai-interviewer/env is missing or has no OPENAI_API_KEY on the box: run deploy/deploy.sh --setup once"

echo "deploy: uploading"
docker save "ai-interviewer:$stamp" | gzip | remote 'gunzip | docker load' >/dev/null

# Before the switch: the data folder belongs to the container's user and is
# closed to everyone else on the box, and the accounts are copied aside.
remote "bash -s -- '$stamp'" <<'REMOTE'
set -euo pipefail
tag="$1"
cd ~/ai-interviewer
docker run --rm --user 0 -v "$PWD/data:/data" "ai-interviewer:$tag" sh -c 'chown -R 10001:10001 /data && chmod 700 /data'
docker run --rm -v "$PWD/data:/data" "ai-interviewer:$tag" python -c "
import glob, os, sqlite3, sys
if os.path.isfile('/data/accounts.db'):
    os.makedirs('/data/backup', exist_ok=True)
    src = sqlite3.connect('/data/accounts.db'); dst = sqlite3.connect('/data/backup/accounts-' + sys.argv[1] + '.db')
    src.backup(dst); dst.close(); src.close()
    for old in sorted(glob.glob('/data/backup/accounts-*.db'))[:-10]:
        os.remove(old)
    print('deploy: accounts copied to data/backup/accounts-' + sys.argv[1] + '.db')" "$tag"
REMOTE

if ! activate "$stamp" compose.new.yml; then
  remote "docker image rm 'ai-interviewer:$stamp' >/dev/null 2>&1 || true"
  docker image rm "ai-interviewer:$stamp" >/dev/null 2>&1 || true
  fail "release $stamp was not switched to"
fi

# Seen from outside, or it does not count. The first time, the front Caddy does
# not route the name here yet: then the container stays up and you are told.
if ! remote "grep -q 'reverse_proxy ai-interviewer:8000' ~/stack/Caddyfile"; then
  docker image rm "ai-interviewer:$stamp" >/dev/null 2>&1 || true
  echo "deploy: the container is up, but ~/stack/Caddyfile does not send $URL to it yet."
  echo "deploy: put deploy/front.Caddyfile.snippet in place (README.md, 'First time on the box'), then run deploy/deploy.sh again."
  exit 0
fi
if ! check; then
  if remote 'docker image inspect ai-interviewer:prev >/dev/null 2>&1 && test -f ~/ai-interviewer/compose.prev.yml'; then
    echo "deploy: going back to the release that ran before" >&2
    activate prev compose.prev.yml keep-prev || echo "deploy: could not go back either; look at the box" >&2
    remote "docker image rm 'ai-interviewer:$stamp' >/dev/null 2>&1 || true"
  else
    echo "deploy: no earlier image to go back to; $stamp stays up for inspection" >&2
  fi
  docker image rm "ai-interviewer:$stamp" >/dev/null 2>&1 || true
  exit 1
fi

# Old images go; the newest $KEEP stamped ones stay (plus :current and :prev).
remote "bash -s -- '$KEEP'" <<'REMOTE'
set -euo pipefail
docker image ls ai-interviewer --format '{{.Tag}}' | grep -E '^[0-9]{8}T[0-9]{6}Z-' | sort | head -n -"$1" | while read -r old; do
  docker image rm "ai-interviewer:$old" >/dev/null 2>&1 || true
done
REMOTE
# The local copy of the image is not needed any more (the build cache stays).
docker image rm "ai-interviewer:$stamp" >/dev/null 2>&1 || true
echo "deploy: release $stamp is live"
