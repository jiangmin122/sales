# 启动 Cloudflare 命名 Tunnel，绑定固定域名 loverou.store
# 前提：已执行 cloudflared.exe tunnel login 并创建了名为 loverou 的 tunnel
# 创建命令：cloudflared.exe tunnel create loverou
# 路由命令：cloudflared.exe tunnel route dns loverou loverou.store
#           cloudflared.exe tunnel route dns loverou www.loverou.store

$tunnelName = "loverou"
$localPort  = "http://localhost:4000"

Write-Host "启动 Cloudflare Tunnel: $tunnelName -> $localPort" -ForegroundColor Yellow

& "$PSScriptRoot\cloudflared.exe" tunnel --url $localPort run $tunnelName
