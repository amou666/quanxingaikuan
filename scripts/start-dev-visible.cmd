@echo off
cd /d "%~dp0.."

start "FashionAI API" cmd /k ""C:\Program Files\nodejs\npm.cmd" run dev:api"
start "FashionAI Client" cmd /k ""C:\Program Files\nodejs\npm.cmd" run dev:client"
start "FashionAI Admin" cmd /k ""C:\Program Files\nodejs\npm.cmd" run dev:admin"
