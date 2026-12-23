#!/bin/bash
# Runs strava_sync.py every day at 12:00 on this Mac (launchd). Undo: launchctl unload ~/Library/LaunchAgents/com.monica.strava-sync.plist
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
SCRIPT=$([ "$1" = mac ] && echo mac_sync.py || echo strava_sync.py)
PY="$(command -v python3)"
PL=~/Library/LaunchAgents/com.monica.strava-sync.plist
mkdir -p ~/Library/LaunchAgents ~/.strava-sync
cat > "$PL" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.monica.strava-sync</string>
  <key>ProgramArguments</key><array><string>$PY</string><string>$DIR/${SCRIPT}</string></array>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>12</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardOutPath</key><string>$HOME/.strava-sync/last-run.log</string>
  <key>StandardErrorPath</key><string>$HOME/.strava-sync/last-run.log</string>
</dict></plist>
PLIST
launchctl unload "$PL" 2>/dev/null || true
launchctl load "$PL"
echo "Scheduled: every day at 12:00. Log: ~/.strava-sync/last-run.log"
