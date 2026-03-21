# Panel Profits Developer Guide
## Complete Technical Reference for Development & Production

**Version:** 1.0 | **Last Updated:** December 2024 | **Total Comics:** 935,000+

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [System Architecture](#2-system-architecture)
3. [Database Architecture](#3-database-architecture)
4. [Era Tables & Expansion Pipeline](#4-era-tables--expansion-pipeline)
5. [API Routes Reference](#5-api-routes-reference)
6. [Services & Workers](#6-services--workers)
7. [Frontend Architecture](#7-frontend-architecture)
8. [Pricing Kernel](#8-pricing-kernel)
9. [AI Integrations](#9-ai-integrations)
10. [Operational Runbooks](#10-operational-runbooks)
11. [Troubleshooting](#11-troubleshooting)
12. [Appendix: Key Files](#12-appendix-key-files)

---

## 1. Executive Summary

### What is Panel Profits?

Panel Profits is a virtual trading platform simulating financial markets using comic book assets. It combines:
- **Virtual Stock Trading** - Trade comic issues like stocks
- **Multi-Era Catalog** - 5 comic eras from 1938-present with 900,000+ comics
- **Real Pricing Data** - FMV from Heritage Auctions, GoCollect, Overstreet
- **Watchmen-Inspired UI** - Brutalist, noir-inspired Bloomberg Terminal aesthetic

### Critical Mandate: NO FAKE DATA

**ABSOLUTE RULE:** All displayed content must be real, verified data. No placeholder or mock data in production paths.

### Development vs Production

| Environment | Database | Purpose | Access |
|-------------|----------|---------|--------|
| **Development** | Neon PostgreSQL | All CRUD operations | Full read/write |
| **Production** | Neon PostgreSQL | Live user-facing | Read-heavy |
| **Supabase** | PostgreSQL | Legacy Marvel display | READ-ONLY |

---

## 2. System Architecture

### Technology Stack

```
┌─────────────────────────────────────────────────────────────┐
│                      FRONTEND                                │
│  React 18 + TypeScript + Vite + Tailwind CSS + Radix UI     │
│  Port: 5000 (exposed to internet)                            │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      BACKEND                                 │
│  Node.js + Express.js + TypeScript                           │
│  Port: 3001 (internal API)                                   │
└─────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│   Neon DB       │ │   Supabase      │ │   OpenRouter    │
│   (Primary)     │ │   (Read-Only)   │ │   (AI)          │
│   PostgreSQL    │ │   PostgreSQL    │ │   LLaMA/Claude  │
└─────────────────┘ └─────────────────┘ └─────────────────┘
```

### File Structure

```
/home/runner/workspace/
├── client/                    # Frontend React app
│   ├── src/
│   │   ├── components/       # React components
│   │   │   └── widgets/      # Dashboard widgets
│   │   ├── lib/
│   │   │   └── pricing/      # Pricing kernel
│   │   ├── pages/            # Route pages
│   │   └── styles/           # CSS & styling docs
│   └── index.html
├── server/                   # Backend Express app
│   ├── routes/               # API route handlers
│   ├── services/             # Business logic services
│   └── index.ts              # Main server entry
├── db/                       # Database schemas
│   └── schema.ts             # Drizzle ORM schema
├── docs/                     # Documentation
└── replit.md                 # Project memory/config
```

---

## 3. Database Architecture

### Two-Database System

**Rule:** Neon = Primary (Read+Write), Supabase = Legacy Display (Read-Only)

#### Neon Database (Primary)

**Connection:** `DATABASE_URL` environment variable

| Table | Purpose | Records |
|-------|---------|---------|
| `golden_age_comics` | 1938-1956 comics | 250,435 |
| `silver_age_comics` | 1956-1970 comics | 336,665 |
| `bronze_age_comics` | 1970-1985 comics | 196,261 |
| `copper_age_comics` | 1985-1996 comics | 113,000+ |
| `modern_age_comics` | 1996-present comics | 38,000+ |
| `manifest_series` | Series catalog for expansion | 2,000+ |
| `manifest_publishers` | Publisher catalog | 1,376 |
| `fmv_sources` | Verified FMV pricing data | - |
| `comic_covers` | Verified cover images | - |

#### Supabase Database (Read-Only)

**Connection:** `SUPABASE_URL` + `SUPABASE_ANON_KEY`

| Table | Purpose | Notes |
|-------|---------|-------|
| `comic_issues` | Legacy Marvel comics | 183,000+ records |

**NEVER write to Supabase from code** - it's read-only for display.

### Era Table Schema

Each era table follows this pattern:

```sql
CREATE TABLE {era}_age_comics (
  id SERIAL PRIMARY KEY,
  publisher VARCHAR(255) NOT NULL,
  series VARCHAR(500) NOT NULL,
  issue_number VARCHAR(50) NOT NULL,
  cover_year INTEGER,
  cover_month INTEGER,
  country VARCHAR(100) DEFAULT 'USA',
  variant_type VARCHAR(100) DEFAULT 'standard',
  variant_description TEXT,
  variant_ratio VARCHAR(50),        -- For Modern Age ratio variants
  cover_url TEXT,
  cover_verified BOOLEAN DEFAULT FALSE,
  cover_source VARCHAR(100),
  fmv_estimate DECIMAL(10,2),
  status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(publisher, series, issue_number, variant_type)
);
```

---

## 4. Era Tables & Expansion Pipeline

### Manifest-First Expansion System

The expansion follows this pipeline:

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│  AI Manifest    │ →  │  Variant        │ →  │  Cover Bot      │
│  Discovery      │    │  Expansion      │    │  Verification   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
        │                      │                      │
        ▼                      ▼                      ▼
   manifest_series →    {era}_age_comics →    cover_url verified
```

### Stage 1: AI Manifest Discovery

**Service:** `server/services/{era}AgeManifestV2.ts`

**What it does:**
1. Loops through publisher list
2. Calls OpenRouter AI (LLaMA 3.3 70B) for each publisher
3. Asks AI to list ALL superhero series for that era
4. Inserts series into `manifest_series` table with status='pending'

**Trigger API:**
```bash
POST /api/{era}-age/manifest-v2
```

**Example Response:**
```json
{"success": true, "message": "Copper Age Manifest V2 started"}
```

### Stage 2: Variant Expansion

**Service:** `server/services/{era}AgeVariantExpansion.ts`

**What it does:**
1. Reads pending series from `manifest_series` WHERE era = '{Era} Age'
2. For each series, generates all issues (1 to total_issues)
3. For each issue, creates standard + variant types based on probability weights
4. Inserts into `{era}_age_comics` table
5. Marks series as status='expanded' in manifest_series

**Trigger API:**
```bash
POST /api/{era}-age/expand-variants
```

### Variant Types by Era

#### Golden Age (1938-1956) - 8 variants
```typescript
{ type: 'standard', weight: 1.0 }
{ type: 'uk_pence', weight: 0.15 }
{ type: 'canadian', weight: 0.10 }
{ type: 'ashcan', weight: 0.02 }
```

#### Silver Age (1956-1970) - 12 variants
```typescript
{ type: 'newsstand', weight: 0.8 }
{ type: 'uk_pence', weight: 0.25 }
{ type: 'price_variant', weight: 0.15 }
```

#### Bronze Age (1970-1985) - 25 variants
```typescript
{ type: 'newsstand', weight: 0.9 }
{ type: 'direct', weight: 0.7 }
{ type: 'whitman', weight: 0.15 }
{ type: 'mark_jewelers', weight: 0.10 }
{ type: 'cpv', weight: 0.08 }  // Canadian Price Variant
```

#### Copper Age (1985-1996) - 43 variants (SPECULATOR BOOM)
```typescript
{ type: 'newsstand', weight: 0.85 }
{ type: 'direct', weight: 0.90 }
{ type: 'chromium_cover', weight: 0.15 }
{ type: 'hologram', weight: 0.12 }
{ type: 'polybagged', weight: 0.25 }
{ type: 'gold_edition', weight: 0.12 }
{ type: 'sdcc', weight: 0.03 }
{ type: 'ratio_1_100', weight: 0.005 }
```

#### Modern Age (1996-present) - 110+ variants (THE MOST EVER)
```typescript
// Cover variants
{ type: 'variant_a', weight: 0.70 }
{ type: 'variant_b', weight: 0.65 }
{ type: 'virgin', weight: 0.35 }

// Retailer incentive ratios
{ type: 'ratio_1_10', weight: 0.30 }
{ type: 'ratio_1_25', weight: 0.15 }
{ type: 'ratio_1_50', weight: 0.10 }
{ type: 'ratio_1_100', weight: 0.05 }
{ type: 'ratio_1_500', weight: 0.01 }
{ type: 'ratio_1_1000', weight: 0.005 }

// Convention exclusives
{ type: 'sdcc', weight: 0.08 }
{ type: 'nycc', weight: 0.07 }
{ type: 'c2e2', weight: 0.05 }

// Store exclusives
{ type: 'midtown', weight: 0.06 }
{ type: 'unknown_comics', weight: 0.05 }

// Artist variants
{ type: 'artgerm', weight: 0.08 }
{ type: 'peach_momoko', weight: 0.05 }
{ type: 'j_scott_campbell', weight: 0.05 }
```

### Stage 3: Cover Bot Verification

**Service:** `server/services/verifiedCoverBot.ts`

**What it does:**
1. Queries comics WHERE cover_url IS NULL
2. Searches cover sources in priority order:
   - Internet Archive
   - Grand Comics Database (GCD)
   - League of Comic Geeks
3. Verifies URL with HTTP HEAD request (must return 200)
4. Only saves verified, working URLs

**Trigger API:**
```bash
POST /api/{era}-age/cover-bot/start
Body: {"batchSize": 50}
```

---

## 5. API Routes Reference

### Era Routes Pattern

Each era has consistent route patterns:

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/api/{era}-age/manifest-v2` | Start AI series discovery |
| POST | `/api/{era}-age/manifest-v2/stop` | Stop manifest discovery |
| GET | `/api/{era}-age/manifest-v2/stats` | Get discovery stats |
| POST | `/api/{era}-age/expand-variants` | Start variant expansion |
| POST | `/api/{era}-age/expand-variants/stop` | Stop expansion |
| GET | `/api/{era}-age/expand-variants/stats` | Get expansion stats |
| POST | `/api/{era}-age/cover-bot/start` | Start cover bot |
| POST | `/api/{era}-age/cover-bot/stop` | Stop cover bot |
| GET | `/api/{era}-age/stats` | Get comic counts |

Where `{era}` = `golden`, `silver`, `bronze`, `copper`, `modern`

### Route Files

| File | Era | Location |
|------|-----|----------|
| `goldenAgeRoutes.ts` | Golden | `server/routes/` |
| `silverAgeRoutes.ts` | Silver | `server/routes/` |
| `bronzeAgeRoutes.ts` | Bronze | `server/routes/` |
| `copperAgeRoutes.ts` | Copper | `server/routes/` |
| `modernAgeRoutes.ts` | Modern | `server/routes/` |

### Common API Endpoints

| Endpoint | Purpose |
|----------|---------|
| `/api/news` | News ticker data |
| `/api/comics/rotation` | Hourly comic rotation |
| `/api/comics/detail/:id` | Comic detail page data |
| `/api/pricing/fmv` | FMV pricing lookups |
| `/api/ai/*` | AI widget endpoints |

---

## 6. Services & Workers

### Service → Route → Trigger Mapping

| Service File | What It Does | Route Trigger |
|--------------|--------------|---------------|
| `copperAgeManifestV2.ts` | AI discovers Copper series | POST `/api/copper-age/manifest-v2` |
| `copperAgeVariantExpansion.ts` | Expands series into comics | POST `/api/copper-age/expand-variants` |
| `modernAgeManifestV2.ts` | AI discovers Modern series | POST `/api/modern-age/manifest-v2` |
| `modernAgeVariantExpansion.ts` | Expands series into comics | POST `/api/modern-age/expand-variants` |
| `verifiedCoverBot.ts` | Finds & verifies covers | POST `/api/{era}-age/cover-bot/start` |
| `hourlyComicRotation.ts` | Rotates display comics | Automatic (cron) |
| `fmvIngestionService.ts` | Ingests FMV pricing | POST `/api/comics/fmv/ingest-single` |
| `openrouterService.ts` | AI completions client | Used by other services |

### Background Workers

**Manifest Workers:**
- Run until all publishers processed
- Make AI calls with rate limiting (500ms between)
- Insert to `manifest_series` table

**Variant Expansion Workers:**
- Process 100 series per batch
- Create standard + variant comics per probability
- Mark series as 'expanded' when done

**Cover Bot Workers:**
- Process 50 comics per batch
- Verify URL returns HTTP 200
- Only save verified covers

---

## 7. Frontend Architecture

### Widget System

All widgets follow the template: `client/src/components/widgets/ComicOfTheDayWidget.tsx`

Full documentation: `client/src/styles/WIDGET_TEMPLATE.md`

### Widget Styling Rules

**Three-Tier Rimlight System:**

| Tier | Width | Class | Purpose |
|------|-------|-------|---------|
| PRIMARY | 3px | `magenta-rimlight-hover` | Widget container |
| SECONDARY | 2px | `secondary-teal` | Inner containers |
| TERTIARY | 2px | `tertiary-orange` | Clickable items |
| CTA | 2px | `cta-orange-rim` | Call-to-action buttons |

**Background Color Hierarchy:**

| Layer | Color | Usage |
|-------|-------|-------|
| Card | #1A1F2E | Widget container |
| Secondary | #252B3C | Inner wrapper |
| Tertiary | #1E2433 | Narrative box |

**Category-Based Colors:**

| Category | Primary Rim | Secondary | Items |
|----------|-------------|-----------|-------|
| DASHBOARD | Hot Magenta | Hot Teal | Orange |
| NEWS | Emerald | Cyan | Lime |
| TRADING | Indigo | Amber | Sky Blue |
| PORTFOLIO | Rose | Slate | Gold |

### Key Frontend Files

| File | Purpose |
|------|---------|
| `client/src/App.tsx` | Main app with routing |
| `client/src/pages/Dashboard.tsx` | Main dashboard page |
| `client/src/components/widgets/` | All widget components |
| `client/src/lib/pricing/kernel.ts` | Pricing calculation |
| `client/src/styles/globals.css` | Global styles |

---

## 8. Pricing Kernel

### Location: `client/src/lib/pricing/`

### Asset Types

| Type | Function | Description |
|------|----------|-------------|
| STOCKS | `priceStock()` | Comic issues (key, common, variant) |
| BONDS | `priceBond()` | Publisher, franchise, creator bonds |
| ETFs | `priceETF()` | Era, publisher, genre bundles |
| DERIVATIVES | `priceDerivative()` | Options and futures |

### Stock Pricing Factors

```typescript
// 10 weight factors for comic pricing:
1. Character prominence (A-list: 5x → Sidekick: 1.4x)
2. Publisher liquidity (Major: 1.0 → Underground: 0.2)
3. Creator impact (Cover artist: 2.5x)
4. Storyline significance
5. Cover rarity (Variant ratios)
6. Franchise value (Movie/TV presence)
7. Market dynamics
8. Grade (CGC 10.0: 15x → 0.5: 0.02x)
9. Era multipliers (Golden: 8.5x → Modern: 1.0x)
10. Key issue tier (Mega-key: 2.25x → Cameo: 1.1x)
```

### Market Tier Classification

| Tier | Share Price | Volatility | Description |
|------|-------------|------------|-------------|
| PINK SHEETS | < $0.50 | 2x-6x | High speculation |
| MID-CAP | $0.50-$4.99 | 1.5x | Standard tier |
| BLUE CHIP | >= $5.00 | 0.7x | Stable grails |

---

## 9. AI Integrations

### OpenRouter Configuration

**Environment Variables:**
```
AI_INTEGRATIONS_OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
AI_INTEGRATIONS_OPENROUTER_API_KEY=[secret]
```

**Usage Pattern:**
```typescript
import OpenAI from 'openai';

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
});

const response = await openrouter.chat.completions.create({
  model: 'meta-llama/llama-3.3-70b-instruct',
  messages: [{ role: 'user', content: prompt }],
  temperature: 0.3,
  max_tokens: 4000,
});
```

### AI-Powered Features

| Feature | Model | Purpose |
|---------|-------|---------|
| Manifest Discovery | LLaMA 3.3 70B | Find series by publisher |
| Cultural Pulse | LLaMA 3.3 70B | Market trend analysis |
| Creator Synergy | LLaMA 3.3 70B | Creator collaboration insights |
| Key Issue Detection | LLaMA 3.3 70B | Identify significant comics |

---

## 10. Operational Runbooks

### Start All Era Expansion

```bash
# Start Copper Age
curl -X POST http://localhost:3001/api/copper-age/manifest-v2
curl -X POST http://localhost:3001/api/copper-age/expand-variants

# Start Modern Age
curl -X POST http://localhost:3001/api/modern-age/manifest-v2
curl -X POST http://localhost:3001/api/modern-age/expand-variants

# Start cover bots
curl -X POST http://localhost:3001/api/golden-age/cover-bot/start -d '{"batchSize":50}'
curl -X POST http://localhost:3001/api/silver-age/cover-bot/start -d '{"batchSize":50}'
curl -X POST http://localhost:3001/api/bronze-age/cover-bot/start -d '{"batchSize":50}'
```

### Check Status

```bash
# Quick status
psql $DATABASE_URL -c "
SELECT 'Golden' as era, COUNT(*) FROM golden_age_comics
UNION ALL SELECT 'Silver', COUNT(*) FROM silver_age_comics
UNION ALL SELECT 'Bronze', COUNT(*) FROM bronze_age_comics
UNION ALL SELECT 'Copper', COUNT(*) FROM copper_age_comics
UNION ALL SELECT 'Modern', COUNT(*) FROM modern_age_comics;
"

# Check manifest progress
psql $DATABASE_URL -c "
SELECT era, 
  COUNT(*) FILTER (WHERE status = 'pending') as pending,
  COUNT(*) FILTER (WHERE status = 'expanded') as expanded
FROM manifest_series 
GROUP BY era;
"
```

### Stop All Workers

```bash
curl -X POST http://localhost:3001/api/copper-age/manifest-v2/stop
curl -X POST http://localhost:3001/api/copper-age/expand-variants/stop
curl -X POST http://localhost:3001/api/modern-age/manifest-v2/stop
curl -X POST http://localhost:3001/api/modern-age/expand-variants/stop
```

### Restart Workflow

```bash
# The main workflow runs both frontend and backend
# Restart via Replit UI or:
npx concurrently "cd client && npx vite --host 0.0.0.0 --port 5000" "cd server && npx tsx index.ts"
```

---

## 11. Troubleshooting

### Manifest Returns 0 Series

**Symptom:** AI manifest completes but adds 0 series

**Cause:** Missing or incorrect OpenRouter API key

**Fix:**
1. Check env var exists: `echo $AI_INTEGRATIONS_OPENROUTER_API_KEY`
2. Ensure using OpenAI client pattern (not raw fetch)
3. Check logs for "No OpenRouter API key" message

### Expansion Stuck

**Symptom:** Comic counts not increasing

**Cause:** All manifest series already expanded

**Fix:**
1. Check: `SELECT COUNT(*) FROM manifest_series WHERE status='pending' AND era='Copper Age'`
2. If 0, run more manifest discovery: `POST /api/copper-age/manifest-v2`

### Cover Bot Not Finding Covers

**Symptom:** cover_url stays NULL

**Cause:** External APIs down or rate limited

**Fix:**
1. Check Internet Archive status
2. Wait and retry later
3. Try different era or publisher

### Database Connection Error

**Symptom:** `ECONNREFUSED` or connection errors

**Fix:**
1. Check `DATABASE_URL` is set
2. Verify Neon database is running
3. Check network/firewall

---

## 12. Appendix: Key Files

### Server Services

| File | Description |
|------|-------------|
| `server/index.ts` | Main Express server, all route registration |
| `server/services/copperAgeManifestV2.ts` | Copper Age AI discovery |
| `server/services/copperAgeVariantExpansion.ts` | Copper variant generator |
| `server/services/modernAgeManifestV2.ts` | Modern Age AI discovery |
| `server/services/modernAgeVariantExpansion.ts` | Modern variant generator |
| `server/services/verifiedCoverBot.ts` | Cover verification bot |
| `server/services/openrouterService.ts` | OpenRouter AI client |
| `server/services/hourlyComicRotation.ts` | Display rotation service |
| `server/services/fmvIngestionService.ts` | FMV data ingestion |

### Server Routes

| File | Endpoints |
|------|-----------|
| `server/routes/goldenAgeRoutes.ts` | `/api/golden-age/*` |
| `server/routes/silverAgeRoutes.ts` | `/api/silver-age/*` |
| `server/routes/bronzeAgeRoutes.ts` | `/api/bronze-age/*` |
| `server/routes/copperAgeRoutes.ts` | `/api/copper-age/*` |
| `server/routes/modernAgeRoutes.ts` | `/api/modern-age/*` |
| `server/routes/newsRoutes.ts` | `/api/news/*` |
| `server/routes/aiRoutes.ts` | `/api/ai/*` |

### Client Components

| File | Description |
|------|-------------|
| `client/src/App.tsx` | Main app with Wouter routing |
| `client/src/pages/Dashboard.tsx` | Main dashboard |
| `client/src/components/widgets/` | All dashboard widgets |
| `client/src/lib/pricing/kernel.ts` | Pricing calculations |
| `client/src/styles/WIDGET_TEMPLATE.md` | Widget styling guide |

### Configuration

| File | Description |
|------|-------------|
| `replit.md` | Project memory, architecture notes |
| `package.json` | Dependencies |
| `vite.config.ts` | Vite build configuration |
| `tailwind.config.ts` | Tailwind CSS configuration |
| `drizzle.config.ts` | Drizzle ORM configuration |

---

## Quick Reference Card

### Essential Commands

```bash
# Check total comics
psql $DATABASE_URL -c "SELECT COUNT(*) FROM golden_age_comics"

# Start expansion
curl -X POST http://localhost:3001/api/copper-age/manifest-v2

# Check manifest status
curl http://localhost:3001/api/copper-age/manifest-v2/stats

# Start cover bot
curl -X POST http://localhost:3001/api/golden-age/cover-bot/start
```

### Environment Variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Neon PostgreSQL connection |
| `SUPABASE_URL` | Supabase (read-only) |
| `SUPABASE_ANON_KEY` | Supabase auth |
| `AI_INTEGRATIONS_OPENROUTER_API_KEY` | OpenRouter AI |
| `AI_INTEGRATIONS_OPENROUTER_BASE_URL` | OpenRouter endpoint |

### Port Configuration

| Port | Service |
|------|---------|
| 5000 | Frontend (Vite) - exposed |
| 3001 | Backend (Express) - internal |

---

**Document generated by Panel Profits Development Team**
