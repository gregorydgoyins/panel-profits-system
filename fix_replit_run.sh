#!/usr/bin/env bash
set -e

echo "🔍 Inspecting package.json..."

if [ ! -f package.json ]; then
  echo "❌ No package.json found at project root."
  exit 1
fi

START_CMD=""

# Prefer npm start if it exists
if node -e "const p=require('./package.json'); process.exit(p.scripts && p.scripts.start ? 0 : 1)"; then
  START_CMD="npm start"
else
  # Fallback to main entry
  MAIN=$(node -e "const p=require('./package.json'); console.log(p.main||'')")
  if [ -n "$MAIN" ]; then
    START_CMD="node $MAIN"
  else
    # Last-resort dev server guess (safe defaults)
    if grep -q '"vite"' package.json; then
      START_CMD="npm run dev -- --host 0.0.0.0 --port 3000"
    elif grep -q '"next"' package.json; then
      START_CMD="npm run dev -p 3000"
    else
      START_CMD="node index.js"
    fi
  fi
fi

echo "▶️  Using run command: $START_CMD"

cat > .replit <<REPLIT
language = "nodejs"
run = "$START_CMD"
REPLIT

echo "✅ .replit written successfully"
echo "➡️  Now click STOP, then RUN (do NOT use the terminal)"
