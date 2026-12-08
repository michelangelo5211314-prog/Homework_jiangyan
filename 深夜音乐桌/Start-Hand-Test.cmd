@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is required to open this project.
  pause
  exit /b 1
)
node start-music-desk.mjs --test-page
pause
