#!/usr/bin/env python3
"""Checks that need nothing installed: what is tracked, the interview script, the README's map.

    python3 scripts/check_repo.py

1. Nothing private or generated is tracked: no .env or key files, no sittings, recordings or
   databases (voice/data holds applicants' recorded answers), no build output, and no text
   that looks like an API key.
2. voice/questions.json is a script voice/server.py can run.
3. Every path in the table of README.md is a tracked file or folder.

Prints one line per problem and exits 1 if there is any.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# --- 1. what is tracked ------------------------------------------------------------

KEY_FILES = {".pem", ".key", ".p12", ".pfx"}
DATABASES = {".db", ".sqlite", ".sqlite3"}
GENERATED = {"node_modules", ".venv", "__pycache__", "dist", "dist-artifact"}
MAX_SCAN_BYTES = 5 * 1024 * 1024
# The name of each pattern is what gets printed: never the matched text.
SECRETS = {
    "an OpenAI-style API key": re.compile(r"(?<![A-Za-z0-9_-])sk-[A-Za-z0-9_-]{20,}"),
    "an AWS access key id": re.compile(r"(?<![A-Z0-9])AKIA[0-9A-Z]{16}(?![A-Z0-9])"),
    "a private key": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    "a Google client secret": re.compile(r"GOCSPX-[A-Za-z0-9_-]{10,}"),
    "a GitHub token": re.compile(r"(?<![A-Za-z0-9_])(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})"),
}


def _git(*args: str) -> bytes:
    # git from PATH, with arguments this file writes itself: no shell, nothing from outside.
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, check=True).stdout  # noqa: S603, S607


def tracked() -> list[str]:
    return [p for p in _git("ls-files", "-z").decode("utf-8", "surrogateescape").split("\0") if p]


def staged(rel: str) -> bytes:
    """The file as Git holds it (what the next commit takes), which can differ from the file on disk."""
    try:
        return _git("show", f":{rel}")
    except subprocess.CalledProcessError:
        return b""   # not a plain file in the index (a submodule, a conflict)


def _secrets(rel: str, data: bytes, where: str) -> list[str]:
    if not data or len(data) > MAX_SCAN_BYTES or b"\0" in data:
        return []   # nothing, too big to be source, or binary
    text = data.decode("utf-8", "replace")
    out = []
    for what, pattern in SECRETS.items():
        m = pattern.search(text)
        if m:
            out.append(f"{rel}:{text.count(chr(10), 0, m.start()) + 1}: looks like {what}{where}")
    return out


def check_tracked(files: list[str]) -> list[str]:
    bad = []
    changed = set(_git("diff", "--name-only", "-z").decode("utf-8", "surrogateescape").split("\0"))
    for rel in files:
        p = Path(rel)
        name, parts = p.name, set(p.parts[:-1])
        if name == ".env" or (name.startswith(".env.") and name != ".env.example"):
            bad.append(f"{rel}: an env file is tracked (it holds keys)")
        elif p.suffix.lower() in KEY_FILES:
            bad.append(f"{rel}: a key file is tracked")
        elif p.suffix.lower() in DATABASES:
            bad.append(f"{rel}: a database file is tracked")
        elif p.parts[0] == "voice" and "data" in parts:
            bad.append(f"{rel}: voice/data is tracked (sittings and recorded answers stay off git)")
        elif parts & GENERATED:
            bad.append(f"{rel}: generated files are tracked ({', '.join(sorted(parts & GENERATED))})")
        # Both copies are read: the one on disk, and, where it differs, the one Git holds.
        # A key removed from the file on disk after `git add` would still be committed.
        full = ROOT / rel
        on_disk = full.read_bytes() if full.is_file() and full.stat().st_size <= MAX_SCAN_BYTES else b""
        bad += _secrets(rel, on_disk, "")
        if rel in changed or not full.is_file():
            bad += _secrets(rel, staged(rel), " (in the copy Git holds, not the file on disk)")
    return bad


# --- 2. the interview script -------------------------------------------------------

# What server.py takes for granted. Keep in step with voice/server.py:
#   say?m= is at most 40 characters and "intro" / "outro" are messages of their own,
#   line?k= is at most 20 characters and "ackN" is made from the acks list,
#   the intro lines are filled in with .format(total=...), and the page asks for these lines.
QUESTION_ID = re.compile(r"^[a-z0-9][a-z0-9-]{0,39}$")
RESERVED_MESSAGES = {"intro", "outro"}
NEEDED_LINES = ("again", "trouble", "busy")
MAX_LINE_KEY = 20


def _text(v) -> bool:
    return isinstance(v, str) and bool(v.strip())


def check_questions(path: Path) -> list[str]:
    where = path.relative_to(ROOT).as_posix()
    try:
        s = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        return [f"{where}: cannot be read as JSON ({e})"]
    if not isinstance(s, dict):
        return [f"{where}: the top level must be an object"]
    bad = []
    for key in ("intro", "intro_back", "outro"):
        if not _text(s.get(key)):
            bad.append(f'{where}: "{key}" must be a line of text')
    for key in ("intro", "intro_back"):   # the two the server fills in
        if _text(s.get(key)):
            try:
                s[key].format(total=9)
            except (KeyError, IndexError, ValueError) as e:
                bad.append(f'{where}: "{key}" may only use {{total}} in braces ({type(e).__name__}: {e})')
    acks = s.get("acks")
    if not (isinstance(acks, list) and acks and all(_text(a) for a in acks)):
        bad.append(f'{where}: "acks" must be a list of at least one line (the server takes a remainder by its length)')
    lines = s.get("lines")
    if not isinstance(lines, dict):
        bad.append(f'{where}: "lines" must be an object')
    else:
        for key in NEEDED_LINES:
            if not _text(lines.get(key)):
                bad.append(f'{where}: lines.{key} is missing (the page asks for it)')
        for key, value in lines.items():
            if not _text(value):
                bad.append(f"{where}: lines.{key} must be a line of text")
            if len(key) > MAX_LINE_KEY:
                bad.append(f"{where}: lines.{key} is longer than {MAX_LINE_KEY} characters, so it can never be asked for")
            if re.fullmatch(r"ack\d+", key):
                bad.append(f"{where}: lines.{key} would be replaced by the acknowledgement of the same name")
    questions = s.get("questions")
    if not (isinstance(questions, list) and questions):
        return bad + [f'{where}: "questions" must be a list of at least one question']
    seen = set()
    for i, q in enumerate(questions):
        if not isinstance(q, dict):
            bad.append(f"{where}: question {i} must be an object")
            continue
        qid = q.get("id")
        label = f"question {i} ({qid!r})"
        if not (isinstance(qid, str) and QUESTION_ID.match(qid)):
            bad.append(f"{where}: {label}: the id must be 1 to 40 of a-z, 0-9 and '-'")
        elif qid in RESERVED_MESSAGES:
            bad.append(f'{where}: {label}: "{qid}" is the name of a message, so this question could never be heard')
        elif qid in seen:
            bad.append(f"{where}: {label}: the id is used twice")
        if isinstance(qid, str):
            seen.add(qid)
        if not _text(q.get("text")):
            bad.append(f"{where}: {label}: no text")
    return bad


# --- 3. the README's map -----------------------------------------------------------

TABLE_PATH = re.compile(r"^\|\s*`([^`]+)`\s*\|")


def check_readme(readme: Path, files: list[str]) -> list[str]:
    if not readme.is_file():
        return []
    have = set(files)
    bad = []
    for n, raw in enumerate(readme.read_text(encoding="utf-8").splitlines(), 1):
        m = TABLE_PATH.match(raw)
        if not m:
            continue
        rel = m.group(1).strip()
        folder = rel.rstrip("/") + "/"
        if rel not in have and not any(f.startswith(folder) for f in have):
            bad.append(f"{readme.name}:{n}: `{rel}` is in the table but is not a tracked file or folder")
    return bad


def main() -> int:
    try:
        files = tracked()
    except (OSError, subprocess.CalledProcessError) as e:
        print(f"check_repo: cannot list tracked files with git ({e})")
        return 1
    bad = check_tracked(files)
    script = ROOT / "voice" / "questions.json"
    if script.is_file():
        bad += check_questions(script)
    bad += check_readme(ROOT / "README.md", files)
    for line in bad:
        print(line)
    print(f"check_repo: {len(files)} tracked files, {len(bad)} problem(s)")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
