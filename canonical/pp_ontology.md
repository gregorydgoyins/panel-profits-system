# Panel Profits Canonical Ontology

This document defines the vocabulary of Panel Profits. Every concept used in regime math,
profiling, classification, or reporting must trace back to a definition here. No vendor
terminology is present in this document.

---

## Instrument

A unique, priceable market entity. An instrument corresponds to a single comic book
variant at a specific condition grade. It is the atomic unit of trading and valuation
in Panel Profits.

An instrument has an identity (series, issue, variant, grade), a publication year, and
a set of price observations sourced from market evidence.

## Work

A comic book series — the parent grouping above individual issues. A Work has a publisher,
a title, and a publication span. Multiple Issues belong to one Work.

## Variant

A specific physical edition of an Issue. Variants are distinguished by cover differences,
printing differences, newsstand vs. direct, or other physical distinctions that create
separate market pricing. A variant is not a grade. Grades are applied on top of a variant.

## Observation

A single recorded price point for an instrument at a specific condition grade, sourced
from a named market source. Observations are immutable records of historical evidence.
They are not estimates or interpolations. An observation without a source is not valid.

## Cultural Era

A historical classification of a comic book based on its publication year. Cultural eras
are used for display, classification, and editorial context only. They do not drive
pricing physics, liquidity floors, or regime math.

Nine cultural eras are recognized:
- Platinum    (before 1938)
- Golden      (1938–1945)
- Atomic      (1946–1955)
- Silver      (1956–1969)
- Bronze      (1970–1983)
- Copper      (1984–1991)
- Modern      (1992–2003)
- Independent (2004–2016)
- Postmodern  (after 2016)

Cultural era boundaries are defined solely in canonical/era_definitions.ts.

## Structural Regime

The six-bucket classification that drives all pricing physics, liquidity floors,
volatility parameters, and regime math tables. Unlike cultural era, structural regime
has direct mathematical consequences.

Six structural regimes are recognized:
- golden      (covers all issues through 1955, including Platinum and Atomic cultural eras)
- silver      (1956–1969)
- bronze      (1970–1983)
- copper      (1984–1991)
- modern      (1992–2003)
- post_modern (2004 onward)

Structural regime boundaries are defined solely in canonical/era_definitions.ts.
No file outside canonical/era_definitions.ts may declare or compute regime boundaries.

## Condition

The physical state of a comic book. Panel Profits recognizes two condition types:

- Authoritative: graded by a recognized third-party grading authority (CGC, CBCS).
  Carries a numerical grade on a 0.0–10.0 scale.
- Raw: ungraded copy, assessed at point of sale without third-party certification.
  May carry a descriptive or approximate grade.

Restoration, qualification, and modification flags invalidate authoritative status.

## Liquidity

A measure of how actively and reliably an instrument can be bought or sold at fair
market value. High liquidity = frequent transactions, narrow spreads, multiple grade
tiers priced. Low liquidity = sparse transactions, wide spreads, few or no graded sales.
Liquidity is computed from observed transaction counts and grade ladder completeness.

## Scarcity

A measure of supply constraint for an instrument, derived from census data (population
reports) and survival estimates. Scarcity is distinct from liquidity — a scarce instrument
may still be liquid if it trades frequently among collectors. Scarcity affects the
volatility and spread parameters in regime math.

## Confidence

A composite score expressing the reliability of an instrument's FMV estimate.
Confidence is derived from: number of observations, recency of observations,
grade ladder completeness, source authority weights, and census density.
A low-confidence instrument requires wider spreads and higher fill uncertainty.

## Transaction Presence

A boolean indicator of whether any market transaction evidence exists for an instrument.
An instrument with transaction_presence = false has no recorded sales and cannot be
reliably priced. It may still be ingested as a structural placeholder.

## Grade Authority

The organization that has certified the condition of a graded copy.
Recognized grade authorities: CGC (Certified Guaranty Company), CBCS (Comics Buyer's
Guide Certified). All other grading claims are treated as raw/unverified.
