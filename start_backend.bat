@echo off
setlocal
cd /d "%~dp0"
if not exist backend\.venv\Scripts\activate.bat (
    echo ERROR: The Python environment is missing. Run setup_windows.bat first.
    pause
    exit /b 1
)
if not exist backend\.env (
    echo ERROR: backend\.env is missing. Run setup_windows.bat first.
    pause
    exit /b 1
)
call backend\.venv\Scripts\activate.bat
cd backend
python manage.py migrate --noinput
if errorlevel 1 (
    echo ERROR: Database migration failed. See the message above.
    pause
    exit /b 1
)
echo.
echo Django API running at http://127.0.0.1:8000/  (the web app is at http://localhost:5173/)
echo Press Ctrl+C to stop.
python manage.py runserver 127.0.0.1:8000
pause
