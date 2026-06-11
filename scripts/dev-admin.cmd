@echo off
cd /d "%~dp0.."
"C:\Program Files\nodejs\npm.cmd" run dev:admin > "%~dp0..\admin-dev.log" 2> "%~dp0..\admin-dev.err.log"
