# Panel Profits Trading Platform

## Overview
Panel Profits is a virtual trading platform simulating financial markets using comic book assets. It provides a professional dashboard and narrative-driven trading experience, focusing on ethical wealth accumulation within a brutalist, noir-themed UI. The platform emphasizes transaction awareness, realized sales, and Fair Market Value (FMV) states to demonstrate market potential for innovative, socially conscious financial simulations.

## User Preferences
- Communication style: Simple, everyday language
- Terminology: "raw or graded" followed by grade specification (not "slabbed"). RAW = ungraded copy — not submitted to CGC/CBCS. RAW is never a sovereign grade.
- No placeholder/fake data - all displayed content must be real from Supabase
- Price display: Always show full decimals (e.g., $121.50 never $121.5)
- UI goal: TradingView-style detail pages for comics as equities — professional market data density
- Typography: NEVER use bold (font-bold / font-weight 700+). Italics are acceptable. Use font size variation for hierarchy. font-semibold (600) is the maximum allowed weight.
- Grade rules: CGC 10.0 only shown when census sales evidence exists (salesVolume > 0). No Modified/Qualified/Restored/Conserved grades — Universal and Signature Series (SS) only. Variants = entirely different books.
- Jewelers/insert variants (e.g. ASM #311 Jewelers, ASM #238 Tattooz): same cover, different interior insert — the insert IS the asset. These are true variants with their own price history, their own CGC census, and their own classification. Never conflate their census with the base issue.
- Census scope rule: `issue_census_snapshots` rows with `pf_variant_id = null` are issue-level aggregates (all printings combined). Showing this count on a true variant (Jewelers, Newsstand, insert) is misleading. Detail page marks these as "series total · all printings" and adds a warning. Census data is always labeled with scope ('variant' or 'issue').
- Queue grade rule: SOV=9.8 (current queue hardcode — pending fix for sub-9.8 sovereign grades), STD/OTC=9.8 if available else best available. asset_class is always embedded in pricing_snapshot.
- Asset class model: 3 classes only — SOV, STD, OTC (plus UNICORN_CALL for 9.9/10.0 — rules not yet finalized). ANCHOR is a price concept (grade with peak sales_volume across an issue — the liquidity center), not a class. CPR is retired and merged into STD. Classification runs in variantClassifier.cjs after sovereignGradeEnricher.cjs populates sovereign_grade and anchor_grade on issues.
- Sovereign Artifact definition (authoritative): The benchmark clean direct copy of an issue that clears the economic viability floor. Requirements: CGC Universal Blue Label, direct edition (variant_key IN ('standard','direct','base','regular')), unsigned, unmodified, unrestored, unqualified. Grade = highest clean grade ≤ 9.8 with any price evidence (price_cents > 0). Cascade: 9.8 → 9.6 → ... → 4.0 → 2.0 → 1.0 → 0.5. Minimum valid grade is 0.5 (not 0 — zero is not a CGC grade). If 0.5 is the highest priced grade available, that IS the sovereign grade. No sales_volume requirement — if PriceCharting has a price at a grade, a sale is assumed. 9.9 and 10.0 are never sovereign (UNICORN_CALL — rules not yet finalized). Set exclusively by sovereignGradeEnricher.cjs.
- SOV asset class rule: base copy (see above) + sovereign_grade is set + price AT sovereign_grade ≥ $45.00 (economic viability floor — reflects real cost of grading/shipping). The $45 check uses sovPriceCents (price at the sovereign grade), NOT the max price across all grades. No sales_volume requirement. Must be a direct edition (variant_key IN ('standard','direct','base','regular')). A variant is ANYTHING other than a direct — cover-a, cover-b, newsstand, artist covers, print variants, retailer incentives are ALL variants and NEVER SOV.
- anchor_grade definition: the highest grade immediately below sovereign_grade that has valid price data on the base copy. anchor_price = price at that grade. 9.9 and 10.0 are excluded — anchor is always ≤ 9.8. anchor ≠ sovereign is normal (e.g. sovereign=9.8, anchor=9.6 means the next-best clean copy). NOT currently computed or displayed — anchorEngine.cjs is stored for future use. pp_issues.anchor_grade and anchor_price_cents are NULL until anchor is activated.
- STD rule: any artifact. Price at highest available grade ≤ 9.8 is $20.00–$44.99 AND sales_volume > 0 at that grade row. Confirmed market required.
- OTC rule: any artifact. Price < $20.00 at top grade, OR sales_volume null/0 at top grade, OR no grade data at all. Thin or unconfirmed market.
- Signature Series (SS): SOV floor $75.00 — rules not yet finalized. Currently classified as STD.
- Price stats periods: 90 Days / 120 Days / 6 Months (not short 30/60/90 windows)
- Creator links: Always route to local /creator/:name page — never external links

## System Architecture
The platform features a brutalist, noir-inspired UI with dark mode, optimized for desktop displays (1280-1920px), using specific color schemes and custom components built on Radix UI, shadcn/ui, and Tailwind CSS. The frontend is React with TypeScript (Vite), Wouter for routing, and Zustand for state management, leveraging Highcharts and Recharts for data visualization. The backend utilizes Node.js, Express.js, PostgreSQL (Drizzle ORM), and Redis Queue (BullMQ via Upstash Redis).

A canonical governance layer enforces vocabulary and era boundaries using a two-layer temporal model. Supabase acts as the single sovereign database. The system integrates a "CGC Census Backbone" for raw population report data and derived supply signals. A "Reflexive Execution Model" calculates `instrumentIntelligence.computedExecution` server-side, applying `regime_policy` multipliers driven by a "Causal Reflexivity + Tectonic Stress Engine" to manage a 4-state regime system and 7 tectonic pressure tiers.

The financial infrastructure includes a Money Market Spine, Credit Transfer Layer, Securitization Stack, Canonical Ticker Grammar (PPCTG v2.1), a tick engine, and a Forced Deleverage Layer. Trading operates as an Asymmetric Dealer Market with Adversarial AI Desks. An 8-layer Canonical Asset Layer System (L0-L7) and Oracle Attestation Architecture ensure data integrity.

The platform includes a simulation and governance layer with a Drift Engine, Event Governance, Constraint Schema, Market Ecology, Information Asymmetry, Career Mode, and an Agent Network coordinated by an EventBus, employing a Tick-Based Logical Time System and Canonical Decay Normalization. The Canon Equity Pricing Engine uses a core price formula supported by a census-based Scarcity System, with a "Daemon Pipeline" (Sword→Shield→Hammer→Oracle) for data ingestion and validation.

The Equity Detail Page offers a TradingView-style display with 10 panels. Core market hierarchy is `pp_series → pp_issues → comic_instrument_market_artifacts → comic_market_instrument_grade_prices`. The **Panel Profits Translation Layer** (`server/scripts/ppTranslationLayer.cjs`) promotes `canonical_instruments` into this hierarchy via a six-guard pipeline. `canonical_instruments` is the authoritative, immutable registry of tradeable product IDs. The platform classifies items as `base_issue` or `true_variant` and uses an "Instrument Verification Engine" to validate artifact data. A "Foreign Ingestion Pipeline" integrates non-US superhero comics.

The `UNICORN_CALL` market model defines rules for CGC grade 9.9 and 10.0 items, linking them to an underlying `SOV` variant. The platform utilizes a 3-Class Asset Model (`SOV`, `STD`, `OTC`) plus `UNICORN_CALL` for rare grades. ANCHOR is a price concept. The **SOV–ANCHOR Yield Curve** is a key market observability metric, exposed at `/api/market/sov-anchor-spread` and displayed on the `/analytics` → "Market Structure" tab, computing the ratio between 9.8 direct-edition (SOV) and newsstand edition (ANCHOR) prices.

The Metadata Enricher (`server/scripts/metadataEnricher.cjs`) is an incremental pipeline using OpenRouter (Llama 3.3 70B) to collect contextual metadata for series and issues, storing it in `pp_series_metadata` and `pp_issue_metadata` tables. It processes `is_priceable = true` issues, checkpoints for resumability, and re-enriches stale data after 30 days.

PriceCharting CSV columns map to `comic_market_instruments` slots (all prices in CENTS):
| CSV Column | PP Field | Grade Label |
|---|---|---|
| `loose-price` | `ungraded_value` | RAW |
| `cib-price` | `grade_4_0_value` | 4.0 |
| `new-price` | `grade_6_0_value` | 6.0 |
| `graded-price` | `grade_8_0_value` | 8.0 |
| `box-only-price` | `grade_9_2_value` | 9.2 |
| `condition-17-price` | `grade_9_4_value` | 9.4 |
| `condition-18-price` | `grade_9_6_value` | 9.6 |
| `manual-only-price` | `grade_9_8_value` | 9.8 |
| `bgs-10-price` | `grade_10_0_value` | 10.0 |
GRADE WHITELIST: RAW, 4.0, 6.0, 8.0, 9.2, 9.4, 9.6, 9.8, 10.0. Ladder JSON is NEVER used as a price source. CSV is the sole source.

## External Dependencies
- Supabase: PostgreSQL database
- Pinecone: Vector database
- Upstash Redis: Redis service for queuing (BullMQ)
- OpenRouter AI: AI-powered features
- NewsData.io: Real-time comic book news feed
- OpenAI: `text-embedding-3-small` model
- Google Fonts: Typography
- Radix UI: UI component library
- Highcharts: Data visualization
- Recharts: Data visualization
- Lucide React: Icon library
- Vite: Frontend build tool
- Tailwind CSS: Utility-first CSS framework
- TanStack Query: Data fetching
- Zustand: State management
- React Hook Form: Form management
- Zod: Schema validation
- Drizzle ORM: TypeScript ORM
- Date-fns: Date utility library