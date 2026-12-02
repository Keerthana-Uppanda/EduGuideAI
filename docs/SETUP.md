# Setup guide

## 1. Windows (recommended path)

1. Extract `EDUguide_AI.zip` (right-click -> Extract All) to a short path such as `C:\Projects\EDUguide_AI`.
2. Install Python 3.11+ (https://www.python.org/downloads/, tick *Add python.exe to PATH*) and Node.js LTS (https://nodejs.org/).
3. Double-click **`setup_windows.bat`**.
4. *(Optional)* put your Gemini key in `backend\.env` (see section 3).
5. Double-click **`create_admin.bat`**.
6. Run **`start_backend.bat`** and **`start_frontend.bat`** (two windows) and open http://localhost:5173/.

Other scripts: `run_tests.bat`, `test_gemini.bat` (live key check), `reset_db.bat` (wipe local data).

## 2. Manual commands (Command Prompt, from the project folder)

```bat
python -m venv backend\.venv
backend\.venv\Scripts\activate
pip install -r backend\requirements.txt
python scripts\init_env.py              :: creates backend\.env with a generated DJANGO_SECRET_KEY
cd backend
python manage.py migrate
python manage.py seed_demo              :: optional, clearly labelled sample data
python manage.py createsuperuser        :: administrator account
python manage.py runserver 127.0.0.1:8000
```
New window:
```bat
cd frontend
npm install
npm run dev                              :: http://localhost:5173
```
Tests: `cd backend && python manage.py test api` and `cd frontend && npm test && npm run build`.

To generate a secret key manually:
`python -c "from django.core.management.utils import get_random_secret_key as g; print(g())"`

## 3. Gemini configuration (AI is optional)

1. Create a key at https://aistudio.google.com/app/apikey.
2. Open `backend\.env` in Notepad and set `GEMINI_API_KEY=your-key` (no quotes, no spaces). Never share or commit this file.
3. Run `test_gemini.bat --list-models` and make sure `GEMINI_MODEL` / `GEMINI_EMBEDDING_MODEL` in `.env` are IDs your key can use. **The defaults in this project were not verified against a live key**, because model names change.
4. Restart `start_backend.bat`. The assistant page shows "AI available"; Admin -> Overview has a *Run live check* button.

If embeddings fail, document search silently falls back to keyword search (the Sources page shows the notice). Key rotation: create a new key, replace it in `.env`, restart, delete the old key.

## 4. Where things run

| Service | URL | Notes |
|---------|-----|-------|
| React (Vite) | http://localhost:5173 | proxies `/api` to Django, so no CORS setup is needed in development |
| Django API | http://127.0.0.1:8000/api/ | `/` shows a notice page; `/admin/` is Django's admin |

Change the proxy target with the `VITE_API_TARGET` environment variable if Django uses another port.

## 5. Resetting the database

Run `reset_db.bat`, or delete `backend\db.sqlite3` and run `python manage.py migrate` then `seed_demo`.
If you are upgrading an older copy of the project, run `migrate`, then open Admin -> Sources and **Re-index** each source (older vector data was in ChromaDB and is not reused).

## 6. Replit

See [`../replit.md`](../replit.md).

## 7. Production notes

Set `DJANGO_DEBUG=False`, a long unique `DJANGO_SECRET_KEY`, real `DJANGO_ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS`, serve over HTTPS and use a production web server and database (for example gunicorn + PostgreSQL). This project was not load- or penetration-tested.

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `python` is not recognised | Reinstall Python and tick *Add to PATH*; reopen the window. |
| `Python 3.11 or newer is required` | Install a newer Python from python.org. |
| `pip install` fails | Check internet access; upgrade pip: `python -m pip install --upgrade pip`. |
| Page says *Cannot reach the server* | Start `start_backend.bat`; check http://127.0.0.1:8000/api/health/ . |
| Port 8000 or 5173 busy | Close the other program, or `python manage.py runserver 127.0.0.1:8001` and set `VITE_API_TARGET=http://127.0.0.1:8001` before `npm run dev`. |
| Login works but you are signed out after restarting Django | `DJANGO_SECRET_KEY` is missing from `backend\.env`; run `python scripts\init_env.py`. |
| 403 on saving data | Refresh the page so the CSRF cookie is set; open the app via http://localhost:5173 (not the Django port). |
| AI says *not configured* / *key rejected* | See section 3. |
| AI says *model not available* | Run `test_gemini.bat --list-models` and update `GEMINI_MODEL`. |
| URL ingestion is refused | Only public http(s) pages are allowed (private/local addresses are blocked on purpose); upload a file instead. |
| PDF upload says no readable text | The PDF is scanned images; use a text PDF or DOCX. |
