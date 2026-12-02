@echo off
setlocal
cd /d "%~dp0\frontend"
where npm >nul 2>nul
if errorlevel 1 (
    echo ERROR: Node.js/npm not found. Install Node.js LTS from https://nodejs.org/
    pause
    exit /b 1
)
if not exist node_modules (
    echo ERROR: Frontend packages are not installed. Run setup_windows.bat first.
    pause
    exit /b 1
)
echo React app running at http://localhost:5173/  (make sure start_backend.bat is also running)
call npm run dev
pause
