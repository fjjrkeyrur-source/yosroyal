@echo off
setlocal
echo ============================================
echo   YOSBROS ROYALE - Windows EXE Builder
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed. Please install Node.js LTS from https://nodejs.org
  pause
  exit /b 1
)

cd /d "%~dp0\.."
echo [1/4] Building web game bundle (dist/)...
call npm run build
if errorlevel 1 (
  echo [ERROR] Web build failed.
  pause
  exit /b 1
)

echo [2/4] Copying dist/ into desktop/web/...
if exist "desktop\web" rmdir /s /q "desktop\web"
xcopy /E /I /Y /Q "dist" "desktop\web" >nul

cd /d "%~dp0"
echo [3/4] Installing desktop builder dependencies...
set CSC_IDENTITY_AUTO_DISCOVERY=false
call npm install --legacy-peer-deps --no-audit --no-fund
if errorlevel 1 (
  echo [ERROR] Failed to install Electron dependencies.
  pause
  exit /b 1
)

echo [4/4] Building Windows .exe (Installer + Portable)...
call npm run dist:win
if errorlevel 1 (
  echo [ERROR] Failed to build .exe.
  pause
  exit /b 1
)

echo.
echo [DONE] Your .exe files are ready inside: desktop\release\
explorer "%~dp0release"
pause
