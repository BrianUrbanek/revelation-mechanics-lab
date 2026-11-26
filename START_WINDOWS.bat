@echo off
cd /d "%~dp0"
echo Revelation Mechanics Lab starting at http://localhost:4173
where py >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:4173"
  py -m http.server 4173
) else (
  start "" "http://localhost:4173"
  python -m http.server 4173
)
