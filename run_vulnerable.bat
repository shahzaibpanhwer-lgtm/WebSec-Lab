@echo off
REM Starts the INTENTIONALLY VULNERABLE portal on http://127.0.0.1:5000 (lab use only).
REM Do NOT run at the same time as run_fixed.bat - both use port 5000.
setlocal
cd /d "%~dp0vulnerable_app"
where node >nul 2>nul || (echo [ERROR] Node.js not found. & pause & exit /b 1)
if not exist node_modules (echo [ERROR] Dependencies missing. Run install_all.bat first. & pause & exit /b 1)
if not exist client\dist\index.html (echo [ERROR] UI not built. Run install_all.bat first. & pause & exit /b 1)
netstat -ano | findstr /R /C:"127.0.0.1:5000 .*LISTENING" >nul && (echo [ERROR] Port 5000 is already in use - stop the other portal first. & pause & exit /b 1)
title VULNERABLE portal - 127.0.0.1:5000
echo Starting VULNERABLE portal... (database is reset to the seed data on every start)
call npm start
echo.
echo [portal stopped]
pause
