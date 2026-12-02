@echo off
setlocal
cd /d "%~dp0"
if not exist backend\.venv\Scripts\activate.bat (
    echo ERROR: Run setup_windows.bat first.
    pause
    exit /b 1
)
call backend\.venv\Scripts\activate.bat
cd backend
echo Create an administrator account (the password is not shown while typing).
python manage.py createsuperuser
pause
