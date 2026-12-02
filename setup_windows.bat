@echo off
setlocal
cd /d "%~dp0"
echo ============================================
echo  EDUguide AI - Windows setup
echo ============================================

where python >nul 2>nul
if errorlevel 1 goto :nopython
python -c "import sys; sys.exit(0 if sys.version_info >= (3,11) else 1)" >nul 2>nul
if errorlevel 1 goto :oldpython
where node >nul 2>nul
if errorlevel 1 goto :nonode
where npm >nul 2>nul
if errorlevel 1 goto :nonode

echo [1/6] Creating Python virtual environment (backend\.venv)...
if not exist backend\.venv\Scripts\activate.bat (
    python -m venv backend\.venv
    if errorlevel 1 goto :fail
)
call backend\.venv\Scripts\activate.bat
if errorlevel 1 goto :fail

echo [2/6] Installing Python packages...
python -m pip install --upgrade pip >nul
python -m pip install -r backend\requirements.txt
if errorlevel 1 goto :fail

echo [3/6] Creating backend\.env (secret key is generated; nothing is printed)...
python scripts\init_env.py
if errorlevel 1 goto :fail

echo [4/6] Setting up the database...
pushd backend
python manage.py migrate
if errorlevel 1 (popd & goto :fail)
echo [5/6] Adding clearly labelled SAMPLE data...
python manage.py seed_demo
if errorlevel 1 (popd & goto :fail)
popd

echo [6/6] Installing frontend packages (this can take a few minutes)...
pushd frontend
call npm install
if errorlevel 1 (popd & goto :fail)
popd

echo.
echo Setup complete.
echo   1. (Optional) open backend\.env and paste your GEMINI_API_KEY.
echo   2. Run create_admin.bat to make an administrator account.
echo   3. Run start_backend.bat in one window and start_frontend.bat in another.
echo   4. Open http://localhost:5173/
pause
exit /b 0

:nopython
echo ERROR: Python was not found. Install Python 3.11 or newer from https://www.python.org/downloads/
echo        and tick "Add python.exe to PATH" during installation.
pause
exit /b 1
:oldpython
echo ERROR: Python 3.11 or newer is required. Your version:
python --version
pause
exit /b 1
:nonode
echo ERROR: Node.js and npm were not found. Install the LTS version from https://nodejs.org/
pause
exit /b 1
:fail
echo.
echo SETUP FAILED. Read the messages above, fix the problem, then run this script again.
echo See docs\SETUP.md (Troubleshooting).
pause
exit /b 1
