@echo off
setlocal
cd /d "%~dp0"
if not exist backend\.venv\Scripts\activate.bat (
    echo ERROR: Run setup_windows.bat first.
    pause
    exit /b 1
)
echo This DELETES the local database (all accounts, chats and saved data).
set /p OK=Type YES to continue: 
if /i not "%OK%"=="YES" (
    echo Cancelled.
    pause
    exit /b 0
)
call backend\.venv\Scripts\activate.bat
cd backend
if exist db.sqlite3 del db.sqlite3
python manage.py migrate
python manage.py seed_demo
pause
