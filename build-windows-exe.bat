@echo off
setlocal
title Automystics — Standalone Windows EXE Builder
echo ============================================================
echo   Automystics Windows .EXE Builder (NSIS Setup + Portable)
echo ============================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js is not installed. Please install Node.js LTS from https://nodejs.org
  pause
  exit /b 1
)

echo [1/3] Installing project dependencies...
call npm install
if %errorlevel% neq 0 exit /b 1

echo [2/3] Building production application bundle...
call npm run build
if %errorlevel% neq 0 exit /b 1

echo [3/3] Packaging standalone Windows Setup EXE with Electron Builder...
call npm install --no-save electron electron-builder
if %errorlevel% neq 0 exit /b 1

call npx electron-builder --win --config electron-builder.json
if %errorlevel% neq 0 exit /b 1

echo.
echo ============================================================
echo   SUCCESS! Your standalone Windows .EXE files are ready in:
echo   %cd%\dist-win\
echo ============================================================
explorer "%cd%\dist-win"
pause
