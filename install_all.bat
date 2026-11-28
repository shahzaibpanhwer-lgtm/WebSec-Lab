@echo off
REM Installs dependencies and builds the React UIs for all three apps.
REM Needs Node.js 18+ (tested on Node 24). First run downloads a MongoDB binary (internet needed once).
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo [ERROR] Node.js not found. Install Node.js 18+ from nodejs.org & pause & exit /b 1)

for %%A in (vulnerable_app fixed_app pentest_tool) do (
  echo.
  echo ===== %%A : npm install =====
  pushd %%A
  call npm install --no-audit --no-fund || (echo [ERROR] npm install failed in %%A & popd & pause & exit /b 1)
  echo ===== %%A : build React UI =====
  call npm run build || (echo [ERROR] build failed in %%A & popd & pause & exit /b 1)
  popd
)
echo.
echo All three apps installed and built. Next: run_vulnerable.bat (or run_fixed.bat) and run_tool.bat
pause
