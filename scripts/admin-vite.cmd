@echo off
cd /d "%~dp0..\packages\admin"
"C:\Program Files\nodejs\node.exe" "%~dp0..\node_modules\vite\bin\vite.js" --host 127.0.0.1 --port 5174
