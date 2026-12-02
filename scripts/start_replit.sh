#!/usr/bin/env bash
# EXPERIMENTAL / UNTESTED on Replit: starts Django (8000) and Vite (5173) together.
# Prefer two Shell tabs as described in replit.md.
set -e
cd "$(dirname "$0")/.."
python scripts/init_env.py
( cd backend && python manage.py migrate --noinput && python manage.py seed_demo && python manage.py runserver 0.0.0.0:8000 ) &
( cd frontend && npm install && npm run dev -- --host 0.0.0.0 --port 5173 ) &
wait
