# Shadow Sandbox — Replay Visualization Harness

This sandbox replays offline artifacts for visualization only.
It is non-canonical and non-authoritative.
Nothing here reflects live truth.
Delete `/sandbox` to remove all effects.

## Purpose

Visualize and replay offline artifacts to understand system behavior.

- **Mode:** Non-canonical, non-authoritative, non-shipping
- **Coupling:** None (disk-only, no Supabase)
- **Deletion:** `rm -rf sandbox/`

## Rules (HARD)

- ❌ No Supabase imports
- ❌ No production routes
- ❌ No production stores
- ❌ No environment variables
- ❌ No "fixing" missing data
- ✅ Uses copies of components (*Sandbox.tsx)
- ✅ Uses real TypeScript types
- ✅ Reads disk JSON only
- ✅ Clearly labeled NON-CANONICAL

## Usage

1. Load replay frames from `/sandbox/replay/frames/`
2. Step through timesteps with controls
3. Observe component behavior without touching prod

## What You Can See

- Signal lifecycles (created → confirmed → decayed → invalidated)
- Tier filtering effects
- Page depth and component stress
- Ticker + depth interactions
- Narrative appearance/disappearance
- Cover art density

## Cleanup

When Snap-Back happens:

```bash
rm -rf sandbox/
```

Zero residue. Zero guilt.
