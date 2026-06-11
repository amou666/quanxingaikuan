$body = @{phone='13800000000';code='000000'} | ConvertTo-Json
$r = Invoke-WebRequest -Uri 'http://localhost:4000/auth/login' -Method POST -ContentType 'application/json' -Body $body -UseBasicParsing
Write-Output $r.Content
