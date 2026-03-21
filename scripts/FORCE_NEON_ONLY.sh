#!/usr/bin/env bash
set -e

echo "🔥 FORCING NEON AS SINGLE SOURCE OF TRUTH"

# 1. Disable Supabase imports everywhere
grep -rl "supabaseComicService" server | xargs sed -i.bak 's/supabaseComicService/neonComicService/g'

grep -rl "@supabase/supabase-js" server | xargs sed -i.bak 's/^/\/\/ DISABLED: /'

# 2. Force Neon service import
grep -rl "neonComicService" server | xargs sed -i.bak \
  's|from .*supabase.*|from "../services/neonComicService.js"|g'

# 3. Hard-fail if Supabase is called at runtime
cat > server/services/supabaseComicService.ts <<'KILL'
throw new Error("❌ SUPABASE DISABLED — USE NEON ONLY");
export {};
KILL

# 4. Force all comic routes to Neon
sed -i.bak '
s/fetchRandomComics/fetchRandomComicsNeon/g;
s/fetchKeyIssues/fetchKeyIssuesNeon/g;
s/getTrendingComics/getTrendingComicsNeon/g;
' server/index.ts

# 5. Log Neon counts on boot
sed -i.bak '/app.listen/a \
console.log("🧠 NEON MODE ENABLED");\
' server/index.ts

echo "✅ SUPABASE REMOVED"
echo "✅ NEON FORCED"
echo "👉 Restart the app now"
