@echo off
echo =======================================================
echo   Practice Music Learning
echo   Uruchamianie aplikacji (Backend + Frontend)
echo =======================================================
echo.

echo [1/2] Uruchamianie Backend (Django 127.0.0.1:8000)...
start "Backend - Django" cmd /k "cd /d "%~dp0backend" && python manage.py migrate && python manage.py runserver 127.0.0.1:8000"

timeout /t 2 /nobreak >nul

echo [2/2] Uruchamianie Frontend (Vite localhost:5173)...
start "Frontend - Vite" cmd /k "cd /d "%~dp0frontend" && (if not exist node_modules call npm install) && npm run dev"

timeout /t 3 /nobreak >nul
echo.
echo Otwieranie przegladarki: http://localhost:5173 ...
start http://localhost:5173
echo.
echo Gotowe! Aby zakonczyc dzialanie aplikacji, zamknij otwarte okna terminala.
