# Physics Amendment Protocol

**STATUS: CONSTITUTIONAL**

This document governs all changes to Panel Profits physics.
It is not documentation. It is law.

---

## Core Principle

**Physics v1.0 rules cannot be changed directly.**

The files in `/canon/physics_v1_0/` are frozen.
They represent the immutable foundation of the system.
Any modification to these files is a constitutional violation.

---

## Amendment Requirements

To change physics, you must:

### 1. Create New Version Directory

```
/canon/physics_v1_1/
```

The new version inherits from the prior version.
It does not replace it.

### 2. Provide Explicit Diff

Document precisely what changed:

```markdown
## Changes from v1.0 → v1.1

### Modified Invariants
- Section X: Changed from "A" to "B"
- Reason: [explicit rationale]

### New Invariants
- Section Y: Added because [reason]

### Removed Invariants
- None (invariants may only be deprecated, not removed)
```

### 3. Written Rationale

Every change must answer:

1. Why is the current rule insufficient?
2. What behavior does the new rule enable?
3. What behavior does it prevent?
4. How does this affect existing code?
5. What is the migration path?

### 4. Update BuildGate Enforcement

If rules change, enforcement must change:

- New patterns to detect
- New invariants to verify
- Updated physics version in output

### 5. Review and Sign-Off

Amendments require explicit human approval.
Silence or omission is not consent.

---

## Prohibited Actions

The following are forbidden:

1. **Direct modification** of `/canon/physics_v1_0/*`
2. **Silent changes** to physics without versioning
3. **Retroactive amendments** that claim "this was always the rule"
4. **Partial amendments** that leave the system inconsistent
5. **Automated amendments** without human review

---

## Amendment Template

```markdown
# Physics Amendment: v1.X

**Date**: YYYY-MM-DD
**Author**: [name]
**Status**: PROPOSED | APPROVED | REJECTED

## Summary
[One paragraph describing the change]

## Rationale
[Why this change is necessary]

## Detailed Changes
[Explicit diff from prior version]

## Impact Analysis
[What code/behavior changes]

## Migration Path
[How to update existing code]

## Sign-Off
- [ ] Author reviewed
- [ ] System architect approved
- [ ] BuildGate updated
- [ ] Stress tests updated
```

---

## Version History

| Version | Date | Status | Summary |
|---------|------|--------|---------|
| v1.0 | 2026-02-03 | FROZEN | Initial physics freeze |

---

## Enforcement

BuildGate enforces amendment protocol:

1. Files in `/canon/physics_v1_0/` are treated as immutable
2. Any direct modification fails the build
3. Build output declares which physics version is enforced

---

## Final Word

This protocol exists because systems rot.

Not from malice, but from convenience.
Not from ignorance, but from "just this once."

Physics v1.0 was frozen because:
- Prices must not be modified by enforcement systems
- Exposures are claims, not assets
- Impact scales consequences, not values
- Determinism requires tick-based time

These truths were proven under stress.
They are not negotiable without explicit amendment.

**This is law, not documentation.**
