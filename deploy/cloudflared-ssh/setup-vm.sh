#!/usr/bin/env bash
# Expose this VM's SSH server through a Cloudflare Tunnel (no inbound ports opened).
# Run on the VM (192.168.1.141) as a sudo-capable user:
#   SSH_HOSTNAME=ssh.example.com bash setup-vm.sh
# The domain of SSH_HOSTNAME must be a zone on your Cloudflare account.
# Assumes Debian/Ubuntu. Re-running is safe.
set -euo pipefail

SSH_HOSTNAME="${SSH_HOSTNAME:?Set SSH_HOSTNAME, e.g. ssh.example.com}"
TUNNEL_NAME="${TUNNEL_NAME:-houstonem-vm}"

# 1. Install cloudflared from Cloudflare's apt repository.
if ! command -v cloudflared >/dev/null; then
  sudo mkdir -p --mode=0755 /usr/share/keyrings
  curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
  echo "deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main" \
    | sudo tee /etc/apt/sources.list.d/cloudflared.list
  sudo apt-get update && sudo apt-get install -y cloudflared
fi

# 2. Authorize cloudflared for your Cloudflare account (opens a URL to approve in a browser).
[ -f "$HOME/.cloudflared/cert.pem" ] || cloudflared tunnel login

# 3. Create the tunnel once and point the hostname at it.
if ! cloudflared tunnel info "$TUNNEL_NAME" >/dev/null 2>&1; then
  cloudflared tunnel create "$TUNNEL_NAME"
fi
TUNNEL_ID="$(cloudflared tunnel list --name "$TUNNEL_NAME" --output json | python3 -c 'import json,sys; print(json.load(sys.stdin)[0]["id"])')"
cloudflared tunnel route dns --overwrite-dns "$TUNNEL_NAME" "$SSH_HOSTNAME"

# 4. Write the system config. Only SSH is exposed; everything else returns 404.
sudo mkdir -p /etc/cloudflared
sudo cp "$HOME/.cloudflared/$TUNNEL_ID.json" /etc/cloudflared/
sudo chmod 600 "/etc/cloudflared/$TUNNEL_ID.json"
sudo tee /etc/cloudflared/config.yml >/dev/null <<EOF
tunnel: $TUNNEL_ID
credentials-file: /etc/cloudflared/$TUNNEL_ID.json
ingress:
  - hostname: $SSH_HOSTNAME
    service: ssh://localhost:22
  - service: http_status:404
EOF

# 5. Run it as a service that starts on boot.
[ -f /etc/systemd/system/cloudflared.service ] || sudo cloudflared service install
sudo systemctl restart cloudflared
sleep 3
sudo systemctl --no-pager status cloudflared | head -n 5
echo "Tunnel $TUNNEL_NAME ($TUNNEL_ID) serves ssh at $SSH_HOSTNAME"
echo "Next: protect $SSH_HOSTNAME with a Cloudflare Access application (see README.md)."
