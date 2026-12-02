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
echo Live Gemini test (uses your GEMINI_API_KEY from backend\.env; the key is never printed).
python test_gemini.py %*
pause
