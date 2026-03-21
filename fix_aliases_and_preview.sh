#!/usr/bin/env bash
set -e

echo "🔥 PANEL PROFITS — FINAL ALIAS FIX"

# --- sanity ---
[ -d client ] || { echo "❌ client/ missing"; exit 1; }
[ -d client/src ] || { echo "❌ client/src missing"; exit 1; }

# --- kill node ---
pkill -f node || true
sleep 1

# --- VITE CONFIG ---
echo "🧨 Resetting client/vite.config.ts"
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

echo "✅ vite.config.ts written"

# --- TS CONFIG ---
echo "🧨 Resetting client/tsconfig.json"
truncate -s 0 client/tsconfig.json

cat > client/tsconfig.json <<'TS'
{
  "compilerOptions": {
    "target": "ESNext",
    "useDefineForClassFields": true,
    "lib": ["DOM", "DOM.Iterable", "ESNext"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  },
  "include": ["src"]
}
TS

echo "✅ tsconfig.json written"

# --- clear vite cache ---
echo "🧼 Clearing Vite cache"
rm -rf client/node_modules/.vite || true

# --- start backend ---
echo "🚀 Starting backend"
node pp_backend.mjs > backend.log 2>&1 &
sleep 2

curl -s http://127.0.0.1:3001/api/health || {
  echo "❌ backend not responding"
  exit 1
}

echo "✅ Backend OK"

# --- start frontend ---
echo "🎨 Starting frontend"
cd client
npm run dev -- --host 0.0.0.0 --port 3000
