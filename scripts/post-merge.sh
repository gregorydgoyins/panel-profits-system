#!/bin/bash
set -e

echo "[post-merge] Installing root dependencies..."
npm install --legacy-peer-deps 2>/dev/null || npm install 2>/dev/null || true

echo "[post-merge] Installing client dependencies..."
cd client && npm install --legacy-peer-deps 2>/dev/null || npm install 2>/dev/null || true
cd ..

echo "[post-merge] Done."
