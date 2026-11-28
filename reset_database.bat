@echo off
REM Re-seeds the database of the portal that is CURRENTLY RUNNING.
REM Usage: reset_database.bat vulnerable   OR   reset_database.bat fixed
REM (Each portal also resets itself to the seed data every time it starts.)
setlocal
cd /d "%~dp0"
set APP=%~1
if "%APP%"=="" (
  echo Which portal is running?  1 = vulnerable   2 = fixed
  set /p CH=Choice:
)
if "%APP%"=="" if "%CH%"=="1" set APP=vulnerable
if "%APP%"=="" if "%CH%"=="2" set APP=fixed
if /I "%APP%"=="vulnerable" (cd vulnerable_app) else if /I "%APP%"=="fixed" (cd fixed_app) else (echo [ERROR] Use: reset_database.bat vulnerable^|fixed & pause & exit /b 1)
call npm run seed || (echo [ERROR] Reset failed - is the %APP% portal running? & pause & exit /b 1)
echo Database reset complete: alice / bob / admin restored.
pause
