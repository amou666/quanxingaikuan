Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

projectRoot = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
shell.CurrentDirectory = projectRoot
q = Chr(34)

shell.Run q & projectRoot & "\scripts\dev-api.cmd" & q, 0, False
shell.Run q & projectRoot & "\scripts\dev-client.cmd" & q, 0, False
shell.Run q & projectRoot & "\scripts\dev-admin.cmd" & q, 0, False
