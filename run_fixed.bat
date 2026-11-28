@echo off
REM Starts the FIXED (remediated) portal on http://127.0.0.1:5000.
REM Do NOT run at the same time as run_vulnerable.bat - both use port 5000.
setlocal
cd /d "%~dp0fixed_app"
where node >nul 2>nul || (echo [ERROR] Node.js not found. & pause & exit /b 1)
if not exist node_modules (echo [ERROR] Dependencies missing. Run install_all.bat first. & pause & exit /b 1)
if not exist client\dist\index.html (echo [ERROR] UI not built. Run install_all.bat first. & pause & exit /b 1)
netstat -ano | findstr /R /C:"127.0.0.1:5000 .*LISTENING" >nul && (echo [ERROR] Port 5000 is already in use - stop the other portal first. & pause & exit /b 1)
title FIXED portal - 127.0.0.1:5000
echo Starting FIXED portal... (database is reset to the seed data on every start)
call npm start
echo.
echo [portal stopped]
pause
