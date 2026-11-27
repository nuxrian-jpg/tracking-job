#!/data/data/com.termux/files/usr/bin/bash
cd ~/autohunter-hp
pkill -f "cloudflared|localhost.run" 2>/dev/null || true
: > tunnel.log
: > public-url.txt

pgrep -f "start-forever.sh" >/dev/null || nohup bash start-forever.sh >/dev/null 2>&1 &
sleep 2

if ! command -v cloudflared >/dev/null 2>&1; then
  pkg update -y >/dev/null 2>&1 || true
  pkg install cloudflared -y >/dev/null 2>&1 || true
fi

if command -v cloudflared >/dev/null 2>&1; then
  nohup cloudflared tunnel --url http://127.0.0.1:3000 > tunnel.log 2>&1 &
else
  pkg install openssh -y >/dev/null 2>&1 || true
  nohup ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R 80:127.0.0.1:3000 nokey@localhost.run > tunnel.log 2>&1 &
fi

for i in $(seq 1 25); do
  URL=$(grep -oE 'https://[a-zA-Z0-9.-]+\.(trycloudflare\.com|lhr\.life)' tunnel.log | head -n 1)
  if [ -n "$URL" ]; then
    echo "$URL" > public-url.txt
    echo ""
    echo "===================================================="
    echo "LINK PUBLIK AKTIF: $URL"
    echo "===================================================="
    exit 0
  fi
  sleep 1
done

echo "Menunggu koneksi tunnel... Cek log:"
tail -n 15 tunnel.log
