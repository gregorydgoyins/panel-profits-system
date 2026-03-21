#!/usr/bin/env bash
set -e

echo "🛠️ FIXING PREVIEW IMAGE IMPORTS"

TARGET="client/src/pages/NarrativeDetailPage.tsx"

if [ ! -f "$TARGET" ]; then
  echo "❌ File not found: $TARGET"
  exit 1
fi

# Comment out superhero image imports (non-critical)
sed -i 's/^import superheroImg/# import superheroImg/g' "$TARGET"
sed -i 's/^import .*stock_images/# import stock_images/g' "$TARGET"

echo "✅ Image imports disabled for Preview safety"

# Optional: add placeholder fallback if not present
grep -q "PREVIEW_SAFE_PLACEHOLDER" "$TARGET" || sed -i '1i\// PREVIEW_SAFE_PLACEHOLDER' "$TARGET"

echo "🔄 Restarting frontend dev server"
npm run dev:replit

echo "🎉 Preview should now load"
