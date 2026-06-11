@echo off
cd /d "%~dp0.."
"C:\Program Files\nodejs\npm.cmd" run dev:client > "%~dp0..\client-dev.log" 2> "%~dp0..\client-dev.err.log"
