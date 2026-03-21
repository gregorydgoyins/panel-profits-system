#!/usr/bin/env bash
set -e

echo "🎬 PANEL PROFITS — DASHBOARD VISUAL LOCK"

CSS="client/src/index.css"
truncate -s 0 "$CSS"

printf '%s\n' \
":root {" \
"  --bg-main: #0b0e14;" \
"  --bg-panel: #121826;" \
"  --rim-foundation: rgba(80,120,255,0.25);" \
"  --rim-secondary: rgba(255,180,80,0.25);" \
"  --text-main: #e6e8ef;" \
"}" \
"" \
"html, body {" \
"  margin: 0;" \
"  padding: 0;" \
"  background: var(--bg-main);" \
"  color: var(--text-main);" \
"  font-family: system-ui, -apple-system, BlinkMacSystemFont, sans-serif;" \
"}" \
"" \
".dashboard-root {" \
"  display: grid;" \
"  grid-template-rows: auto auto 1fr;" \
"  height: 100vh;" \
"  gap: 12px;" \
"  padding: 12px;" \
"}" \
"" \
".dashboard-header {" \
"  padding: 12px 16px;" \
"  background: var(--bg-panel);" \
"  border: 1px solid var(--rim-foundation);" \
"}" \
"" \
".dashboard-tickers {" \
"  display: grid;" \
"  grid-template-columns: 1fr 1fr;" \
"  gap: 12px;" \
"}" \
"" \
".ticker {" \
"  padding: 10px 14px;" \
"  background: var(--bg-panel);" \
"  border: 1px solid var(--rim-secondary);" \
"}" \
"" \
".dashboard-grid {" \
"  display: grid;" \
"  grid-template-columns: repeat(2, 1fr);" \
"  grid-auto-rows: minmax(180px, auto);" \
"  gap: 16px;" \
"}" \
"" \
".widget {" \
"  background: var(--bg-panel);" \
"  border: 1px solid var(--rim-foundation);" \
"  padding: 16px;" \
"  box-sizing: border-box;" \
"}" \
"" \
".widget:hover {" \
"  border-color: rgba(120,160,255,0.5);" \
"}" > "$CSS"

echo "✅ Dashboard layout frozen"
echo "🧊 Visual architecture locked"
