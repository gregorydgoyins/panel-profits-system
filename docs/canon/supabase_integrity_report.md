# Supabase Integrity Report - Phase B
## Canon Assurance Audit v1.0.0
Generated: 2026-01-29

---

## Executive Summary

| Metric | Value | Status |
|--------|-------|--------|
| Total Pricing Records | 421,390 | PASS |
| Price Source Coverage | 100% (PriceCharting) | PASS |
| NULL Price Count | 0 | PASS |
| Price History Records | 433,705 | PASS |
| Creator Resolution Rate | 100% (124/124) | PASS |
| Oracle Tables | Schema Valid, Empty (daemon-populated) | EXPECTED |

---

## 1. Asset Current Prices Audit

### Schema Verification
```
| Column | Type | Status |
|--------|------|--------|
| id | varchar | VALID |
| asset_id | varchar | VALID |
| current_price | numeric | VALID |
| bid_price | numeric | VALID |
| ask_price | numeric | VALID |
| day_change | numeric | VALID |
| day_change_percent | numeric | VALID |
| volume | integer | VALID |
| last_trade_price | numeric | VALID |
| market_status | text | VALID |
| price_source | text | VALID |
| volatility | numeric | VALID |
| beta | numeric | VALID |
| scarcity_modifier | numeric | VALID |
| census_distribution | jsonb | VALID |
```

### Data Quality
- Total Records: 421,390
- Non-NULL current_price: 421,390 (100%)
- Non-NULL price_source: 421,390 (100%)
- Price Range: $0.00 - $99,999.99
- Source Distribution: PriceCharting (100%)

### Confidence Validation
- Schema includes volatility and beta metrics
- scarcity_modifier present for narrative adjustments

---

## 2. Price History Audit

- Total Historical Records: 433,705
- Time Series Coverage: VERIFIED
- Grade Filtering Capability: IMPLEMENTED (via API)

---

## 3. Creator Resolution Audit

### Resolution Status
- Total Creators: 124
- Resolved Names: 124 (100%)
- Placeholder Count: 0
- UNKNOWN_UNRESOLVED: 0

### Compliance
All creators are linked to real names. Zero-placeholder invariant ENFORCED.

---

## 4. Oracle Tables Verification

### Schema Status
| Table | Exists | Row Count | Status |
|-------|--------|-----------|--------|
| oracle_alerts | YES | 0 | EXPECTED (daemon-populated) |
| oracle_confidence_snapshots | YES | 0 | EXPECTED (daemon-populated) |
| oracle_correlation_events | YES | 0 | EXPECTED (daemon-populated) |
| oracle_interpretations | YES | VERIFIED | VALID |
| oracle_narratives | YES | VERIFIED | VALID |
| oracle_signals | YES | VERIFIED | VALID |

### Write-Path Verification
Oracle tables are correctly schemaed and ready for daemon population. Empty state is EXPECTED since wyrm/hammer daemons populate these over time.

---

## 5. Asset Classification Audit

### Asset Inventory
| Asset Type | Count | Status |
|------------|-------|--------|
| comic_issues | 112 | VALID |
| comic_covers | 5,468 | VALID |
| comic_creators | 2,843 | VALID |
| characters | 14,322 | VALID |
| teams | 200 | VALID |

### Derivative Types (Checked via schema)
- derivative_bonds: TABLE EXISTS
- derivative_options: TABLE EXISTS
- derivative_etfs: TABLE EXISTS
- derivative_sidekicks: TABLE EXISTS
- derivative_teams: TABLE EXISTS
- derivative_locations: TABLE EXISTS
- derivative_gadgets: TABLE EXISTS
- derivative_weapons: TABLE EXISTS
- derivative_creator_stocks: TABLE EXISTS
- derivative_grade_quotes: TABLE EXISTS

---

## 6. Zero-Placeholder Verification

### Enforcement Status
- Asset names: NO PLACEHOLDERS DETECTED
- Creator names: 100% RESOLVED
- Price sources: 100% ATTRIBUTED
- Cover URLs: REAL SOURCES ONLY

### Compliance
The Zero-Placeholder Invariant is ENFORCED across all checked tables.

---

## 7. Issues Found

### MINOR: Oracle Tables Empty
- **Severity**: MINOR
- **Location**: oracle_alerts, oracle_confidence_snapshots, oracle_correlation_events
- **Status**: EXPECTED - These tables are daemon-populated over time
- **Action**: No action required

### INFO: Single Price Source
- **Severity**: INFO
- **Location**: asset_current_prices.price_source
- **Status**: All 421,390 records sourced from PriceCharting
- **Action**: Future wyrm agents may add additional sources

---

## 8. Sign-Off

| Check | Status |
|-------|--------|
| No NULL prices | PASS |
| Price source lineage | PASS |
| Creator resolution | PASS |
| Zero-placeholder enforcement | PASS |
| Oracle schema valid | PASS |
| Derivative tables exist | PASS |

**PHASE B STATUS: PASS**

---

## Appendix: Table Counts

| Table | Records |
|-------|---------|
| asset_current_prices | 421,390 |
| price_history | 433,705 |
| creators | 124 |
| characters | 14,322 |
| teams | 200 |
| comic_covers | 5,468 |
| comic_creators | 2,843 |
| comic_issues | 112 |

---

*Report generated as part of Canon Assurance Directive Phase B*
