@echo off
cd /d "%~dp0.."
"C:\Program Files\nodejs\npm.cmd" run dev:api > "%~dp0..\api-dev.log" 2> "%~dp0..\api-dev.err.log"
