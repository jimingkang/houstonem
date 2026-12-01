# SSH to the houstonem VM through Cloudflare Tunnel

Reach SSH on the VM (192.168.1.141, user `ithousonem`) from anywhere without
opening ports on the router. `cloudflared` on the VM makes an outbound tunnel
to Cloudflare; clients connect with `cloudflared access ssh`, and Cloudflare
Access checks who you are before any SSH traffic reaches the VM.

The SSH hostname must be in a domain whose DNS is on Cloudflare
(for example `ssh.microvisionlab.eu.cc`). `houstonem.com` DNS is at GoDaddy,
so it cannot be used unless its nameservers move to Cloudflare.

## 1. On the VM

```bash
SSH_HOSTNAME=ssh.example.com bash deploy/cloudflared-ssh/setup-vm.sh
```

It installs cloudflared, asks you to approve the account in a browser
(`cloudflared tunnel login` prints a URL), creates tunnel `houstonem-vm`,
adds the DNS record, writes `/etc/cloudflared/config.yml` with only
`ssh://localhost:22` exposed, and enables the `cloudflared` systemd service.
Tunnel credentials stay in `/etc/cloudflared/` and are never committed.

## 2. Lock it down with Cloudflare Access

Without this step anyone who knows the hostname can reach the SSH login prompt.

Cloudflare dashboard → Zero Trust → Access → Applications → Add → Self-hosted:

- Domain: the SSH hostname
- Policy: Allow, Include → Emails → your email (one-time PIN login works with no IdP setup)
- Optional, for unattended access (scripts, Claude): add a Service Auth policy
  with a service token. Clients then set `TUNNEL_SERVICE_TOKEN_ID` and
  `TUNNEL_SERVICE_TOKEN_SECRET` and skip the browser login.

## 3. On a Windows client

```powershell
.\deploy\cloudflared-ssh\setup-client.ps1 -SshHostname ssh.example.com
ssh houstonem-vm
```

The first connection opens a browser for the Access login; the token is cached
for the session length set on the Access application.

macOS/Linux clients: install cloudflared and add to `~/.ssh/config`:

```
Host houstonem-vm
  HostName ssh.example.com
  User ithousonem
  ProxyCommand cloudflared access ssh --hostname %h
```

## Recommended hardening

The VM currently allows password SSH logins. Once the tunnel works, add a key
(`ssh-copy-id` or append to `~/.ssh/authorized_keys`) and set
`PasswordAuthentication no` in `/etc/ssh/sshd_config`.

## Troubleshooting

- `sudo journalctl -u cloudflared -f` on the VM shows tunnel status.
- `cloudflared tunnel info houstonem-vm` should list an active connector.
- `websocket: bad handshake` on the client usually means the Access policy
  rejected you or the hostname is not routed to the tunnel.
