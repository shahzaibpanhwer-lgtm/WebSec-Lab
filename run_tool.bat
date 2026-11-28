@echo off
REM Starts the Web Security Lab testing tool on http://127.0.0.1:5001
REM It only ever targets http://127.0.0.1:5000.
setlocal
cd /d "%~dp0pentest_tool"
where node >nul 2>nul || (echo [ERROR] Node.js not found. & pause & exit /b 1)
if not exist node_modules (echo [ERROR] Dependencies missing. Run install_all.bat first. & pause & exit /b 1)
if not exist client\dist\index.html (echo [ERROR] UI not built. Run install_all.bat first. & pause & exit /b 1)
netstat -ano | findstr /R /C:"127.0.0.1:5001 .*LISTENING" >nul && (echo [ERROR] Port 5001 is already in use - the tool may already be running. & pause & exit /b 1)
title Testing tool - 127.0.0.1:5001
echo Open http://127.0.0.1:5001 in your browser.
call npm start
echo.
echo [tool stopped]
pause
