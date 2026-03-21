#!/usr/bin/env bash
set -e

echo "🧹 HARD RESET: Killing all Node processes"
pkill -f node || true
pkill -f vite || true

sleep 1

echo "🧼 Clearing Vite + Node caches"
rm -rf client/node_modules/.vite || true
rm -rf node_modules/.cache || true

echo "🚀 Starting BACKEND on 3001 (single instance)"
node pp_backend.mjs &

sleep 1

echo "🌐 Starting FRONTEND on 5000 (Preview-safe)"
cd client
npm run dev -- --host 0.0.0.0 --port 5000 --strictPort &

echo ""
echo "✅ CLEAN BOOT COMPLETE"
echo "→ Backend: 3001"
echo "→ Frontend (Preview): 5000"
echo ""
echo "Now open the Preview tab."
