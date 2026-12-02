@echo off
setlocal
cd /d "%~dp0"
if not exist backend\.venv\Scripts\activate.bat (
    echo ERROR: Run setup_windows.bat first.
    pause
    exit /b 1
)
call backend\.venv\Scripts\activate.bat
set DJANGO_DEBUG=True
echo === Backend tests (Gemini is mocked - no internet or API key needed) ===
pushd backend
python manage.py check
if errorlevel 1 (popd & goto :fail)
python manage.py makemigrations --check --dry-run
if errorlevel 1 (popd & goto :fail)
python manage.py test api
if errorlevel 1 (popd & goto :fail)
popd
echo === Frontend tests ===
pushd frontend
call npm test
if errorlevel 1 (popd & goto :fail)
echo === Frontend production build ===
call npm run build
if errorlevel 1 (popd & goto :fail)
popd
echo.
echo ALL CHECKS PASSED.
pause
exit /b 0
:fail
echo.
echo A CHECK FAILED. See the messages above.
pause
exit /b 1
