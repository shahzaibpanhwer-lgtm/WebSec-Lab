@echo off
REM ONE-CLICK SWITCH -> VULNERABLE portal on http://127.0.0.1:5000
REM Jo bhi portal 5000 par chal raha ho use band karke VULNERABLE chalu karta hai.
setlocal
cd /d "%~dp0"
echo.
echo Port 5000 par chal raha portal band kar raha hoon...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr /R /C:"127.0.0.1:5000 .*LISTENING"') do taskkill /F /T /PID %%a >nul 2>nul
timeout /t 2 /nobreak >nul
echo.
echo VULNERABLE portal chalu kar raha hoon -> http://127.0.0.1:5000  (laal badge)
cd vulnerable_app
if not exist node_modules (echo [ERROR] Pehle install_all.bat chalayein. & pause & exit /b 1)
call npm start
echo.
echo [vulnerable portal band ho gaya]
pause
