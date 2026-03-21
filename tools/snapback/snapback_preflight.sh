#!/bin/bash

echo "=== SNAP-BACK PREFLIGHT CHECK ==="
echo "Status: INERT (manual execution required)"
echo ""

if [ "$1" != "--execute" ]; then
  echo "This script is INERT until manually invoked with --execute flag."
  echo ""
  echo "Preflight Checklist:"
  echo "  [ ] Supabase billing resolved"
  echo "  [ ] Database accessible (no 'Tenant not found' errors)"
  echo "  [ ] Oracle tables exist with data"
  echo "  [ ] oracle_version consistent across all tables"
  echo "  [ ] No SHAPE VIOLATION errors in console"
  echo "  [ ] UI renders Oracle content correctly"
  echo ""
  echo "To execute: ./snapback_preflight.sh --execute"
  exit 0
fi

echo "Executing preflight checks..."
echo ""

echo "[1/4] Checking TypeScript compilation..."
npx tsc --noEmit 2>/dev/null
if [ $? -eq 0 ]; then
  echo "  PASS: TypeScript compiles"
else
  echo "  FAIL: TypeScript errors detected"
  exit 1
fi

echo "[2/4] Checking Oracle schema verification..."
npx tsx tools/snapback/verify_oracle_schema.ts
if [ $? -eq 0 ]; then
  echo "  INFO: Schema report generated"
else
  echo "  WARN: Schema verification incomplete"
fi

echo "[3/4] Checking Oracle version verification..."
npx tsx tools/snapback/verify_oracle_version.ts
if [ $? -eq 0 ]; then
  echo "  INFO: Version report generated"
else
  echo "  WARN: Version verification incomplete"
fi

echo "[4/4] Final status..."
echo "  READY: Preflight complete. Manual database verification required."
echo ""
echo "Next steps:"
echo "  1. Resume Supabase project"
echo "  2. Run: SELECT COUNT(*) FROM oracle_interpretations;"
echo "  3. Verify UI shows Oracle content"
echo "  4. Check console for SHAPE VIOLATION errors"
