# Running EDUguide AI on Replit

> **Status: not verified.** These steps follow Replit's documented behaviour but were not executed on Replit while building this project.

1. **Import** the GitHub repository (Replit -> Create Repl -> Import from GitHub) or upload the ZIP.
2. **Secrets** (padlock icon): add `DJANGO_SECRET_KEY` (a long random string), `GEMINI_API_KEY` (optional), `DJANGO_DEBUG=True`, `DJANGO_ALLOWED_HOSTS=*.replit.dev,*.repl.co,localhost,127.0.0.1` and `CORS_ALLOWED_ORIGINS=https://<your-repl-url>` (the public URL shown in the Webview). Never paste keys into source files.
3. **Install** in the Shell:
   ```bash
   pip install -r backend/requirements.txt
   cd frontend && npm install && cd ..
   ```
4. **Backend** (Shell tab 1): `cd backend && python manage.py migrate && python manage.py seed_demo && python manage.py runserver 0.0.0.0:8000`
5. **Frontend** (Shell tab 2): `cd frontend && npm run dev -- --host 0.0.0.0 --port 5173`
6. Open the Webview on port **5173**. Vite proxies `/api` to Django on 8000 inside the Repl, so the browser only talks to one origin and no hostnames are hard-coded.
7. `scripts/start_replit.sh` starts both processes in one command, but it is **experimental and untested**; use two tabs if it misbehaves.

**Storage:** SQLite lives in `backend/db.sqlite3` inside the Repl. It persists, but is lost if you delete the Repl; export anything important. Autoscale/deployments with ephemeral disks need a hosted database.

**Troubleshooting:** *Blocked host* -> add the hostname to `DJANGO_ALLOWED_HOSTS`. *CSRF/403 on login* -> add the Repl URL to `CORS_ALLOWED_ORIGINS` (it also feeds `CSRF_TRUSTED_ORIGINS`). *Blank page* -> check the Vite tab for errors. *AI not configured* -> check the Secrets spelling and restart Django.
