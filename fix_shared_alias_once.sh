#!/usr/bin/env bash
set -e

echo "🔥 PANEL PROFITS — FINAL SHARED ALIAS FIX"

# ---- sanity ----
[ -d client/src ] || { echo "❌ client/src missing"; exit 1; }

# ---- kill node ----
pkill -f node || true
sleep 1

# ---- ensure shared dir ----
echo "📁 Ensuring client/src/shared"
mkdir -p client/src/shared

# ---- link existing shared dirs if found ----
for DIR in shared utils knowledge entry; do
  if [ -d "$DIR" ]; then
    echo "🔗 Linking $DIR → client/src/shared/$DIR"
    rm -rf "client/src/shared/$DIR"
    ln -s "$(pwd)/$DIR" "client/src/shared/$DIR"
  fi
done

# ---- rewrite vite.config.ts ----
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
      "@shared": path.resolve(__dirname, "src/shared"),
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

echo "✅ Vite alias written"

# ---- rewrite tsconfig.json ----
echo "🧨 Rewriting client/tsconfig.json"
truncate -s 0 client/tsconfig.json

cat > client/tsconfig.json <<'TS'
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"],
      "@assets/*": ["src/assets/*"],
      "@shared/*": ["src/shared/*"]
    },
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": false,
    "skipLibCheck": true
  }
}
TS

echo "✅ TS alias written"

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
