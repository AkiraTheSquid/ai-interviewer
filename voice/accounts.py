"""Who is signed in, and whose sitting is whose.

Sign-in is with Google only, ported from the AIS-Match app (server/main.py):
the page hands over a credential signed by Google, the server checks it, and a
session cookie follows. Nothing here knows a password.

    GOOGLE_CLIENT_ID     the ID of the site's Google sign-in client (not a secret).
                         Empty = no sign-in at all: the local, single-person mode.
    GOOGLE_CERTS_URL     where Google's public keys are read from. Tests point it
                         at a key list of their own. Never set it on the live site.
    VOICE_COOKIE_SECURE  "0" lets the cookie travel over plain http (local tests).

One small SQLite file (<data>/accounts.db): users, their sign-in sessions, and
which sitting belongs to whom. What was said in a sitting is not here: that is
the sitting's own log (see server.py).
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import secrets
import sqlite3
import threading
import time
import urllib.request
from contextlib import contextmanager
from pathlib import Path
from typing import Optional

import jwt
from fastapi import HTTPException, Request, Response

CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
CERTS_URL = os.environ.get("GOOGLE_CERTS_URL") or "https://www.googleapis.com/oauth2/v3/certs"
COOKIE = "del_s"
COOKIE_SECURE = os.environ.get("VOICE_COOKIE_SECURE", "1") != "0"
SESSION_DAYS = 30
KEY_GRACE = 6 * 3600   # how long past their date Google's keys still count when Google cannot be reached
DB: Optional[Path] = None   # set by init()

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT, google_sub TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL, name TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sittings(
  sid TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sittings_user ON sittings(user_id, created);
"""


def on() -> bool:
    """Is sign-in required? (Read each time: tests switch it.)"""
    return bool(CLIENT_ID)


@contextmanager
def db(write: bool = False):
    """One transaction. write=True takes the write lock up front."""
    con = sqlite3.connect(DB, timeout=10, isolation_level=None)
    con.row_factory = sqlite3.Row
    try:
        con.execute("BEGIN IMMEDIATE" if write else "BEGIN")
        yield con
        con.execute("COMMIT")
    except BaseException:
        if con.in_transaction:
            con.execute("ROLLBACK")
        raise
    finally:
        con.close()


def init(data: Path) -> None:
    global DB
    data.mkdir(parents=True, exist_ok=True)
    DB = data / "accounts.db"
    with db(write=True) as con:
        for stmt in SCHEMA.split(";"):
            if stmt.strip():
                con.execute(stmt)
        con.execute("DELETE FROM sessions WHERE expires < ?", (int(time.time()),))


# --- Google ------------------------------------------------------------------------

_keys = {"asked": 0.0, "fresh_until": 0.0, "keys": {}}
_fetch = threading.Lock()


def google_key(kid):
    """One of Google's public signing keys. The list is kept for as long as
    Google says it is good, and asked for again at most once a minute (also
    when a token names a key we have not seen: Google rotates them)."""
    have = _keys
    if time.time() < have["fresh_until"] and kid in have["keys"]:
        return have["keys"][kid]          # the usual case: no waiting, no network
    with _fetch:                          # one fetch at a time; others wait for its result
        t = time.time()
        fresh = t < have["fresh_until"] and kid in have["keys"]
        if not fresh and t - have["asked"] >= 60:
            have["asked"] = t
            try:
                with urllib.request.urlopen(CERTS_URL, timeout=5) as res:
                    listed = json.loads(res.read(200_000))["keys"]
                    age = re.search(r"max-age=(\d+)", res.headers.get("Cache-Control", "") or "")
                have["keys"] = {k["kid"]: jwt.algorithms.RSAAlgorithm.from_jwk(k)
                                for k in listed if k.get("kty") == "RSA" and k.get("kid")}
                have["fresh_until"] = t + min(int(age.group(1)) if age else 3600, 86400)
            except Exception:
                # Google not reachable: keep what we have for a while and ask again in
                # a minute. Not for ever: a key Google has since retired must stop
                # counting, so past the grace nobody new can sign in until Google answers.
                if t > have["fresh_until"] + KEY_GRACE:
                    have["keys"] = {}
        return have["keys"].get(kid)


def google_identity(credential: str) -> dict:
    """Who Google says this is. The credential is an ID token signed by Google;
    it only counts if the signature checks out, it was issued for this site's
    client, it has not expired, and the email on it is verified."""
    refused = HTTPException(401, "Google sign-in did not go through. Try again.")
    try:
        head = jwt.get_unverified_header(credential)
        key = google_key(head.get("kid")) if head.get("alg") == "RS256" else None
        if key is None:
            raise ValueError("no usable key")
        claims = jwt.decode(credential, key, algorithms=["RS256"], audience=CLIENT_ID, leeway=30,
                            options={"require": ["exp", "iat", "sub", "aud", "iss"]})
    except (jwt.PyJWTError, ValueError, TypeError):
        raise refused
    if claims.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise refused
    email = str(claims.get("email") or "").strip().lower()
    if not email or claims.get("email_verified") not in (True, "true"):
        raise HTTPException(401, "That Google account has no verified email address.")
    return {"sub": str(claims["sub"]), "email": email[:200],
            "name": str(claims.get("name") or "").strip()[:80] or email.split("@")[0][:80]}


# --- sessions ----------------------------------------------------------------------

def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def sign_in(response: Response, who: dict) -> dict:
    """Sign in, or sign up, the Google account `who`; sets the session cookie.
    The account is the Google account (its `sub`), not the email address."""
    now = int(time.time())
    token = secrets.token_urlsafe(32)
    with db(write=True) as con:
        u = con.execute("SELECT id FROM users WHERE google_sub = ?", (who["sub"],)).fetchone()
        if u:
            uid = u["id"]
            con.execute("UPDATE users SET email = ?, name = ? WHERE id = ?", (who["email"], who["name"], uid))
        else:
            uid = con.execute("INSERT INTO users(google_sub, email, name, created) VALUES(?,?,?,?)",
                              (who["sub"], who["email"], who["name"], now)).lastrowid
        con.execute("INSERT INTO sessions(token_hash, user_id, expires) VALUES(?,?,?)",
                    (_hash(token), uid, now + SESSION_DAYS * 86400))
    response.set_cookie(COOKIE, token, max_age=SESSION_DAYS * 86400, httponly=True,
                        secure=COOKIE_SECURE, samesite="lax", path="/")
    return {"id": uid, "email": who["email"], "name": who["name"]}


def sign_out(request: Request, response: Response) -> None:
    token = request.cookies.get(COOKIE)
    if token:
        with db(write=True) as con:
            con.execute("DELETE FROM sessions WHERE token_hash = ?", (_hash(token),))
    response.delete_cookie(COOKIE, path="/")


def user(request: Request) -> Optional[dict]:
    """The signed-in person, or None."""
    token = request.cookies.get(COOKIE)
    if not token:
        return None
    with db() as con:
        row = con.execute(
            "SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id "
            "WHERE s.token_hash = ? AND s.expires > ?", (_hash(token), int(time.time()))).fetchone()
    return dict(row) if row else None


def require(request: Request) -> dict:
    u = user(request)
    if not u:
        raise HTTPException(401, "Sign in first.")
    return u


# --- whose sitting -----------------------------------------------------------------

def add_sitting(sid: str, uid: int) -> None:
    with db(write=True) as con:
        con.execute("INSERT INTO sittings(sid, user_id, created) VALUES(?,?,?)", (sid, uid, int(time.time())))


def owner(sid: str) -> Optional[int]:
    with db() as con:
        row = con.execute("SELECT user_id FROM sittings WHERE sid = ?", (sid,)).fetchone()
    return row["user_id"] if row else None


def people() -> dict[str, dict]:
    """{sitting id: {"name", "email"}} for every sitting a signed-in person started."""
    with db() as con:
        rows = con.execute("SELECT s.sid, u.name, u.email FROM sittings s JOIN users u ON u.id = s.user_id").fetchall()
    return {r["sid"]: {"name": r["name"], "email": r["email"]} for r in rows}


def latest_sitting(uid: int) -> Optional[str]:
    with db() as con:
        row = con.execute("SELECT sid FROM sittings WHERE user_id = ? ORDER BY created DESC, rowid DESC LIMIT 1",
                          (uid,)).fetchone()
    return row["sid"] if row else None
