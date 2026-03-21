#!/usr/bin/env bash
set -e

echo "🔥 PANEL PROFITS — ORBITAL RESET STARTING"

# 1. Kill any running node processes (safe inside Replit container)
echo "🧹 Killing stray node processes..."
pkill -f node || true

# 2. Enforce backend port = 3001
echo "🔧 Forcing backend to bind to port 3001..."
sed -i 's/process.env.PORT || [0-9]\+/process.env.PORT || 3001/g' pp_backend.mjs || true
sed -i 's/PORT = [0-9]\+/PORT = 3001/g' pp_backend.mjs || true

# 3. Enforce Vite proxy target = 3001
echo "🔧 Forcing frontend proxy to 3001..."
sed -i 's/127.0.0.1:[0-9]\+/127.0.0.1:3001/g' vite.config.ts || true

# 4. Clear Vite cache (prevents ghost proxy errors)
echo "🧼 Clearing Vite cache..."
rm -rf client/node_modules/.vite || true

# 5. Start backend first (background)
echo "🚀 Starting backend on 3001..."
node pp_backend.mjs > backend.log 2>&1 &

# 6. Wait for backend to come up
echo "⏳ Waiting for backend..."
sleep 2

# 7. Sanity check backend
echo "🔍 Verifying backend..."
curl -s http://127.0.0.1:3001/api/health || echo "⚠️ backend health endpoint missing (non-fatal)"

# 8. Start frontend
echo "🎨 Starting frontend..."
cd client
npm run dev -- --host 0.0.0.0 --port 3000
