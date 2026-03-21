# ORACLE VERSIONING & DEPRECATION LAW

**Status:** Binding  
**Scope:** Oracle outputs, schemas, prompts  
**Supremacy:** Subordinate only to the No-Drift Constitution

---

## I. VERSION IDENTITY

Every Oracle output must declare an immutable version identifier:

```
oracle_version = ORACLE_v<MAJOR>.<MINOR>.<PATCH>_<HASH>
```

The `<HASH>` represents:
- Prompt text
- Schema definition
- Determinism header

Any change to those inputs must change the hash.

---

## II. VERSION CLASSES

### MAJOR VERSION

A Major version increment indicates:
- Schema shape changes
- Field additions/removals
- Semantic meaning changes
- State-machine changes

**Effect:**
- Breaks backward compatibility
- Requires explicit downstream re-consent
- May not coexist silently with prior majors

### MINOR VERSION

A Minor version increment indicates:
- Expanded coverage
- Improved reasoning fidelity
- New canonical correlations
- No schema changes

**Effect:**
- Backward compatible
- May coexist with earlier minors
- UI may render both

### PATCH VERSION

A Patch version increment indicates:
- Bug correction
- Confidence calibration
- Non-semantic clarification

**Effect:**
- Fully backward compatible
- Supersedes prior patch automatically

---

## III. COEXISTENCE RULES

Multiple Oracle versions may exist simultaneously.

The UI:
- Must render the latest compatible version
- Must not merge across versions
- Must not compare versions

Version selection is not user-controlled.

---

## IV. DEPRECATION PROCESS

Deprecation must be:
- Explicit
- Versioned
- Announced in Canonical metadata

A deprecated version:
- Remains readable
- Remains renderable
- Produces no new outputs

**Hard deletion is forbidden.**

---

## V. ILLEGAL VERSIONING BEHAVIOR

The following are violations:
- Silent prompt edits
- Schema drift without version bump
- Retroactive reinterpretation
- UI-side version filtering
- "Hotfixing" outputs post-emit

---

## VI. FAILURE MODE

If version compatibility cannot be determined:

**Render nothing.**

Silence preserves trust.

---

## VII. FINAL LAW

**Oracle versions may evolve, but truth must never shift invisibly.**
