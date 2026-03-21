#!/usr/bin/env bash
set -e

echo "🧱 PANEL PROFITS — COMPONENT SHELL PASS"

BASE="client/src"
COMP="$BASE/components/dashboard"

mkdir -p "$COMP"

# ---------- MarketOverview ----------
truncate -s 0 "$COMP/MarketOverview.tsx"
printf '%s\n' \
"export default function MarketOverview() {" \
"  return <div className=\"widget\">Market Overview</div>;" \
"}" > "$COMP/MarketOverview.tsx"

# ---------- NarrativeFeed ----------
truncate -s 0 "$COMP/NarrativeFeed.tsx"
printf '%s\n' \
"export default function NarrativeFeed() {" \
"  return <div className=\"widget\">Narrative Feed</div>;" \
"}" > "$COMP/NarrativeFeed.tsx"

# ---------- PortfolioSnapshot ----------
truncate -s 0 "$COMP/PortfolioSnapshot.tsx"
printf '%s\n' \
"export default function PortfolioSnapshot() {" \
"  return <div className=\"widget\">Portfolio Snapshot</div>;" \
"}" > "$COMP/PortfolioSnapshot.tsx"

# ---------- Analytics ----------
truncate -s 0 "$COMP/AnalyticsPanel.tsx"
printf '%s\n' \
"export default function AnalyticsPanel() {" \
"  return <div className=\"widget\">Analytics</div>;" \
"}" > "$COMP/AnalyticsPanel.tsx"

# ---------- Rewire Dashboard ----------
DASH="$BASE/pages/DashboardPage.tsx"
truncate -s 0 "$DASH"

printf '%s\n' \
"import MarketOverview from \"../components/dashboard/MarketOverview\";" \
"import NarrativeFeed from \"../components/dashboard/NarrativeFeed\";" \
"import PortfolioSnapshot from \"../components/dashboard/PortfolioSnapshot\";" \
"import AnalyticsPanel from \"../components/dashboard/AnalyticsPanel\";" \
"" \
"export default function DashboardPage() {" \
"  return (" \
"    <div className=\"dashboard-root\">" \
"      <header className=\"dashboard-header\">" \
"        <h1>Panel Profits</h1>" \
"      </header>" \
"" \
"      <section className=\"dashboard-tickers\">" \
"        <div className=\"ticker\">Market Ticker</div>" \
"        <div className=\"ticker\">News Ticker</div>" \
"      </section>" \
"" \
"      <main className=\"dashboard-grid\">" \
"        <MarketOverview />" \
"        <NarrativeFeed />" \
"        <PortfolioSnapshot />" \
"        <AnalyticsPanel />" \
"      </main>" \
"    </div>" \
"  );" \
"}" > "$DASH"

echo "✅ Component shells installed"
echo "🧊 Dashboard now structurally frozen"
