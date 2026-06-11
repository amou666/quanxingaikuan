Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
projectRoot = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
shell.CurrentDirectory = projectRoot
shell.Run "cmd /c cd /d packages\api && ..\..\node_modules\.bin\ts-node-transpile-only.cmd src\main.ts > ..\..\api-hidden.log 2>&1", 0, False
