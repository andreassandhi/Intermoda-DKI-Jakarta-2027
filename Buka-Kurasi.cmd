@echo off
title Kurasi Game Intermoda
cd /d "%~dp0"
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:8790"
node kurasi\server.mjs
pause
