$body = @{phone='13800000000';code='000000'} | ConvertTo-Json
$r = Invoke-WebRequest -Uri 'http://localhost:4000/auth/login' -Method POST -ContentType 'application/json' -Body $body -UseBasicParsing
$resp = $r.Content | ConvertFrom-Json
$token = $resp.data.token
Write-Output "=== 登录成功，user id $($resp.data.user.id) ==="
Write-Output ""

# 测试 style-projects
Write-Output "=== GET /style-projects ==="
$sp = Invoke-WebRequest -Uri 'http://localhost:4000/style-projects' -Method GET -Headers @{Authorization="Bearer $token"} -UseBasicParsing
Write-Output $sp.Content

Write-Output ""
Write-Output "=== GET /generation/tasks ==="
$gt = Invoke-WebRequest -Uri 'http://localhost:4000/generation/tasks' -Method GET -Headers @{Authorization="Bearer $token"} -UseBasicParsing
Write-Output $gt.Content
