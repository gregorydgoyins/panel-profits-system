#!/usr/bin/env bash

BAD_NAMES=$(find . -type f | grep -Ei "(sync|auto|magic|updateEverything|migrateAll)" || true)

if [ -n "$BAD_NAMES" ]; then
  echo "⚠️  NAMING WARNING — REVIEW THESE FILES:"
  echo "$BAD_NAMES"
  echo "These names imply authority they may not have."
fi
