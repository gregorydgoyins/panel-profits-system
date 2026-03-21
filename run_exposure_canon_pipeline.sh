#!/usr/bin/env bash
set -euo pipefail

echo "=== PPiB EXPOSURE CANON PIPELINE START ==="

echo ""
echo "[1/5] CLASSIFYING EXPOSURES (pre-capital)"
npm run agents:classify

echo ""
echo "[2/5] CAPITAL COMPLETION (UNDER_CONSTRUCTION only)"
npm run agents:capital

echo ""
echo "[3/5] RE-CLASSIFYING EXPOSURES (post-capital)"
npm run agents:classify

echo ""
echo "[4/5] ORACLE RE-ATTESTATION"
npm run agents:oracle

echo ""
echo "[5/5] CANON VALIDATION (NON-BYPASSABLE)"
npm run canon:validate

echo ""
echo "=== PPiB EXPOSURE CANON PIPELINE COMPLETE ==="
