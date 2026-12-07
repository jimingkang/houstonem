# Windows client setup for SSH to the houstonem VM through Cloudflare Tunnel.
# Usage (PowerShell):  .\setup-client.ps1 -SshHostname ssh.example.com
param(
  [Parameter(Mandatory = $true)][string]$SshHostname,
  [string]$Alias = 'houstonem-vm',
  [string]$User = 'ithousonem'
)
$ErrorActionPreference = 'Stop'

# 1. Install cloudflared (official winget package) if missing.
$exe = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $exe) {
  winget install --id Cloudflare.cloudflared -e --accept-source-agreements --accept-package-agreements
  $exe = @(
    "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe",
    "$env:ProgramFiles\cloudflared\cloudflared.exe"
  ) | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $exe) { throw 'cloudflared installed but not found; open a new terminal and re-run.' }
}

# 2. Add an ssh config entry that tunnels through cloudflared.
$sshDir = Join-Path $env:USERPROFILE '.ssh'
$config = Join-Path $sshDir 'config'
New-Item -ItemType Directory -Force $sshDir | Out-Null
if (-not (Test-Path $config)) { New-Item -ItemType File $config | Out-Null }
if (Select-String -Path $config -Pattern "^Host\s+$([regex]::Escape($Alias))\s*$" -Quiet) {
  Write-Host "Host $Alias already in $config; leaving it unchanged."
} else {
  $block = @"

Host $Alias
  HostName $SshHostname
  User $User
  ProxyCommand "$exe" access ssh --hostname %h
"@
  Add-Content -Path $config -Value $block -Encoding ascii
  Write-Host "Added Host $Alias to $config"
}
Write-Host "Connect with:  ssh $Alias"
