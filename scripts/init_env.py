"""Create backend/.env from .env.example (once) and generate a Django secret key.

Safe to run repeatedly: it never overwrites an existing .env and never prints secrets.
"""
import secrets
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
template, target = root / ".env.example", root / "backend" / ".env"

if target.exists():
    text = target.read_text(encoding="utf-8")
    if "DJANGO_SECRET_KEY=" in text and not any(
        l.startswith("DJANGO_SECRET_KEY=") and l.split("=", 1)[1].strip() for l in text.splitlines()
    ):
        lines = [("DJANGO_SECRET_KEY=" + secrets.token_urlsafe(50)) if l.startswith("DJANGO_SECRET_KEY=") else l for l in text.splitlines()]
        target.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print("backend/.env existed without a secret key - generated one.")
    else:
        print("backend/.env already exists - left unchanged.")
    sys.exit(0)

if not template.exists():
    print("ERROR: .env.example not found next to the backend folder.")
    sys.exit(1)

lines = []
for line in template.read_text(encoding="utf-8").splitlines():
    lines.append("DJANGO_SECRET_KEY=" + secrets.token_urlsafe(50) if line.startswith("DJANGO_SECRET_KEY=") else line)
target.write_text("\n".join(lines) + "\n", encoding="utf-8")
print("Created backend/.env with a generated DJANGO_SECRET_KEY.")
print("Add your GEMINI_API_KEY to backend/.env (optional - the app runs without it).")
