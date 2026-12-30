@echo off
rem Opens the invitation on this computer. Keep this window open while you look at it.
cd /d "%~dp0"
start "" http://localhost:8123/
python -m http.server 8123 --bind 127.0.0.1
if errorlevel 1 pause
