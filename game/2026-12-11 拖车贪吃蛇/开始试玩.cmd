@echo off
cd /d "%~dp0"
python serve.py --port 9650 --open
pause
