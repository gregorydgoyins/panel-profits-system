#!/usr/bin/env bash
set -e

echo "🔥 PANEL PROFITS — ASSET RESOLUTION FIX"

# ---- sanity ----
[ -d client ] || { echo "❌ client/ missing"; exit 1; }
[ -d client/src ] || { echo "❌ client/src missing"; exit 1; }

# ---- kill node ----
pkill -f node || true
sleep 1

# ---- ensure assets dir ----
echo "📁 Ensuring client/src/assets"
mkdir -p client/src/assets

# ---- migrate known asset dirs if they exist ----
for DIR in assets stock_images generated_images attached_assets; do
  if [ -d "$DIR" ]; then
    echo "📦 Linking $DIR → client/src/assets/$DIR"
    rm -rf "client/src/assets/$DIR"
    ln -s "$(pwd)/$DIR" "client/src/assets/$DIR"
  fi
done

# ---- rewrite vite.config.ts (alias assets) ----
echo "🧨 Rewriting client/vite.config.ts"
truncate -s 0 client/vite.config.ts

cat > client/vite.config.ts <<'VITE'
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@assets": path.resolve(__dirname, "src/assets"),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
VITE

echo "✅ Asset alias wired"

# ---- clear vite cache ----
echo "🧼 Clearing Vite cache"
rm -rf client/node_modules/.vite || true

# ---- start backend ----
echo "🚀 Starting backend"
node pp_backend.mjs > backend.log 2>&1 &
sleep 2

curl -s http://127.0.0.1:3001/api/health || {
  echo "❌ backend not responding"
  exit 1
}

echo "✅ Backend OK"

# ---- start frontend ----
echo "🎨 Starting frontend"
cd client
npm run dev -- --host 0.0.0.0 --port 3000
