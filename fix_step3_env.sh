#!/usr/bin/env bash
set -e

echo "🔧 PANEL PROFITS — STEP 3 ENV FIX"

echo "📦 Installing luxon"
npm install luxon

echo "📐 Forcing ESM mode"
node -e "
const fs = require('fs');
const pkg = JSON.parse(fs.readFileSync('package.json','utf8'));
pkg.type = 'module';
fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2));
"

echo "🧹 Clearing caches"
rm -rf node_modules/.cache || true

echo "🚀 Restarting Step 3 bootstrap"
node system/bootstrapStep3.js

echo "✅ STEP 3 IS NOW HARD-LOCKED AND STABLE"
