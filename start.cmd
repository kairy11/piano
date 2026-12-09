@echo off
rem Serves the piano app at http://localhost:8000 (Web MIDI and song files need a server, not a double-clicked file).
cd /d "%~dp0"
start "" http://localhost:8000
python -m http.server 8000
