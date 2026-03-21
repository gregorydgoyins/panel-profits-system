# FUND Asset Class (Managed Portfolios)

## Definition

Fund assets represent managed portfolios of comic assets—index funds, hedge funds, venture funds, and collector funds. Value derives from holdings performance, manager reputation, and strategy execution.

## Subtypes & Shares Outstanding

| Subtype | Shares | Description |
|---------|--------|-------------|
| Index Fund | 1,000 | Passive, tracks index |
| Hedge Fund | 100 | Active, sophisticated strategies |
| Venture Fund | 50 | Early-stage speculation |
| Collector Fund | 500 | Curated premium holdings |

## Base Formula

```
fundNAV = Σ(holdingValue × allocation)
sharePrice = fundNAV / sharesOutstanding
```

## Net Asset Value Calculation

```
NAV = Σ(currentValue_i × allocation_i) for all holdings i

dailyChange = (NAV_today - NAV_yesterday) / NAV_yesterday × 100
```

## Expense Ratio Structure

| Fund Type | Management Fee | Performance Fee | Total Expense |
|-----------|----------------|-----------------|---------------|
| Index | 0.10% | None | 0.15% |
| Hedge | 2.00% | 20% of profits | Variable |
| Venture | 2.50% | 25% of profits | Variable |
| Collector | 1.00% | 10% of profits | Variable |

## Performance Metrics

| Metric | Formula | Description |
|--------|---------|-------------|
| YTD Return | (NAV_now - NAV_Jan1) / NAV_Jan1 | Year-to-date |
| 1Y Return | (NAV_now - NAV_1YAgo) / NAV_1YAgo | Annual return |
| Sharpe Ratio | (Return - RiskFree) / StdDev | Risk-adjusted return |
| Max Drawdown | Largest peak-to-trough decline | Worst loss |

## Manager Reputation Score

| Score | Classification | Fee Premium |
|-------|----------------|-------------|
| 90-100 | Elite | +0.5% |
| 75-89 | Established | +0.25% |
| 60-74 | Proven | 0% |
| 40-59 | Developing | -0.25% |
| <40 | New | -0.5% |

## Minimum Investment

| Fund Type | Minimum |
|-----------|---------|
| Index | $100 |
| Collector | $1,000 |
| Hedge | $10,000 |
| Venture | $25,000 |

## Lockup Period

| Fund Type | Lockup | Early Redemption Fee |
|-----------|--------|---------------------|
| Index | None | None |
| Collector | 30 days | 1% |
| Hedge | 90 days | 3% |
| Venture | 365 days | 10% |

## Dividend Distribution

```
quarterlyDistribution = (NAV_appreciation × distributionRate) + passthrough_dividends

where:
  distributionRate = 0.02 for Index, 0.05 for Collector, 0 for Hedge/Venture
```

## Sample Fund: Bronze Age Grail Fund

### Holdings

| Asset | Type | Allocation | Current Value |
|-------|------|------------|---------------|
| Giant-Size X-Men #1 | Stock | 20% | $8,500 |
| Incredible Hulk #181 | Stock | 18% | $12,000 |
| ASM #129 | Stock | 15% | $2,800 |
| Wolverine (Character) | Character | 12% | $45,000 |
| X-Men (Team) | Team | 10% | $80,190 |
| Mjolnir | Gadget | 8% | $222,300 |
| Bronze Age Key ETF | ETF | 10% | $5,000 |
| Cash | Cash | 7% | $10,000 |

```
NAV = (0.20 × 8500) + (0.18 × 12000) + (0.15 × 2800) + (0.12 × 45000) 
    + (0.10 × 80190) + (0.08 × 222300) + (0.10 × 5000) + (0.07 × 10000)
NAV = 1700 + 2160 + 420 + 5400 + 8019 + 17784 + 500 + 700
NAV = $36,683

Shares Outstanding = 500
Share Price = $73.37
```

## Strategy Types

| Strategy | Description | Risk Level |
|----------|-------------|------------|
| Value | Undervalued assets, long-term | Low |
| Growth | High-momentum assets | Medium |
| Momentum | Trend-following | High |
| Arbitrage | Cross-market inefficiencies | Low |
| Speculation | Event-driven bets | Very High |

## TypeScript Implementation

```typescript
import { priceFund } from '@/lib/pricing/adapters/fundAdapter';

const result = priceFund({
  type: 'fund',
  subtype: 'collector_fund',
  fundId: 'bronze-grail-fund',
  name: 'Bronze Age Grail Fund',
  manager: 'Panel Profits Capital',
  aum: 36683,
  holdings: [
    { assetId: 'gsxm-1', assetType: 'stock', allocation: 0.20, currentValue: 8500 },
    { assetId: 'ih-181', assetType: 'stock', allocation: 0.18, currentValue: 12000 },
    { assetId: 'asm-129', assetType: 'stock', allocation: 0.15, currentValue: 2800 },
    { assetId: 'wolverine', assetType: 'character', allocation: 0.12, currentValue: 45000 },
    { assetId: 'x-men', assetType: 'team', allocation: 0.10, currentValue: 80190 },
    { assetId: 'mjolnir', assetType: 'gadget', allocation: 0.08, currentValue: 222300 },
    { assetId: 'bake-etf', assetType: 'etf', allocation: 0.10, currentValue: 5000 },
  ],
  performanceYTD: 0.15,
  performance1Y: 0.28,
  expenseRatio: 0.01,
  minInvestment: 1000,
  lockupPeriod: 30,
  strategy: 'Blue-chip comic assets with focus on Bronze Age grails',
});

console.log(result.nav);              // $36,683
console.log(result.sharePrice);       // $73.37
console.log(result.expenseRatio);     // 1%
```
