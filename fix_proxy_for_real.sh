#!/usr/bin/env bash
set -e

echo "🧨 PANEL PROFITS — PROXY REALIGNMENT (NO MORE LIES)"

# Kill anything node-related
pkill -f node || true
sleep 1

# Force CLIENT vite proxy (the only one that matters)
if [ -f client/vite.config.ts ]; then
  echo "🔧 Fixing client/vite.config.ts proxy → 3001"
  sed -i 's/127.0.0.1:[0-9]\+/127.0.0.1:3001/g' client/vite.config.ts
  sed -i 's/localhost:[0-9]\+/localhost:3001/g' client/vite.config.ts
else
  echo "❌ client/vite.config.ts NOT FOUND — aborting"
  exit 1
fi

# Nuke vite cache (client side)
echo "🧼 Clearing client Vite cache"
rm -rf client/node_modules/.vite || true

# Start backend
echo "🚀 Starting backend (3001)"
node pp_backend.mjs > backend.log 2>&1 &
sleep 2

# Verify backend
echo "🔍 Backend health:"
curl -s http://127.0.0.1:3001/api/health || true
echo ""

# Start frontend
echo "🎨 Starting frontend"
cd client
npm run dev -- --host 0.0.0.0 --port 3000
