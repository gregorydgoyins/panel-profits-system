#!/usr/bin/env bash
set -e

FILE="pp_backend.mjs"

grep -q "express.static" "$FILE" && {
  echo "ℹ️ Preview already wired"
  exit 0
}

echo "🔧 Wiring Express root → Vite dev (preview only)"

sed -i '/app.listen/i \
if (process.env.NODE_ENV !== "production") {\
  app.get("/", (req, res) => {\
    res.redirect("http://localhost:3000");\
  });\
}\
' "$FILE"

echo "✅ Preview redirect installed"
