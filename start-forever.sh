#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock 2>/dev/null || true
cd ~/autohunter-hp
while true; do
  pkill -9 -f chromium 2>/dev/null || true
  rm -f browser_profile/Singleton* 2>/dev/null || true
  node server.js >> server.log 2>&1
  sleep 2
done
