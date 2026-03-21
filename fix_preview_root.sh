#!/usr/bin/env bash
set -e

FILE="pp_backend.mjs"

echo "🛠️  Fixing Preview root route in $FILE"

# 1. Safety check
if [ ! -f "$FILE" ]; then
  echo "❌ $FILE not found"
  exit 1
fi

# 2. If root route already exists, do nothing
if grep -q 'app.get("/",' "$FILE"; then
  echo "✅ Root route already exists — nothing to do"
  exit 0
fi

# 3. Insert root route BEFORE the catch-all
sed -i '/app.get("\*",/i \
app.get("/", (req, res) => {\
  res.status(200).send("Panel Profits backend online.");\
});\
' "$FILE"

echo "✅ Root route injected successfully"
echo "ℹ️  Preview will now show backend status instead of JSON error"
