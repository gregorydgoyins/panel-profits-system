# Panel Profits Design System
## Three-Tier Rimlight Color Architecture

This document defines the category-based color system used across all dashboard widgets. Each navigation category has a unique, non-repeating color palette applied consistently across three visual tiers.

---

## Color Tiers Explained

| Tier | Purpose | Border Width | Opacity |
|------|---------|--------------|---------|
| **Foundation (Primary)** | Outer widget border | 2px solid | 100% |
| **Secondary** | Inner container border | 2px | 40% default, 100% on hover |
| **Tertiary** | Individual item borders | 2px | 40% default, 100% on hover |

---

## Navigation Category Color Palettes

### DASHBOARD
| Tier | Color Name | RGB Value | Hex |
|------|------------|-----------|-----|
| Foundation | Hot Magenta | `rgb(236, 72, 153)` | #EC4899 |
| Secondary | Hot Teal | `rgb(20, 184, 166)` | #14B8A6 |
| Tertiary | Orange | `rgb(249, 115, 22)` | #F97316 |

**Note:** Orange is EXCLUSIVELY reserved for Dashboard narrative boxes.

---

### NEWS
| Tier | Color Name | RGB Value | Hex |
|------|------------|-----------|-----|
| Foundation | Emerald | `rgb(34, 197, 94)` | #22C55E |
| Secondary | Cyan | `rgb(6, 182, 212)` | #06B6D4 |
| Tertiary | Lime | `rgb(132, 204, 22)` | #84CC16 |

**Widgets:** New Releases, News Ticker, Catalyst Ticker

---

### RESEARCH
| Tier | Color Name | RGB Value | Hex |
|------|------------|-----------|-----|
| Foundation | Fuchsia | `rgb(217, 70, 239)` | #D946EF |
| Secondary | Aqua | `rgb(45, 212, 191)` | #2DD4BF |
| Tertiary | Violet | `rgb(167, 139, 250)` | #A78BFA |

**Widgets:** First Appearances, Creator Spotlight, Character Gallery

---

### TRADING
| Tier | Color Name | RGB Value | Hex |
|------|------------|-----------|-----|
| Foundation | Indigo | `rgb(99, 102, 241)` | #6366F1 |
| Secondary | Amber | `rgb(245, 158, 11)` | #F59E0B |
| Tertiary | Sky Blue | `rgb(56, 189, 248)` | #38BDF8 |

**Widgets:** Hot Covers, Grail Vault, Order Book, Dark Pool

---

### PORTFOLIO
| Tier | Color Name | RGB Value | Hex |
|------|------------|-----------|-----|
| Foundation | Rose | `rgb(244, 63, 94)` | #F43F5E |
| Secondary | Slate | `rgb(100, 116, 139)` | #64748B |
| Tertiary | Gold | `rgb(234, 179, 8)` | #EAB308 |

**Widgets:** Watchlist, Cash Flow Statement, Portfolio Risk Metrics

---

### MARKETS
| Tier | Color Name | RGB Value | Hex |
|------|------------|-----------|-----|
| Foundation | Blue | `rgb(59, 130, 246)` | #3B82F6 |
| Secondary | Mint | `rgb(16, 185, 129)` | #10B981 |
| Tertiary | Coral | `rgb(251, 113, 133)` | #FB7185 |

**Widgets:** Character Momentum, Market Movers, Fear & Greed

---

### ANALYTICS
| Tier | Color Name | RGB Value | Hex |
|------|------------|-----------|-----|
| Foundation | White | `rgb(255, 255, 255)` | #FFFFFF |
| Secondary | Pink | `rgb(236, 72, 153)` | #EC4899 |
| Tertiary | Lavender | `rgb(196, 181, 253)` | #C4B5FD |

**Widgets:** Narrative Intel, Cross-Asset Correlation, Risk Gauge

---

### LEARN
| Tier | Color Name | RGB Value | Hex |
|------|------------|-----------|-----|
| Foundation | Teal | `rgb(20, 184, 166)` | #14B8A6 |
| Secondary | Yellow | `rgb(250, 204, 21)` | #FACC15 |
| Tertiary | Peach | `rgb(251, 146, 60)` | #FB923C |

**Widgets:** Tutorial widgets, Educational content

---

## Implementation Pattern

Each widget must use CSS classes from `rimlight.css` for the three-tier system.

**CRITICAL:** The Card component has had its default border removed. Always use the category-specific CSS classes for borders - NEVER use inline styles for borders as they don't work reliably.

### Foundation (Outer Border) - Use CSS Classes

```tsx
// CORRECT - Use category rimlight class
<Card 
  className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col rounded-lg trading-rimlight-hover"
  data-testid="widget-name"
  data-category="trading"
>

// Available foundation classes:
// - dashboard-rimlight-hover (or magenta-rimlight-hover)
// - news-rimlight-hover
// - research-rimlight-hover  
// - trading-rimlight-hover
// - portfolio-rimlight-hover
// - markets-rimlight-hover
// - analytics-rimlight-hover (White border)
// - learn-rimlight-hover

// Secondary (Inner Container)
<div 
  style={{
    border: '2px solid rgba(COLOR_VALUE, 0.4)',
    transition: 'box-shadow 0.15s, border-color 0.15s'
  }}
  onMouseEnter={(e) => {
    e.currentTarget.style.borderColor = 'rgb(COLOR_VALUE)';
    e.currentTarget.style.boxShadow = '0 0 0 2px rgb(COLOR_VALUE)';
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.borderColor = 'rgba(COLOR_VALUE, 0.4)';
    e.currentTarget.style.boxShadow = 'none';
  }}
>

// Tertiary (Individual Items)
<div 
  style={{
    border: '2px solid rgba(COLOR_VALUE, 0.4)',
    transition: 'box-shadow 0.15s, border-color 0.15s'
  }}
  onMouseEnter={(e) => {
    e.currentTarget.style.borderColor = 'rgb(COLOR_VALUE)';
    e.currentTarget.style.boxShadow = '0 0 0 2px rgb(COLOR_VALUE)';
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.borderColor = 'rgba(COLOR_VALUE, 0.4)';
    e.currentTarget.style.boxShadow = 'none';
  }}
>
```

---

## Data Attributes

Each widget must include the `data-category` attribute for identification:

```tsx
<Card data-category="trading">
<Card data-category="news">
<Card data-category="research">
<Card data-category="analytics">
<Card data-category="markets">
<Card data-category="portfolio">
<Card data-category="learn">
<Card data-category="dashboard">
```

---

## Widget Category Assignments

| Widget | Category |
|--------|----------|
| Hot Covers | Trading |
| Grail Vault | Trading |
| Order Book | Trading |
| Dark Pool | Trading |
| Character Momentum | Markets |
| Market Movers | Markets |
| Fear & Greed | Markets |
| First Appearances | Research |
| Creator Spotlight | Research |
| Character Gallery | Research |
| Narrative Intel | Analytics |
| Cross-Asset Correlation | Analytics |
| Risk Gauge | Analytics |
| New Releases | News |
| News Ticker | News |
| Catalyst Ticker | News |
| Watchlist | Portfolio |
| Cash Flow Statement | Portfolio |

---

## Color Exclusivity Rules

1. **No color may appear in more than one category's palette**
2. **Orange is exclusively reserved for Dashboard narrative boxes**
3. **Foundation colors must always be solid (100% opacity)**
4. **Secondary and tertiary colors use 40% opacity by default, 100% on hover**

---

## File Locations

- Widget components: `client/src/components/dashboard/{category}/`
- Pricing utilities: `client/src/lib/pricing.ts`
- Design system: `docs/DESIGN_SYSTEM.md`

---

## Maintenance

When creating new widgets:
1. Identify the appropriate navigation category
2. Apply the three-tier color palette from this document
3. Include `data-category` attribute
4. Use solid 2px borders for foundation tier
5. Use 40% opacity borders for secondary/tertiary tiers with hover states

Last Updated: December 2024
