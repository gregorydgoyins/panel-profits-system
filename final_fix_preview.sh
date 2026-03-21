#!/usr/bin/env bash
set -e

echo "🔥 PANEL PROFITS — FINAL PREVIEW FIX"

# --- sanity ---
if [ ! -d client ]; then
  echo "❌ client/ directory missing"
  exit 1
fi

if [ ! -f pp_backend.mjs ]; then
  echo "❌ pp_backend.mjs missing"
  exit 1
fi

# --- kill everything ---
echo "🧹 Killing node processes"
pkill -f node || true
sleep 1

# --- BACKEND: force port 3001 ---
echo "🔧 Forcing backend port = 3001"
sed -i 's/const PORT = .*/const PORT = 3001;/' pp_backend.mjs || true
sed -i 's/process.env.PORT.*/3001;/' pp_backend.mjs || true

# --- FRONTEND: HARD RESET correct vite config ---
echo "🧨 Truncating client/vite.config.ts"
truncate -s 0 client/vite.config.ts

cat > client/vite.config.ts <<'VITE'
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
        secure: false
      }
    }
  }
});
VITE

echo "✅ client/vite.config.ts rewritten"

# --- clear vite cache ---
echo "🧼 Clearing Vite cache"
rm -rf client/node_modules/.vite || true

# --- start backend ---
echo "🚀 Starting backend"
node pp_backend.mjs > backend.log 2>&1 &
sleep 2

# --- verify backend ---
echo "🔍 Verifying backend"
curl -s http://127.0.0.1:3001/api/health || {
  echo "❌ backend not responding"
  exit 1
}

echo "✅ Backend OK"

# --- start frontend ---
echo "🎨 Starting frontend"
cd client
npm run dev -- --host 0.0.0.0 --port 3000
