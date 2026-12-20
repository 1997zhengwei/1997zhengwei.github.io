@echo off
cd /d "%~dp0"
start "" http://127.0.0.1:9840/
python serve.py 9840
