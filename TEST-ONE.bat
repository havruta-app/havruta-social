@echo off
chcp 65001 >nul
cd /d "%~dp0"
git pull -q --rebase --autostash origin main
if not exist node_modules call npm ci
node scripts\studio.mjs --test
echo.
pause
