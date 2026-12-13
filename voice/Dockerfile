# python:3.12-slim, pinned by digest so a rebuild cannot pick up a different base.
FROM python@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 VOICE_DATA=/data
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py accounts.py question_writer.py memo.py questions.json ./
# The funder whose criteria the questions are written from (VOICE_EVALUATOR in deploy/compose.yml).
COPY evaluators ./evaluators
COPY static ./static
# Not root. The host's data folder must be owned by this uid (deploy.sh does it).
RUN useradd -u 10001 -m app
USER app
EXPOSE 8000
# One process: the sittings' locks and the hourly limits live in it (see README).
# Trust the X-Forwarded-* headers: only the stack's Caddy can reach this port.
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--proxy-headers", "--forwarded-allow-ips", "*"]
