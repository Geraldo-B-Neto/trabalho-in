@echo off
REM iniciar_GBRSN.bat - sobe um servidor local e abre o painel (GBRSN)
cd /d "%~dp0"
start "" cmd /c "timeout /t 2 >nul & start http://localhost:8000/index_GBRSN.html"
python -m http.server 8000 || py -m http.server 8000
