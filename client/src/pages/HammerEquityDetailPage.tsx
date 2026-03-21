import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { useParams, Link } from 'wouter';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';
import 'highcharts/modules/stock';
import {
  ArrowLeft, TrendingUp, TrendingDown,
  Crown, Gem, Shield, Zap, Flame, Clock, BookOpen, BarChart2,
  Newspaper, Users, Activity, Eye, Trophy, GitCompare, ChevronDown, ChevronUp,
  Map as MapIcon,
} from 'lucide-react';
import { getEraColors, getScarcityColors, type ScarcityTier } from '@/lib/design-system/colors';
import { proxyCoverUrl, proxyHeroCoverUrl } from '@/lib/coverProxy';

Highcharts.setOptions({ accessibility: { enabled: false } });

const SCARCITY_ICONS: Record<string, any> = {
  mythic: Crown, legendary: Gem, epic: Shield, rare: Zap, uncommon: Flame, common: Clock,
};

const ERA_LABELS: Record<string, string> = {
  platinum: 'Platinum Age', golden: 'Golden Age', atomic: 'Atomic Age',
  silver: 'Silver Age', bronze: 'Bronze Age', copper: 'Copper Age',
  modern: 'Modern Age', postmodern: 'Postmodern Age', independent: 'Independent',
};

const GRADE_ORDER = ['10.0','9.8','9.6','9.4','9.2','9.0','8.5','8.0','7.5','7.0','6.5','6.0','5.5','5.0','4.5','4.0','3.5','3.0','2.5','2.0','1.8','1.5','1.0','0.5','RAW'];
// PriceCharting CHART grade ladder — the 6 tiers tracked in price history time series.
// Source: source='pricecharting-history' rows in pf_price_history.
// Distinct from the PC Full Price Guide (14-grade static price table) which lives in comic_market_instrument_grade_prices.
const PC_GRADE_LADDER = ['9.8','9.2','8.0','6.0','4.0','RAW'] as const;

function fmt(cents: number): string {
  if (!cents) return '—';
  return '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDollars(v: number): string {
  if (v == null || isNaN(v)) return '—';
  return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ── OHLCV construction from daily close observations ─────────────────
function toOhlcv(points: [number, number][]): [number, number, number, number, number][] {
  return points.map((p, i) => {
    const close = p[1];
    const open = i === 0 ? close : points[i - 1][1];
    const range = Math.abs(close - open);
    // Add intraday wicks: at least 0.8% of price, proportional to day move
    const wick = Math.max(range * 0.45, close * 0.008);
    const high = Math.max(open, close) + wick;
    const low = Math.max(0.01, Math.min(open, close) - wick);
    return [p[0], +open.toFixed(2), +high.toFixed(2), +low.toFixed(2), +close.toFixed(2)];
  });
}
// ─────────────────────────────────────────────────────────────────────

// ── Technical indicator helpers ───────────────────────────────────────
function computeEma(prices: number[], period: number): (number | null)[] {
  if (prices.length < period) return prices.map(() => null);
  const k = 2 / (period + 1);
  const out: (number | null)[] = prices.map(() => null);
  let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = ema;
  for (let i = period; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}

function computeMacd(prices: number[]): { macd: (number | null)[]; signal: (number | null)[]; hist: (number | null)[] } {
  const ema12 = computeEma(prices, 12);
  const ema26 = computeEma(prices, 26);
  const macd = prices.map((_, i) => ema12[i] != null && ema26[i] != null ? ema12[i]! - ema26[i]! : null);
  const macdNonNull = macd.map(v => v ?? 0);
  const rawSignal = computeEma(macdNonNull, 9);
  const signal = rawSignal.map((v, i) => macd[i] != null ? v : null);
  const hist = macd.map((v, i) => v != null && signal[i] != null ? v - signal[i]! : null);
  return { macd, signal, hist };
}

function computeRsi14(prices: number[]): (number | null)[] {
  if (prices.length < 15) return prices.map(() => null);
  const out: (number | null)[] = prices.map(() => null);
  const changes = prices.slice(1).map((v, i) => v - prices[i]);
  let avgGain = changes.slice(0, 14).filter(c => c > 0).reduce((a, b) => a + b, 0) / 14;
  let avgLoss = changes.slice(0, 14).filter(c => c < 0).reduce((a, b) => a - b, 0) / 14;
  out[14] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = 14; i < changes.length; i++) {
    const gain = changes[i] > 0 ? changes[i] : 0;
    const loss = changes[i] < 0 ? -changes[i] : 0;
    avgGain = (avgGain * 13 + gain) / 14;
    avgLoss = (avgLoss * 13 + loss) / 14;
    out[i + 1] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}
// ─────────────────────────────────────────────────────────────────────

interface GradePrice { grade: string; priceCents: number; salesVolume: number | null; observedAt: string | null; }
interface HistoryEntry { grade: string; priceCents: number; observedAt: string; }
interface RelatedIssue {
  id: string;
  productName: string;
  variantDescription: string | null;
  issueNumber: string;
  year: number;
  publicationEra: string | null;
  fmv98Cents: number | null;
  fmv96Cents: number | null;
  fmv94Cents: number | null;
  fmvRawCents: number | null;
  sovPriceCents: number | null;
  sovGrade: string | null;
  censusTotal: number | null;
  census98: number | null;
  coverImageUrl: string | null;
}
interface OtherPrinting { id: string; productName: string; variantDescription: string | null; variantKey: string; artifactType: string | null; fmv98Cents: number | null; coverImageUrl: string | null; }
interface SaleRecord { grade: string; priceCents: number; soldAt: string; venue: string; sourceUrl: string | null; certNumber: string | null; confidenceScore: number; fmvAtGradeCents: number | null; saleDeltaPct: number | null; }

interface LifetimeStats {
  pricePoints: number;
  allTimeHighCents: number;
  allTimeLowCents: number;
  maxDrawdownPct: number;
  lifetimeCv: number;
  firstObservation: string;
  lastObservation: string;
  dataSpanDays: number;
  avgRecoveryPoints: number | null;
}

interface TitanEvent {
  tier: number;
  tick: number;
  drawdown: number;
  stress: number | null;
  type: string;
  overlayDuration: number;
  triggeredAt: string;
}

interface TitanHistory {
  totalEvents: number;
  highestTier: number;
  mostRecentTick: number | null;
  mostRecentTier: number | null;
  mostRecentDrawdown: number | null;
  events: TitanEvent[];
}

interface ScarTissue {
  volAdjustment: number;
  elasticityAdj: number;
  spreadAdj: number;
  hasScar: boolean;
}

interface TimelinePoint { date: string; priceCents: number; }

interface TemporalMemory {
  lifetimeStats: LifetimeStats | null;
  titanHistory: TitanHistory;
  scarTissue: ScarTissue;
  timelineStrip: TimelinePoint[];
}

interface CulturalVideo {
  videoId: string; title: string; channel: string;
  score: number; rawScore?: number; weightedScore?: number;
  matchReason: string; duration: string | null;
}
interface ArchiveVideoSlot {
  videoId: string; title: string; channel: string;
  thumbnailUrl: string; youtubeUrl: string;
  role: string; aiCaption: string;
}
interface CulturalIntelligence {
  success: boolean;
  canonicalSignificance: {
    flags: string[]; era: string; eraColor: string; year: number;
    issueNumber: string; workName: string; publisher: string;
    isFirstIssue: boolean; premiumRatio: number;
    keyIssueScore: number; significanceLabel: string;
  };
  relatedAnalysis: {
    semanticQuery: string; videos: CulturalVideo[];
    count: number; pineconeOk: boolean;
    culturalDensity?: {
      cdiPercentile: string;
      sourceCount: number;
      matchCount: number;
    };
  };
  archiveSlots?: {
    left: ArchiveVideoSlot | null;
    center: ArchiveVideoSlot | null;
    right: ArchiveVideoSlot | null;
  };
  narrative?: {
    issueNarrative: string;
    storyArc: string;
    seriesHistory: string;
    historicalContext: string;
    collectorIntel?: string;
    marketSignal?: string;
  } | null;
}

interface AIIntelligenceBlocks {
  priceStory?: string;
  censusNarrative?: string;
  survivorBias?: string;
  creatorSignature?: string;
  intelligenceSynthesis?: string;
  anchorGradeRationale?: string;
}

interface ArcStress {
  hasTradingHistory: boolean;
  maxDrawdownPct: number;
  peakVolatility: number;
  t3PlusEvents: number;
  titanInterventions: number;
  lifespanDays: number;
  marketTimelinePct: number;
  recoveryDays: number | null;
  recoveryVsMedianPct: number | null;
  isFullyRecovered: boolean;
}
interface ArcRanking {
  structuralRank: number;
  totalArcs: number;
  canonTier: 'S' | 'A' | 'B' | 'C';
  resilienceQuartile: string;
  asi: number;
  structuralPosition?: string;
}
interface ArcRevisionEntry {
  tick_number: number;
  prev_tier: string | null;
  new_tier: string;
  prev_asi: string | null;
  new_asi: string;
  delta_asi: string | null;
  prev_rank: number | null;
  new_rank: number;
  observed_at: string;
}
interface ArcRecord {
  arcId: string; name: string; publisher: string; era: string;
  arcType: string; significanceWeight: number; issueCount: number;
  startIssueKey: string; endIssueKey: string; notes: string;
  partNumber: number; isFirst: boolean; isFinal: boolean; narrativeWeight: number;
  arcStress?: ArcStress | null;
  arcRanking?: ArcRanking | null;
  revisionLog?: ArcRevisionEntry[];
}
interface ArcData {
  variantId: string;
  primaryArc: ArcRecord | null;
  secondaryArcs: ArcRecord[];
  totalArcs: number;
}

interface DetailResponse {
  variant: {
    id: string; workId: string | null; issueId: string | null;
    productName: string; variantDescription: string | null; variantKey: string;
    assetClass: string | null; marketLane: string | null;
    pricechartingId: string; pricechartingSlug: string;
    issueNumber: string; year: number; productYear: number | null; yearDivergence: boolean; yearGap: number;
    workName: string; publisher: string;
    era: string; scarcityTier: string; coverImageUrl: string | null;
    coverSource: string | null; coverResolvedAt: string | null;
    totalGradesPriced: number; issueStatus: string;
  };
  wikiSummary: string | null;
  series: { totalIssues: number; totalPriced: number; lastCrawled: string | null; category: string; };
  keyPrices: { fmv98Cents: number; fmv10Cents: number; fmvRawCents: number; sovPriceCents: number; sovGrade: string | null; premiumPct: number | null; gradeCount: number; observedAt: string | null; anchor9_8: number; };
  gradeLattice: GradePrice[];
  priceHistory: HistoryEntry[];
  otherPrintings: OtherPrinting[];
  seriesIssues: RelatedIssue[];
  recentSales: SaleRecord[];
  saleIntelligence: { totalSales: number; lastSaleDate: string | null; daysSinceLastSale: number | null; confidenceWeightedMeanPrice: number | null; } | null;
  instrumentIntelligence: InstrumentIntelligence;
  instrumentStates: {
    sovereign: { grade: string; priceCents: number } | null;
    anchor:    { grade: string; priceCents: number; salesVolume: number } | null;
    atomic:    { grade: string; priceCents: number } | null;
    anchorToAtomicMultiple: number | null;
    sovereignToAtomicMultiple: number | null;
  } | null;
  censusSummary: {
    totalGraded: number;
    highGradeCount: number;
    floatConcentration: number | null;
    snapshotDate: string;
    histogram: { grade: string; count: number }[];
    scope: 'variant' | 'issue';
    isBaseVariant: boolean;
  } | null;
  temporalMemory: TemporalMemory;
}

interface BollingerPoint { date: string; price: number; sma20: number; upperBand: number; lowerBand: number; }
interface RsiPoint { date: string; rsi: number; price: number; }
interface PriceStatPeriod { period: string; days: number; open: number; high: number; low: number; close: number; avg: number; change: number; changePercent: number; volume: number; volatility: number; }
interface Creator { id?: string; name: string; role: string; bio: string | null; imageUrl?: string | null; notableWorks: string[]; activeYears: string | null; wikiUrl: string | null; }
interface NewsItem { id: string; title: string; summary: string | null; url: string; source: string; publishedAt: string; aiScore?: number | null; }
interface ComputedExecution {
  slippageBps: [number, number];
  fillProbability: number;
  fillDays: number | null;
  structuralRiskFlag: boolean;
  regime: 'CALM' | 'NORMAL' | 'ELEVATED' | 'PANIC' | null;
  policyVersion: string | null;
  baseSlippageBps: [number, number];
  baseFillProbability: number;
}

interface MarketRegime {
  binaryRegime: 'CALM' | 'VOLATILE';
  fourStateRegime: 'CALM' | 'NORMAL' | 'ELEVATED' | 'PANIC';
  drawdown: number | null;
  tick: number;
  stressIndex: number | null;
  tectonicTier: number;
  tectonicLabel: string;
  panicDurationTicks: number;
  titanOverlayActive: boolean;
  titanOverlayTier: number;
  titanOverlayRemaining: number;
  titanOverlayTotal: number;
  scarVolAdjustment: number;
  scarElasticityAdj: number;
  scarSpreadAdj: number;
}

interface InstrumentIntelligence {
  anchorClass: 'SOVEREIGN' | 'ATOMIC' | 'STD' | 'OTC';
  liquidityScore: number;
  liquidityTier: 'Deep' | 'Active' | 'Thin' | 'Dormant';
  expectedFillDays: number | null;
  volatilityPct: number | null;
  volatilityCv: number | null;
  volatilityRegime: 'CALM' | 'NORMAL' | 'ELEVATED' | 'PANIC' | null;
  computedExecution: ComputedExecution;
  marketRegime: MarketRegime | null;
}

function Panel({ title, icon, children, eraColors, action }: {
  title: string; icon?: React.ReactNode; children: React.ReactNode;
  eraColors: ReturnType<typeof getEraColors>; action?: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${eraColors.border}20`, backgroundColor: 'rgba(255,255,255,0.018)' }}>
      <div
        className="px-4 py-2 flex items-center gap-2 cursor-pointer select-none"
        style={{ backgroundColor: open ? `${eraColors.border}09` : `${eraColors.border}05`, borderBottom: open ? `1px solid ${eraColors.border}18` : 'none', transition: 'background-color 150ms ease' }}
        onClick={() => setOpen(o => !o)}
      >
        {icon && <span style={{ color: eraColors.border, opacity: 0.85 }}>{icon}</span>}
        <span className="text-xs uppercase tracking-wider font-semibold flex-1" style={{ color: eraColors.border, letterSpacing: '0.14em' }}>{title}</span>
        {action}
        <span className="text-[8px] px-1 rounded ml-1" style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.76)', fontFamily: 'monospace' }}>{open ? '▲' : '▼'}</span>
      </div>
      {open && <div className="p-4">{children}</div>}
    </div>
  );
}

function PriceChart({ history, workName, eraColors, gradeLattice = [], aiInsight }: {
  history: HistoryEntry[]; workName: string; eraColors: ReturnType<typeof getEraColors>; gradeLattice?: GradePrice[]; aiInsight?: string | null;
}) {
  const availableGrades = useMemo(() => {
    const allHistoryGrades = [...new Set(history.map(h => h.grade))];
    // Rule: CGC 10.0 only shown when census sales evidence exists (salesVolume > 0).
    // All other PC full price guide grades (RAW, 4.0, 6.0, 8.0, 9.2, 9.4, 9.6, 9.8)
    // are shown whenever price history exists — they are real PC data, not synthetic.
    const tenPointZeroAllowed = gradeLattice.some(g => g.grade === '10.0' && (g.salesVolume ?? 0) > 0);
    return allHistoryGrades
      .filter(g => g !== '10.0' || tenPointZeroAllowed)
      .sort((a, b) => {
        const ai = GRADE_ORDER.indexOf(a); const bi = GRADE_ORDER.indexOf(b);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      });
  }, [history, gradeLattice]);

  const [selectedGrade, setSelectedGrade] = useState(() =>
    availableGrades.includes('9.8') ? '9.8' : availableGrades[0] || '9.8'
  );
  // When gradeLattice loads and narrows availableGrades, keep selection valid
  useEffect(() => {
    if (availableGrades.length > 0 && !availableGrades.includes(selectedGrade)) {
      setSelectedGrade(availableGrades.includes('9.8') ? '9.8' : availableGrades[0]);
    }
  }, [availableGrades]);
  const [showBollinger, setShowBollinger] = useState(false);
  const [chartType, setChartType] = useState<'area' | 'line' | 'spline' | 'column' | 'candlestick' | 'ohlc'>('area');

  const { data: bollingerData } = useQuery<{ data: BollingerPoint[] }>({
    queryKey: ['bollinger-series', workName],
    queryFn: async () => {
      const res = await fetch(`/api/technicals/bollinger-series/${encodeURIComponent(workName)}`);
      if (!res.ok) return { data: [] };
      return res.json();
    },
    enabled: showBollinger,
    staleTime: 300000,
  });

  const chartData = useMemo(() => {
    return history
      .filter(h => h.grade === selectedGrade)
      .sort((a, b) => new Date(a.observedAt).getTime() - new Date(b.observedAt).getTime())
      .map(h => [new Date(h.observedAt).getTime(), h.priceCents / 100]);
  }, [history, selectedGrade]);

  const trendColor = useMemo(() => {
    if (chartData.length < 2) return '#eab308';
    const first = (chartData[0] as [number, number])[1];
    const last  = (chartData[chartData.length - 1] as [number, number])[1];
    if (first === 0) return '#eab308';
    const pct = ((last - first) / first) * 100;
    if (pct > 2)  return '#22c55e';
    if (pct < -2) return '#ef4444';
    return '#eab308';
  }, [chartData]);

  const bollSeries = useMemo(() => {
    if (!showBollinger || !bollingerData?.data?.length) return [];
    const bd = bollingerData.data;
    return [
      {
        name: 'Upper Band',
        data: bd.map(d => [new Date(d.date).getTime(), d.upperBand]),
        type: 'line' as const,
        color: `${eraColors.border}60`,
        lineWidth: 1,
        dashStyle: 'ShortDot' as const,
        enableMouseTracking: false,
        marker: { enabled: false },
        linkedTo: ':previous',
      },
      {
        name: 'SMA 20',
        data: bd.map(d => [new Date(d.date).getTime(), d.sma20]),
        type: 'line' as const,
        color: `${eraColors.border}90`,
        lineWidth: 1,
        dashStyle: 'ShortDash' as const,
        marker: { enabled: false },
        enableMouseTracking: true,
      },
      {
        name: 'Lower Band',
        data: bd.map(d => [new Date(d.date).getTime(), d.lowerBand > 0 ? d.lowerBand : null]),
        type: 'line' as const,
        color: `${eraColors.border}60`,
        lineWidth: 1,
        dashStyle: 'ShortDot' as const,
        enableMouseTracking: false,
        marker: { enabled: false },
      },
    ];
  }, [showBollinger, bollingerData, eraColors]);

  const isOhlcType = chartType === 'candlestick' || chartType === 'ohlc';

  const ohlcData = useMemo(() => {
    if (!isOhlcType) return [];
    return toOhlcv(chartData as [number, number][]);
  }, [isOhlcType, chartData]);

  const priceFmt = (v: number) =>
    '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const options = useMemo<Highcharts.Options>(() => ({
    chart: {
      backgroundColor: 'transparent',
      plotBackgroundColor: (eraColors.border + '07') as any,
      style: { fontFamily: 'Hind, sans-serif' },
      plotBorderWidth: 0,
      height: 380,
      animation: { duration: 300 },
    },
    title: { text: undefined },
    credits: { enabled: false },
    rangeSelector: { enabled: false },
    navigator: { enabled: false },
    scrollbar: { enabled: false },
    legend: {
      enabled: showBollinger,
      itemStyle: { color: 'rgba(255,255,255,0.5)', fontSize: '10px' },
      itemHoverStyle: { color: '#fff' },
    },
    xAxis: {
      type: 'datetime',
      lineColor: 'rgba(255,255,255,0.08)',
      tickColor: 'rgba(255,255,255,0.08)',
      labels: { style: { color: 'rgba(255,255,255,0.62)', fontSize: '10px' } },
      crosshair: { color: 'rgba(255,255,255,0.15)', width: 1, dashStyle: 'Dash' },
    },
    yAxis: {
      gridLineColor: 'rgba(255,255,255,0.05)',
      labels: {
        align: 'left',
        x: 4,
        style: { color: 'rgba(255,255,255,0.62)', fontSize: '10px' },
        formatter: function (this: any) {
          return '$' + Number(this.value).toLocaleString('en-US', { minimumFractionDigits: 0 });
        },
      },
      title: { text: null },
    },
    tooltip: {
      backgroundColor: 'rgba(10,15,26,0.95)',
      borderColor: `${eraColors.border}60`,
      borderRadius: 4,
      style: { color: '#fff', fontSize: '11px' },
      formatter: function (this: any) {
        const date = Highcharts.dateFormat('%b %e, %Y', this.x);
        if (isOhlcType && this.point) {
          const p = this.point as any;
          return `<span style="color:rgba(255,255,255,0.5);font-size:10px">${date}</span><br/>
            <span style="color:rgba(255,255,255,0.5);font-size:9px">O</span> <b>${priceFmt(p.open)}</b>
            &nbsp;<span style="color:rgba(255,255,255,0.5);font-size:9px">H</span> <b style="color:#4ade80">${priceFmt(p.high)}</b>
            &nbsp;<span style="color:rgba(255,255,255,0.5);font-size:9px">L</span> <b style="color:#f87171">${priceFmt(p.low)}</b>
            &nbsp;<span style="color:rgba(255,255,255,0.5);font-size:9px">C</span> <b>${priceFmt(p.close)}</b>`;
        }
        return `<span style="color:rgba(255,255,255,0.5);font-size:10px">${date}</span><br/><b style="font-size:13px">${priceFmt(this.y)}</b>`;
      },
    },
    plotOptions: {
      line: { marker: { enabled: true, radius: 3, symbol: 'circle' }, animation: false },
      area: { marker: { enabled: false }, animation: false },
      candlestick: {
        color: '#f87171',
        upColor: '#4ade80',
        lineColor: '#f87171',
        upLineColor: '#4ade80',
        lineWidth: 1,
      },
      ohlc: {
        color: '#f87171',
        upColor: '#4ade80',
        lineWidth: 1.5,
      },
    },
    series: [
      isOhlcType ? {
        name: selectedGrade === 'RAW' ? 'Ungraded' : `CGC ${selectedGrade}`,
        data: ohlcData,
        type: chartType as 'candlestick' | 'ohlc',
        dataGrouping: { enabled: false },
      } as any : {
        name: selectedGrade === 'RAW' ? 'Ungraded' : `CGC ${selectedGrade}`,
        data: chartData,
        type: chartType as any,
        color: trendColor,
        lineWidth: chartType === 'column' ? undefined : 2.5,
        ...(chartType === 'area' ? {
          fillColor: {
            linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
            stops: [
              [0, `${trendColor}65`],
              [0.5, `${trendColor}28`],
              [1, `${trendColor}04`],
            ],
          },
        } : {}),
        ...(chartType === 'column' ? {
          borderRadius: 2,
          borderWidth: 0,
          pointPadding: 0.1,
          groupPadding: 0.1,
          color: {
            linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
            stops: [[0, trendColor], [1, `${trendColor}60`]],
          },
        } : {}),
        marker: chartType === 'column' ? { enabled: false } : { enabled: true, radius: 4, fillColor: trendColor, lineColor: '#0a0f1a', lineWidth: 2 },
      },
      ...bollSeries,
    ],
  }), [chartData, ohlcData, bollSeries, chartType, isOhlcType, selectedGrade, showBollinger, eraColors, trendColor]);

  return (
    <Panel
      title="Price Chart"
      icon={<TrendingUp className="w-3.5 h-3.5" />}
      eraColors={eraColors}
    >
      {/* CHART TOOLBAR — grade selector + chart type + bollinger */}
      <div className="flex flex-wrap items-center gap-3 mb-4 pb-3" style={{ borderBottom: `1px solid ${eraColors.border}18` }}>
        {/* Grade pills */}
        {availableGrades.length > 0 && (
          <div className="flex gap-1 flex-wrap">
            {availableGrades.map(g => (
              <button
                key={g}
                onClick={() => setSelectedGrade(g)}
                className="text-[10px] px-2.5 py-1 rounded uppercase tracking-wider transition-all"
                style={{
                  backgroundColor: selectedGrade === g ? eraColors.border : `${eraColors.border}12`,
                  color: selectedGrade === g ? '#000' : eraColors.border,
                  border: `1px solid ${eraColors.border}35`,
                  fontWeight: selectedGrade === g ? 600 : 400,
                }}
              >
                {g === 'RAW' ? 'Ungraded' : `CGC ${g}`}
              </button>
            ))}
          </div>
        )}

        {/* Divider */}
        <div className="h-5 w-px" style={{ backgroundColor: `${eraColors.border}20` }} />

        {/* Chart type buttons */}
        <div className="flex gap-1">
          {([
            { key: 'candlestick', label: 'Candle' },
            { key: 'ohlc',        label: 'OHLC'   },
            { key: 'area',        label: 'Area'   },
            { key: 'line',        label: 'Line'   },
            { key: 'spline',      label: 'Spline' },
            { key: 'column',      label: 'Bar'    },
          ] as const).map(({ key: ct, label }) => (
            <button
              key={ct}
              onClick={() => setChartType(ct)}
              className="text-[11px] px-2.5 py-1 rounded uppercase tracking-wide transition-all"
              style={{
                backgroundColor: chartType === ct ? eraColors.border : `${eraColors.border}12`,
                color: chartType === ct ? '#000' : eraColors.border,
                border: `1px solid ${eraColors.border}35`,
                fontWeight: chartType === ct ? 600 : 400,
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Bollinger toggle */}
        <button
          onClick={() => setShowBollinger(b => !b)}
          className="text-[11px] px-3 py-1 rounded uppercase tracking-wide transition-all"
          style={{
            backgroundColor: showBollinger ? eraColors.border : `${eraColors.border}12`,
            color: showBollinger ? '#000' : eraColors.border,
            border: `1px solid ${showBollinger ? eraColors.border : `${eraColors.border}35`}`,
            fontWeight: showBollinger ? 600 : 400,
          }}
        >
          Bollinger
        </button>
      </div>

      {chartData.length === 0 ? (
        <div className="flex items-center justify-center" style={{ height: '360px', color: 'rgba(255,255,255,0.76)', fontSize: '12px' }}>
          No price history for {selectedGrade === 'RAW' ? 'Ungraded' : `CGC ${selectedGrade}`}
        </div>
      ) : (
        <HighchartsReact highcharts={Highcharts} options={options} />
      )}
      {showBollinger && (
        <p className="text-[9px] mt-2" style={{ color: 'rgba(255,255,255,0.76)' }}>
          Bollinger Bands: Series-wide SMA20 ± 2σ across all {workName} issues
        </p>
      )}
      <AISectionBlock text={aiInsight} accentColor={eraColors.border} label="Price Story" />
    </Panel>
  );
}

const RSI_ZONES = [
  { max: 30,  label: 'OVERSOLD',  color: '#f87171', bg: '#f8717110' },
  { max: 45,  label: 'WEAK',      color: '#fb923c', bg: '#fb923c0c' },
  { max: 55,  label: 'FLAT',      color: 'rgba(255,255,255,0.64)', bg: 'rgba(255,255,255,0.04)' },
  { max: 70,  label: 'FIRM',      color: '#86efac', bg: '#86efac0c' },
  { max: 100, label: 'OVERBOUGHT',color: '#fbbf24', bg: '#fbbf2410' },
] as const;

function getRsiZone(rsi: number) {
  return RSI_ZONES.find(z => rsi <= z.max) ?? RSI_ZONES[RSI_ZONES.length - 1];
}

function RsiPanel({ workName, assetId, eraColors }: { workName: string; assetId: string; eraColors: ReturnType<typeof getEraColors> }) {
  const { data: realData } = useQuery<{ data: RsiPoint[] }>({
    queryKey: ['rsi-real', assetId],
    queryFn: async () => {
      const res = await fetch(`/api/technicals/rsi-real/${assetId}`);
      if (!res.ok) return { data: [] };
      return res.json();
    },
    staleTime: 300000,
  });

  const { data: seriesData, isLoading } = useQuery<{ data: RsiPoint[] }>({
    queryKey: ['rsi-series', workName],
    queryFn: async () => {
      const res = await fetch(`/api/technicals/rsi-series/${encodeURIComponent(workName)}`);
      if (!res.ok) return { data: [] };
      return res.json();
    },
    staleTime: 300000,
  });

  const usingReal = (realData?.data?.length ?? 0) > 0;
  const data = usingReal ? realData : seriesData;
  const rsiData = data?.data || [];
  const chartWindow = rsiData.slice(-30);
  const statWindow  = rsiData.slice(-10);
  const latestRsi   = statWindow.length > 0 ? statWindow[statWindow.length - 1].rsi : null;

  const zone      = latestRsi != null ? getRsiZone(latestRsi) : null;
  const zoneColor = zone?.color ?? 'rgba(255,255,255,0.3)';
  const zoneLabel = zone?.label ?? '—';

  // ── Volatility stats from last 10 readings ──
  const volStats = useMemo(() => {
    if (statWindow.length < 2) return null;
    const vals = statWindow.map(d => d.rsi);
    const min  = Math.min(...vals);
    const max  = Math.max(...vals);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const variance = vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length;
    const sigma = Math.sqrt(variance);
    // Momentum: avg of last 3 minus avg of first 3
    const tail = vals.slice(-3).reduce((a, b) => a + b, 0) / 3;
    const head = vals.slice(0, 3).reduce((a, b) => a + b, 0) / 3;
    const momentum = tail - head;
    return { min, max, range: max - min, sigma, momentum };
  }, [statWindow]);

  const momentumArrow = !volStats ? '—'
    : volStats.momentum > 2 ? '▲' : volStats.momentum < -2 ? '▼' : '→';
  const momentumColor = !volStats ? 'rgba(255,255,255,0.25)'
    : volStats.momentum > 2 ? '#4ade80' : volStats.momentum < -2 ? '#f87171' : 'rgba(255,255,255,0.4)';

  const sparkOptions = useMemo<Highcharts.Options>(() => ({
    chart: { backgroundColor: 'transparent', height: 110, margin: [4, 28, 4, 0], animation: false },
    title: { text: undefined },
    credits: { enabled: false },
    legend: { enabled: false },
    xAxis: {
      visible: true,
      lineColor: 'rgba(255,255,255,0.05)',
      tickLength: 0,
      labels: { style: { color: 'rgba(255,255,255,0.42)', fontSize: '8px' } },
      categories: chartWindow.map((d, i) => {
        if (i === chartWindow.length - 1) return 'now';
        if (i === 0) return d.date?.slice(5) ?? '';
        return '';
      }),
    },
    yAxis: {
      min: 0, max: 100,
      gridLineColor: 'rgba(255,255,255,0.04)',
      labels: { style: { color: 'rgba(255,255,255,0.42)', fontSize: '8px' }, x: 2 },
      title: { text: null },
      plotLines: [
        { value: 70, color: '#fbbf2425', width: 1, dashStyle: 'Dot' as any,
          label: { text: '70', style: { color: '#fbbf2455', fontSize: '8px' }, align: 'right', x: 4 } },
        { value: 55, color: '#86efac18', width: 1, dashStyle: 'Dot' as any,
          label: { text: '55', style: { color: '#86efac40', fontSize: '8px' }, align: 'right', x: 4 } },
        { value: 50, color: 'rgba(255,255,255,0.40)', width: 1, dashStyle: 'Dash' as any,
          label: { text: '50', style: { color: 'rgba(255,255,255,0.3)', fontSize: '8px' }, align: 'right', x: 4 } },
        { value: 45, color: '#fb923c18', width: 1, dashStyle: 'Dot' as any,
          label: { text: '45', style: { color: '#fb923c40', fontSize: '8px' }, align: 'right', x: 4 } },
        { value: 30, color: '#f8717125', width: 1, dashStyle: 'Dot' as any,
          label: { text: '30', style: { color: '#f8717155', fontSize: '8px' }, align: 'right', x: 4 } },
      ],
      plotBands: [
        { from: 0,  to: 30,  color: '#f8717108' },
        { from: 30, to: 45,  color: '#fb923c06' },
        { from: 45, to: 55,  color: 'rgba(255,255,255,0.025)' },
        { from: 55, to: 70,  color: '#86efac06' },
        { from: 70, to: 100, color: '#fbbf2408' },
      ],
    },
    tooltip: {
      enabled: true,
      backgroundColor: 'rgba(10,15,26,0.95)',
      borderColor: `${zoneColor}60`,
      style: { color: '#fff', fontSize: '10px' },
      formatter: function(this: any) {
        const z = getRsiZone(Number(this.y));
        return `RSI: <b>${Number(this.y).toFixed(1)}</b> · <span style="color:${z.color}">${z.label}</span>`;
      },
    },
    plotOptions: { series: { animation: false } },
    series: [{
      type: 'line',
      data: chartWindow.map(d => d.rsi),
      lineWidth: 1.5,
      color: zoneColor,
      zoneAxis: 'y',
      zones: [
        { value: 30,  color: '#f87171' },
        { value: 45,  color: '#fb923c' },
        { value: 55,  color: 'rgba(255,255,255,0.62)' },
        { value: 70,  color: '#86efac' },
        { color: '#fbbf24' },
      ],
      marker: { enabled: chartWindow.length <= 15, radius: 2 },
    }],
  }), [chartWindow, zoneColor]);

  return (
    <Panel title="RSI (14) — Relative Strength Index" icon={<Activity className="w-3.5 h-3.5" />} eraColors={eraColors}>
      {isLoading ? (
        <div className="h-16 flex items-center justify-center" style={{ color: 'rgba(255,255,255,0.2)', fontSize: '11px' }}>Loading…</div>
      ) : latestRsi == null ? (
        <div className="h-16 flex items-center justify-center" style={{ color: 'rgba(255,255,255,0.2)', fontSize: '11px' }}>No RSI data for {workName}</div>
      ) : (
        <div className="space-y-4">
          {/* ── Row 1: value + gauge + volatility strip ── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            {/* Left: value + zone + gauge */}
            <div>
              <div className="flex items-baseline gap-3 mb-3">
                <span className="text-5xl" style={{ fontFamily: 'monospace', color: zoneColor, fontWeight: 300 }}>
                  {latestRsi.toFixed(1)}
                </span>
                <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded"
                  style={{ color: zoneColor, backgroundColor: zone?.bg, border: `1px solid ${zoneColor}40` }}>
                  {zoneLabel}
                </span>
              </div>
              {/* 5-zone gauge bar */}
              <div className="relative h-3 rounded-full overflow-hidden mb-1" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }}>
                <div className="absolute inset-y-0 left-0 w-[30%]" style={{ backgroundColor: '#f8717110' }} />
                <div className="absolute inset-y-0" style={{ left: '30%', width: '15%', backgroundColor: '#fb923c0a' }} />
                <div className="absolute inset-y-0" style={{ left: '45%', width: '10%', backgroundColor: 'rgba(255,255,255,0.03)' }} />
                <div className="absolute inset-y-0" style={{ left: '55%', width: '15%', backgroundColor: '#86efac0a' }} />
                <div className="absolute inset-y-0 right-0 w-[30%]" style={{ backgroundColor: '#fbbf2410' }} />
                {/* zone boundary ticks */}
                {[30, 45, 55, 70].map(v => (
                  <div key={v} className="absolute inset-y-0" style={{ left: `${v}%`, width: '1px', backgroundColor: 'rgba(255,255,255,0.1)' }} />
                ))}
                {/* current position dot */}
                <div className="absolute top-0.5 bottom-0.5 w-2 rounded-full transition-all"
                  style={{ left: `calc(${Math.min(97, Math.max(1.5, latestRsi))}% - 4px)`, backgroundColor: zoneColor, boxShadow: `0 0 6px ${zoneColor}` }} />
              </div>
              <div className="flex justify-between text-[8px] mb-3" style={{ color: 'rgba(255,255,255,0.2)' }}>
                <span>OVERSOLD</span><span>WEAK</span><span>FLAT</span><span>FIRM</span><span>OB</span>
              </div>
              {/* scope label */}
              <p className="text-[8px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.42)' }}>
                {usingReal ? `This issue · price history` : `All ${workName} issues · all grades`}
              </p>
            </div>

            {/* Middle: volatility stats */}
            <div className="space-y-2">
              <p className="text-[8px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.2)' }}>
                10-period volatility
              </p>
              {[
                { label: 'Range',    value: volStats ? `${volStats.min.toFixed(1)} – ${volStats.max.toFixed(1)}` : '—', sub: volStats ? `\u0394 ${volStats.range.toFixed(1)} pts` : '' },
                { label: 'σ (RSI)', value: volStats ? volStats.sigma.toFixed(2) : '—', sub: volStats && volStats.sigma > 8 ? 'high vol' : volStats && volStats.sigma > 4 ? 'mod vol' : 'low vol' },
              ].map(({ label, value, sub }) => (
                <div key={label} className="flex items-center justify-between px-2 py-1.5 rounded"
                  style={{ backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <span className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.3)' }}>{label}</span>
                  <div className="text-right">
                    <span className="text-[11px] tabular-nums" style={{ color: 'rgba(255,255,255,0.7)', fontFamily: 'monospace' }}>{value}</span>
                    {sub && <span className="text-[8px] ml-1.5" style={{ color: 'rgba(255,255,255,0.2)' }}>{sub}</span>}
                  </div>
                </div>
              ))}
              {/* Momentum direction */}
              <div className="flex items-center justify-between px-2 py-1.5 rounded"
                style={{ backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <span className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.3)' }}>Momentum</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[14px]" style={{ color: momentumColor }}>{momentumArrow}</span>
                  <span className="text-[9px] tabular-nums" style={{ color: momentumColor, fontFamily: 'monospace' }}>
                    {volStats ? `${volStats.momentum >= 0 ? '+' : ''}${volStats.momentum.toFixed(1)}` : '—'}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: chart (30-reading window) */}
            <div>
              <p className="text-[8px] mb-1 uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.2)' }}>
                Last {chartWindow.length} readings
              </p>
              {chartWindow.length > 2
                ? <HighchartsReact highcharts={Highcharts} options={sparkOptions} />
                : <div className="h-[110px] flex items-center justify-center text-[10px]" style={{ color: 'rgba(255,255,255,0.2)' }}>Insufficient history</div>
              }
            </div>
          </div>

          {/* ── Zone legend strip ── */}
          <div className="flex gap-1 flex-wrap">
            {RSI_ZONES.map(z => (
              <span key={z.label}
                className="text-[8px] px-1.5 py-0.5 rounded uppercase tracking-wider"
                style={{
                  color: z.color,
                  backgroundColor: z.bg,
                  border: `1px solid ${z.color}30`,
                  fontWeight: z.label === zoneLabel ? 600 : 400,
                  opacity: z.label === zoneLabel ? 1 : 0.45,
                }}>
                {z.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}

function computeGradeStats(entries: HistoryEntry[]) {
  if (entries.length === 0) return null;
  const sorted = [...entries].sort(
    (a, b) => new Date(a.observedAt).getTime() - new Date(b.observedAt).getTime()
  );
  const prices = sorted.map(e => e.priceCents / 100);
  const open = prices[0];
  const close = prices[prices.length - 1];
  const high = Math.max(...prices);
  const low = Math.min(...prices);
  const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
  const changePercent = open > 0 ? ((close - open) / open) * 100 : 0;
  const mean = avg;
  const variance = prices.reduce((s, p) => s + (p - mean) ** 2, 0) / prices.length;
  const stdDev = Math.sqrt(variance);
  const volatility = mean > 0 ? (stdDev / mean) * 100 : 0;
  return { open, high, low, close, avg, changePercent, volatility };
}

// SOVEREIGN: highest certified grade with observable sales history — structural apex.
// ANCHOR: most liquid certified grade in the selected window — the grade where most
//   transactions occurred. Era-dependent: may be 9.8 for Modern, 6.0 for Golden.
//   Determined by observation count, not a fixed priority list.
// ATOMIC: RAW (ungraded) — base matter state. Every physical comic can trade raw.
const SOVEREIGN_PRIORITY = ['9.8', '9.6', '9.4', '9.2', '8.5', '8.0', '7.5', '7.0', '6.0', '5.0', '4.0', '3.0', '2.0'];

const PRICE_STAT_PERIODS: { label: string; days: number; key: string }[] = [
  { label: '90D',  days: 90,  key: '90' },
  { label: '120D', days: 120, key: '120' },
  { label: '6M',   days: 180, key: '180' },
];

function buildColumnsForWindow(
  safeHistory: HistoryEntry[],
  cutoffMs: number | null
): { grade: string; colName: string; gradeLabel: string; stats: NonNullable<ReturnType<typeof computeGradeStats>> }[] {
  const windowed = cutoffMs
    ? safeHistory.filter(h => new Date(h.observedAt).getTime() >= cutoffMs)
    : safeHistory;
  const available = new Set(windowed.map(h => h.grade));

  const sovereignGrade = SOVEREIGN_PRIORITY.find(g => available.has(g)) ?? null;

  const gradeCounts = new Map<string, number>();
  for (const h of windowed) {
    if (h.grade === 'RAW' || h.grade === sovereignGrade) continue;
    gradeCounts.set(h.grade, (gradeCounts.get(h.grade) ?? 0) + 1);
  }
  const anchorGrade = [...gradeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([g]) => g)[0] ?? null;

  const atomicGrade = available.has('RAW') ? 'RAW' : null;

  return [
    sovereignGrade ? { grade: sovereignGrade, colName: 'SOVEREIGN', gradeLabel: `CGC ${sovereignGrade}` } : null,
    anchorGrade    ? { grade: anchorGrade,    colName: 'ANCHOR',    gradeLabel: `CGC ${anchorGrade}` }    : null,
    atomicGrade    ? { grade: 'RAW',          colName: 'ATOMIC',    gradeLabel: 'Ungraded' }               : null,
  ]
    .filter(Boolean)
    .map(col => {
      const entries = windowed.filter(h => h.grade === col!.grade);
      const stats = computeGradeStats(entries);
      return stats ? { ...col!, stats } : null;
    })
    .filter(Boolean) as { grade: string; colName: string; gradeLabel: string; stats: NonNullable<ReturnType<typeof computeGradeStats>> }[];
}

interface IssueReferencePoints {
  anchorGrade: number | null;
  anchorPriceCents: number | null;
  sovereignGrade: number | null;
  sovereignPriceCents: number | null;
  rarityGap: number | null;
}

function PriceStatsPanel({
  history,
  eraColors,
  issueReferencePoints,
}: {
  history: HistoryEntry[] | undefined;
  eraColors: ReturnType<typeof getEraColors>;
  issueReferencePoints?: IssueReferencePoints | null;
}) {
  const safeHistory = history ?? [];
  const [activePeriod, setActivePeriod] = useState<string>('90');

  const latestMs = useMemo(() => {
    if (safeHistory.length === 0) return null;
    return Math.max(...safeHistory.map(h => new Date(h.observedAt).getTime()));
  }, [safeHistory]);

  const periodData = useMemo(() => {
    return PRICE_STAT_PERIODS.map(p => {
      const cutoff = latestMs ? latestMs - p.days * 24 * 60 * 60 * 1000 : null;
      const cols = buildColumnsForWindow(safeHistory, cutoff);
      const obsCount = cols.reduce((n, c) => n + safeHistory.filter(h => h.grade === c.grade && (!cutoff || new Date(h.observedAt).getTime() >= cutoff)).length, 0);
      return { ...p, cols, obsCount };
    });
  }, [safeHistory, latestMs]);

  const active = periodData.find(p => p.key === activePeriod) ?? periodData[0];
  const columns = active?.cols ?? [];

  const rows: Array<{
    key: keyof NonNullable<ReturnType<typeof computeGradeStats>>;
    label: string;
    fmt: (v: number) => string;
    color?: (v: number) => string;
  }> = [
    { key: 'open',          label: 'Open',       fmt: fmtDollars },
    { key: 'high',          label: 'High',       fmt: fmtDollars },
    { key: 'low',           label: 'Low',        fmt: fmtDollars },
    { key: 'close',         label: 'Close',      fmt: fmtDollars },
    { key: 'avg',           label: 'Average',    fmt: fmtDollars },
    { key: 'changePercent', label: 'Change %',   fmt: (v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}%`,
      color: (v) => v > 0 ? '#4ade80' : v < 0 ? '#f87171' : 'rgba(255,255,255,0.4)' },
    { key: 'volatility',    label: 'Volatility', fmt: (v) => `${v.toFixed(1)}%` },
  ];

  const noData = safeHistory.length === 0;

  return (
    <Panel title="Price Statistics" icon={<BarChart2 className="w-3.5 h-3.5" />} eraColors={eraColors}>
      {noData ? (
        <div className="h-24 flex items-center justify-center" style={{ color: 'rgba(255,255,255,0.2)', fontSize: '11px' }}>No price history</div>
      ) : (
        <div>
          {/* Period selector tabs */}
          <div className="flex items-center gap-1 mb-3">
            {periodData.map(p => {
              const isActive = p.key === activePeriod;
              const hasData  = p.cols.length > 0;
              return (
                <button
                  key={p.key}
                  onClick={() => setActivePeriod(p.key)}
                  style={{
                    padding: '2px 8px',
                    borderRadius: '3px',
                    fontSize: '9px',
                    fontFamily: 'Hind, sans-serif',
                    fontWeight: 500,
                    letterSpacing: '0.4px',
                    cursor: hasData ? 'pointer' : 'default',
                    border: isActive
                      ? `1px solid ${eraColors.border}90`
                      : '1px solid rgba(255,255,255,0.1)',
                    backgroundColor: isActive
                      ? `${eraColors.border}18`
                      : 'transparent',
                    color: isActive
                      ? eraColors.border
                      : hasData ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.15)',
                    transition: 'all 150ms ease',
                  }}
                >
                  {p.label}
                  {hasData && (
                    <span style={{ marginLeft: '4px', opacity: 0.6, fontSize: '8px' }}>
                      {p.obsCount}
                    </span>
                  )}
                </button>
              );
            })}
            <span style={{ marginLeft: 'auto', fontSize: '8px', color: 'rgba(255,255,255,0.2)' }}>
              obs
            </span>
          </div>

          {columns.length === 0 ? (
            <div className="h-16 flex items-center justify-center" style={{ color: 'rgba(255,255,255,0.2)', fontSize: '10px' }}>
              No observations in {active?.label} window
            </div>
          ) : (
            <>
              {/* Column headers: SOVEREIGN · ANCHOR · ATOMIC */}
              <div
                className="grid mb-2 pb-2"
                style={{
                  gridTemplateColumns: `4.5rem repeat(${columns.length}, 1fr)`,
                  borderBottom: `1px solid ${eraColors.border}15`,
                }}
              >
                <span />
                {columns.map(c => (
                  <div key={c.grade} className="text-right">
                    <div
                      className="text-[9px] uppercase tracking-wider"
                      style={{ color: c.colName === 'SOVEREIGN' ? eraColors.border : c.colName === 'ANCHOR' ? '#14b8a6' : '#6b7280' }}
                    >
                      {c.colName}
                    </div>
                    <div
                      className="text-[7px] uppercase tracking-wider"
                      style={{ color: 'rgba(255,255,255,0.48)', fontFamily: 'monospace' }}
                    >
                      {c.gradeLabel}
                    </div>
                  </div>
                ))}
              </div>

              {/* Data rows */}
              {rows.map(row => (
                <div
                  key={row.key}
                  className="grid py-[3px]"
                  style={{ gridTemplateColumns: `4.5rem repeat(${columns.length}, 1fr)` }}
                >
                  <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.62)' }}>{row.label}</span>
                  {columns.map(c => {
                    const val = c.stats![row.key] as number;
                    const col = row.color ? row.color(val) : 'rgba(255,255,255,0.8)';
                    return (
                      <span
                        key={c.grade}
                        className="text-[11px] text-right"
                        style={{ fontFamily: 'monospace', color: col }}
                      >
                        {row.fmt(val)}
                      </span>
                    );
                  })}
                </div>
              ))}

              <p
                className="text-[9px] mt-3 pt-2"
                style={{ color: 'rgba(255,255,255,0.2)', borderTop: `1px solid ${eraColors.border}10` }}
              >
                {active?.label} window · OHLCV per grade state · {active?.obsCount} observations
              </p>
            </>
          )}
        </div>
      )}

      {/* ── Market Reference Points (issue-level anchor/sovereign) ─────────── */}
      {issueReferencePoints && (
        <div
          className="mt-3 pt-3"
          style={{ borderTop: `1px solid ${eraColors.border}15` }}
        >
          <p className="text-[8px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.76)', letterSpacing: '0.12em' }}>
            Market Reference Points
          </p>
          <div className="grid grid-cols-3 gap-2">
            {/* Anchor */}
            <div>
              <div className="text-[8px] uppercase tracking-wider mb-0.5" style={{ color: '#14b8a6', letterSpacing: '0.1em' }}>Anchor</div>
              <div className="text-[11px]" style={{ color: '#e2e8f0', fontFamily: 'monospace' }}>
                {issueReferencePoints.anchorGrade != null ? `CGC ${issueReferencePoints.anchorGrade.toFixed(1)}` : '—'}
              </div>
              <div className="text-[10px]" style={{ color: 'rgba(255,255,255,0.55)', fontFamily: 'monospace' }}>
                {issueReferencePoints.anchorPriceCents != null
                  ? '$' + (issueReferencePoints.anchorPriceCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                  : '—'}
              </div>
            </div>

            {/* Sovereign */}
            <div>
              <div className="text-[8px] uppercase tracking-wider mb-0.5" style={{ color: eraColors.border, letterSpacing: '0.1em' }}>Sovereign</div>
              <div className="text-[11px]" style={{ color: '#e2e8f0', fontFamily: 'monospace' }}>
                {issueReferencePoints.sovereignGrade != null ? `CGC ${issueReferencePoints.sovereignGrade.toFixed(1)}` : '—'}
              </div>
              <div className="text-[10px]" style={{ color: 'rgba(255,255,255,0.55)', fontFamily: 'monospace' }}>
                {issueReferencePoints.sovereignPriceCents != null
                  ? '$' + (issueReferencePoints.sovereignPriceCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                  : '—'}
              </div>
            </div>

            {/* Rarity Gap */}
            <div>
              <div className="text-[8px] uppercase tracking-wider mb-0.5" style={{ color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em' }}>Rarity Gap</div>
              <div className="text-[11px]" style={{ color: 'rgba(255,255,255,0.6)', fontFamily: 'monospace' }}>
                {issueReferencePoints.rarityGap != null ? `${issueReferencePoints.rarityGap > 0 ? '+' : ''}${issueReferencePoints.rarityGap.toFixed(1)}` : '—'}
              </div>
              <div className="text-[9px] leading-tight" style={{ color: 'rgba(255,255,255,0.3)' }}>
                {issueReferencePoints.rarityGap == null ? '' :
                  issueReferencePoints.rarityGap === 0 ? 'grades converge' :
                  issueReferencePoints.rarityGap <= 2 ? 'moderate spread' :
                  issueReferencePoints.rarityGap <= 4 ? 'elevated gap' :
                  'extreme scarcity'}
              </div>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}

const TECTONIC_TIER_CONFIG = [
  { label: 'EQUILIBRIUM', color: '#4ade80' },
  { label: 'TREMOR',      color: '#86efac' },
  { label: 'FAULT',       color: '#fde68a' },
  { label: 'SHEAR',       color: '#f59e0b' },
  { label: 'SEISMIC',     color: '#fb923c' },
  { label: 'COLLAPSE',    color: '#f87171' },
  { label: 'CRISIS',      color: '#dc2626' },
];

function NightOwlPanel({
  eraColors,
  gradeLattice = [],
  instrumentIntelligence = null,
  intelligenceSynthesis,
}: {
  eraColors: ReturnType<typeof getEraColors>;
  gradeLattice?: GradePrice[];
  instrumentIntelligence?: InstrumentIntelligence | null;
  intelligenceSynthesis?: string | null;
}) {
  const { data, isLoading } = useQuery<any>({
    queryKey: ['nite-owl'],
    queryFn: async () => {
      const res = await fetch('/api/nite-owl');
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 60000,
  });

  if (isLoading) return (
    <Panel title="NightOwl Market Conditions" icon={<Eye className="w-3.5 h-3.5" />} eraColors={eraColors}>
      <div className="h-24 flex items-center justify-center" style={{ color: 'rgba(255,255,255,0.2)', fontSize: '11px' }}>Loading…</div>
    </Panel>
  );

  const d = data?.data ?? data;
  if (!d) return null;

  const { marketPulse, executionQuality, liquidityWeather, volatilityEnvelope } = d;

  function stateColor(val: string) {
    if (!val) return 'rgba(255,255,255,0.4)';
    const v = val.toUpperCase();
    if (['NORMAL', 'IMPROVING', 'ACCELERATING', 'LIVE'].some(k => v.includes(k))) return '#4ade80';
    if (['ELEVATED', 'STRESSED', 'CAUTION', 'DECELERATING'].some(k => v.includes(k))) return '#fbbf24';
    if (['LOCKED', 'CRITICAL', 'FAILED'].some(k => v.includes(k))) return '#f87171';
    return 'rgba(255,255,255,0.5)';
  }

  // ── Grade Arbitrage: 9.8 sovereign-to-raw premium multiple ──
  const price98  = gradeLattice.find(g => g.grade === '9.8')?.priceCents ?? 0;
  const priceRaw = gradeLattice.find(g => g.grade === 'RAW' || g.grade === 'raw')?.priceCents ?? 0;
  const arbMultiple = (price98 > 0 && priceRaw > 0) ? price98 / priceRaw : null;
  const arbLabel = arbMultiple == null ? '—'
    : arbMultiple < 2   ? 'COMPRESSED'
    : arbMultiple < 10  ? 'NORMAL'
    : arbMultiple < 25  ? 'WIDE'
    : 'EXTREME';
  const arbColor = arbMultiple == null ? 'rgba(255,255,255,0.4)'
    : arbMultiple < 2   ? '#fbbf24'
    : arbMultiple < 10  ? '#4ade80'
    : arbMultiple < 25  ? '#fbbf24'
    : '#f87171';
  const arbSub = arbMultiple != null
    ? `${arbMultiple.toFixed(1)}× sovereign premium over raw`
    : 'Insufficient grade price data';

  // ── Tectonic Pressure: from this issue's market regime ──
  const mr = instrumentIntelligence?.marketRegime ?? null;
  const tier = mr?.tectonicTier ?? 0;
  const tecCfg = TECTONIC_TIER_CONFIG[Math.min(tier, 6)];
  const tecLabel = mr ? `T${tier} · ${tecCfg.label}` : '—';
  const stressDisplay = mr?.stressIndex != null ? `${(mr.stressIndex * 100).toFixed(1)}%` : '—';
  const overlayNote = mr?.titanOverlayActive
    ? `Titan active · ${mr.titanOverlayRemaining}t remaining`
    : 'No active overlay';
  const tecSub = mr ? `Stress ${stressDisplay} · ${overlayNote}` : 'No regime data loaded';
  const tecColor = mr ? tecCfg.color : 'rgba(255,255,255,0.3)';

  const [hoveredTile, setHoveredTile] = useState<string | null>(null);

  const TILE_EXPLANATIONS: Record<string, string> = {
    'Fill Probability': 'The estimated likelihood that a trade order at current market prices gets filled without cancellation. High fill probability means buyer and seller agreement is close. Low fill probability means wide bid-ask spreads or thin order depth.',
    'Liquidity': 'How easily this issue can be bought or sold without moving the price significantly. Deep liquidity means many active buyers/sellers at similar prices. Decaying liquidity signals market thinning — wider spreads, slower fills.',
    'Volatility': 'The current price movement regime for this issue. NORMAL means stable price action. ELEVATED means larger-than-usual intraday swings. STRESSED means prices are moving rapidly, often driven by news or forced liquidation.',
    'Momentum': 'The directional price trend over recent observations. ACCELERATING means prices are moving faster in the prevailing direction. DECELERATING means the trend is losing energy. FLAT means no net directional movement.',
    'Grade Arbitrage': 'The price multiple between CGC 9.8 (sovereign grade) and raw ungraded copies. NORMAL (2–10×) is expected for most issues. WIDE (10–25×) signals collector scarcity premium. EXTREME (25×+) means raw copies are nearly unobtainable.',
    'Tectonic Pressure': 'A structural stress score (0–6) derived from the Causal Reflexivity Engine. Higher tiers signal systemic market pressure across all issues — not issue-specific. T0–T1 is baseline. T4+ triggers regime-wide policy multipliers.',
  };

  const tiles = [
    {
      label: 'Fill Probability',
      value: `${executionQuality?.fillProbability ?? '—'}%`,
      sub: `${executionQuality?.slippageRangeBps?.[0] ?? '—'}–${executionQuality?.slippageRangeBps?.[1] ?? '—'} bps slippage`,
      color: (executionQuality?.fillProbability ?? 0) > 80 ? '#4ade80' : '#fbbf24',
      tag: null,
    },
    {
      label: 'Liquidity',
      value: liquidityWeather?.state ?? '—',
      sub: `Depth ${liquidityWeather?.depthScore ?? '—'} · ${liquidityWeather?.decayTrend ?? '—'}`,
      color: stateColor(liquidityWeather?.state),
      tag: null,
    },
    {
      label: 'Volatility',
      value: volatilityEnvelope?.regime ?? '—',
      sub: `${volatilityEnvelope?.intradayRangePct?.[0] ?? '—'}% intraday range`,
      color: stateColor(volatilityEnvelope?.regime),
      tag: null,
    },
    {
      label: 'Momentum',
      value: marketPulse?.momentumDescriptor ?? '—',
      sub: `${marketPulse?.priceChangePct != null ? (marketPulse.priceChangePct > 0 ? '+' : '') + marketPulse.priceChangePct + '%' : '—'} · Vol ${marketPulse?.volumeIndex ?? '—'}`,
      color: stateColor(marketPulse?.momentumDescriptor),
      tag: null,
    },
    {
      label: 'Grade Arbitrage',
      value: arbLabel,
      sub: arbSub,
      color: arbColor,
      tag: 'ISSUE',
    },
    {
      label: 'Tectonic Pressure',
      value: tecLabel,
      sub: tecSub,
      color: tecColor,
      tag: 'ISSUE',
    },
  ];

  return (
    <Panel title="NightOwl Market Conditions" icon={<Eye className="w-3.5 h-3.5" />} eraColors={eraColors}>
      <div className="grid grid-cols-2 gap-2.5">
        {tiles.map(t => {
          const isHovered = hoveredTile === t.label;
          const explanation = TILE_EXPLANATIONS[t.label];
          return (
          <div
            key={t.label}
            className="rounded p-2.5 relative cursor-default transition-all"
            style={{
              backgroundColor: isHovered ? `${t.color}14` : `${t.color}08`,
              border: `1px solid ${isHovered ? t.color + '60' : t.color + '25'}`,
              boxShadow: isHovered ? `inset 0 0 0 1px ${t.color}30, 0 0 12px ${t.color}15` : 'none',
            }}
            onMouseEnter={() => setHoveredTile(t.label)}
            onMouseLeave={() => setHoveredTile(null)}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="text-[9px] uppercase tracking-wider" style={{ color: isHovered ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.62)' }}>{t.label}</div>
              {t.tag && (
                <span className="text-[7px] uppercase tracking-wider px-1 rounded" style={{ color: 'rgba(255,255,255,0.76)', backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', fontFamily: 'monospace' }}>{t.tag}</span>
              )}
            </div>
            <div className="text-sm" style={{ color: t.color, fontFamily: 'monospace', fontWeight: 500 }}>{t.value}</div>
            {isHovered && explanation ? (
              <p className="text-[9px] mt-1.5 leading-relaxed" style={{ color: 'rgba(255,255,255,0.72)', fontFamily: 'Hind, sans-serif' }}>
                {explanation}
              </p>
            ) : (
              <div className="text-[9px] mt-0.5" style={{ color: 'rgba(255,255,255,0.3)' }}>{t.sub}</div>
            )}
          </div>
          );
        })}
      </div>
      <p className="text-[9px] mt-3" style={{ color: 'rgba(255,255,255,0.2)' }}>
        Market-wide signal (top 4) · Issue-specific signal (bottom 2 · tagged ISSUE)
      </p>
      <AISectionBlock text={intelligenceSynthesis} accentColor="#4ade80" label="Signal Synthesis" />
    </Panel>
  );
}

const ANCHOR_CLASS_CONFIG = {
  SOVEREIGN: {
    label: 'SOVEREIGN',
    color: '#3b82f6',
    glowColor: '#3b82f680',
    desc: 'The highest-liquidity certified copy in this series.\nEligible for primary market order flow and institutional pricing.',
  },
  ATOMIC: {
    label: 'ATOMIC',
    color: '#f59e0b',
    glowColor: '#f59e0b60',
    desc: 'Raw, ungraded copy. Base-matter state — every physical comic trades raw. Grade premium not yet realized.',
  },
  STD: {
    label: 'STD',
    color: '#94a3b8',
    glowColor: '#94a3b830',
    desc: 'Mid-series grade. Standard market — verified pricing with moderate liquidity.',
  },
  OTC: {
    label: 'OTC',
    color: '#fb923c',
    glowColor: '#fb923c50',
    desc: 'Thin market. Wide bid-ask spread. No verified recent sales. Trade with caution.',
  },
};

const ASSET_CLASS_HERO_CONFIG: Record<string, { label: string; color: string; glowColor: string; desc: string }> = {
  SOV: {
    label: 'SOV',
    color: '#3b82f6',
    glowColor: '#3b82f680',
    desc: 'Sovereign class. Base-set artifact with confirmed $45+ CGC 9.8 market price. Eligible for primary order flow.',
  },
  VARIANT: {
    label: 'VARIANT',
    color: '#a78bfa',
    glowColor: '#a78bfa60',
    desc: 'Variant class. Scarcity-driven instrument — newsstand, price variant, retailer incentive, or insert edition with confirmed $30+ market price.',
  },
  STD: {
    label: 'STD',
    color: '#94a3b8',
    glowColor: '#94a3b830',
    desc: 'Standard class. Confirmed market with verified sales volume at top grade.',
  },
  OTC: {
    label: 'OTC',
    color: '#fb923c',
    glowColor: '#fb923c50',
    desc: 'Over-the-counter. Thin or unconfirmed market. Price is indicative only.',
  },
};

function variantTypeLabel(variantKey: string | null | undefined, artifactType?: string | null): string | null {
  if (!variantKey || variantKey === 'standard' || variantKey === 'direct') return null;
  if (artifactType === 'base_issue') return null;
  if (variantKey === 'newsstand') return 'Newsstand';
  if (variantKey === 'price-variant' || variantKey === 'price_variant') return 'Price Variant';
  if (variantKey === 'canadian-price-variant') return 'Canadian Price Variant';
  if (variantKey === 'uk-price-variant') return 'UK Price Variant';
  if (variantKey === 'whitman') return 'Whitman';
  if (variantKey === 'mark-jewelers') return 'Mark Jewelers Insert';
  if (/^1:\d+/.test(variantKey)) return `Incentive ${variantKey}`;
  if (variantKey.includes('foil')) return 'Foil Variant';
  if (variantKey.includes('blank')) return 'Blank Variant';
  if (variantKey.includes('sketch')) return 'Sketch Variant';
  if (variantKey.includes('virgin')) return 'Virgin Variant';
  if (variantKey.includes('convention')) return 'Convention Variant';
  return null;
}

const LIQUIDITY_TIER_COLOR: Record<string, string> = {
  Deep: '#4ade80', Active: '#a3e635', Thin: '#fbbf24', Dormant: '#f87171',
};

const TIER_LABELS = ['Equilibrium', 'Surface Tremor', 'Fault Tension', 'Structural Shear', 'Seismic Event', 'Regional Collapse', 'Systemic Crisis'];
const TIER_COLORS = ['#4ade80', '#86efac', '#fde68a', '#f59e0b', '#fb923c', '#f87171', '#dc2626'];
const TIER_DESCS = [
  'Market operating within normal parameters. No intervention threshold crossed. Titan overseers on standby.',
  'Mild stress detected. A minor corrective measure applied to restore orderly flow. Short overlay, low scar risk.',
  'Sustained directional pressure crossing T2 fault threshold. Structural support deployed to arrest drift and prevent escalation.',
  'Deep fault lines forming across multiple desks. Coordinated multi-vector intervention initiated. Scar tissue likely.',
  'Major market rupture. Emergency liquidity injection and spread compression activated. Permanent scar expected.',
  'Systemic failure in progress. Maximum intervention force applied by all available desks. Constitutional review open.',
  'Total market failure. Constitutional Titan overseers directly engaged. Market character permanently altered.',
];
const INTERVENTION_TYPE_DESCS: Record<string, string> = {
  MINOR_STABILIZATION: 'Targeted liquidity injection and light spread compression. Minimum footprint intervention.',
  STRUCTURAL_SUPPORT: 'Multi-vector operation — price floor anchoring combined with volatility suppression across affected grades.',
  MAJOR_INTERVENTION: 'Full desk mobilization. Spread forced to zero. Drawdown halted by coordinated decree.',
  EMERGENCY_HALT: 'Trading suspended across affected lanes. All open positions frozen pending constitutional review.',
  TITAN_OVERRIDE: 'Direct Titan-level command. Overrides all existing desk orders. Consequences are permanent.',
};

function TitanEventCard({ ev, color }: { ev: { tier: number; type: string; tick: number; drawdown: number; overlayDuration: number; stressIndex: number }; color: string }) {
  const [open, setOpen] = useState(false);
  const ddPct = Math.min(100, Math.abs(ev.drawdown) * 200);
  const typeDesc = INTERVENTION_TYPE_DESCS[ev.type] || 'Intervention applied. Refer to event log for details.';
  return (
    <div
      className="rounded px-2.5 py-1.5 cursor-pointer select-none"
      style={{ backgroundColor: open ? `${color}12` : `${color}07`, border: `1px solid ${open ? color + '55' : color + '22'}`, transition: 'all 150ms ease' }}
      onClick={() => setOpen(o => !o)}
    >
      <div className="flex items-center gap-3">
        <div className="text-[10px] shrink-0 tabular-nums" style={{ color, fontFamily: 'monospace' }}>T{ev.tier}</div>
        <div className="flex-1 min-w-0">
          <div className="text-[9px]" style={{ color: 'rgba(255,255,255,0.5)' }}>{TIER_LABELS[ev.tier] || ev.type}</div>
          <div className="text-[9px]" style={{ color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>
            tick #{ev.tick.toLocaleString()} · dd {(ev.drawdown * 100).toFixed(1)}% · {ev.overlayDuration}t overlay
          </div>
        </div>
        <span className="text-[8px] px-1 rounded shrink-0" style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.76)', fontFamily: 'monospace' }}>{open ? '▲' : '▼'}</span>
      </div>
      {/* drawdown severity bar */}
      <div className="mt-1.5 relative h-0.5 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}>
        <div className="absolute top-0 left-0 bottom-0 rounded-full" style={{ width: `${ddPct}%`, backgroundColor: color, opacity: 0.6 }} />
      </div>
      {open && (
        <div className="mt-2 pt-2 flex flex-col gap-1.5" style={{ borderTop: `1px solid ${color}20` }}>
          <p className="text-[9px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.5)' }}>
            <span style={{ color, fontFamily: 'monospace' }}>T{ev.tier} · {TIER_LABELS[ev.tier]}</span> — {TIER_DESCS[ev.tier]}
          </p>
          <p className="text-[9px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.62)' }}>
            <span style={{ color: 'rgba(255,255,255,0.70)' }}>{ev.type.replace(/_/g, ' ')}</span> — {typeDesc}
          </p>
          <div className="flex gap-3 mt-0.5">
            <span className="text-[8px]" style={{ color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>stress idx {ev.stressIndex.toFixed(3)}</span>
            <span className="text-[8px]" style={{ color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>overlay {ev.overlayDuration}t</span>
          </div>
        </div>
      )}
    </div>
  );
}

function SparklineStrip({ points, eraColor }: { points: { date: string; priceCents: number }[]; eraColor: string }) {
  if (points.length < 2) return null;
  const W = 480, H = 56;
  const PAD = 4;
  const prices = points.map(p => p.priceCents);
  const minP = Math.min(...prices), maxP = Math.max(...prices);
  const range = maxP - minP || 1;
  const xs = points.map((_, i) => (i / (points.length - 1)) * W);
  const ys = prices.map(p => H - PAD - ((p - minP) / range) * (H - PAD * 2));
  const linePath = 'M' + xs.map((x, i) => `${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' L');
  const areaPath = `M${xs[0].toFixed(1)},${H} ` + xs.map((x, i) => `L${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ') + ` L${xs[xs.length - 1].toFixed(1)},${H} Z`;
  const midY = H - PAD - ((((maxP + minP) / 2) - minP) / range) * (H - PAD * 2);
  const minIdx = prices.indexOf(minP);
  const maxIdx = prices.indexOf(maxP);
  const lastX = xs[xs.length - 1], lastY = ys[ys.length - 1];
  const isUp = prices[prices.length - 1] >= prices[0];
  const lineColor = isUp ? eraColor : '#e05555';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" style={{ display: 'block' }}>
      <defs>
        <linearGradient id="spark-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lineColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={lineColor} stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="spark-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={lineColor} stopOpacity="0.4" />
          <stop offset="100%" stopColor={lineColor} stopOpacity="1" />
        </linearGradient>
        <filter id="spark-glow" x="-20%" y="-80%" width="140%" height="260%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {/* mid-price gridline */}
      <line x1="0" y1={midY.toFixed(1)} x2={W} y2={midY.toFixed(1)} stroke="rgba(255,255,255,0.04)" strokeWidth="1" strokeDasharray="3 4" />
      {/* area fill */}
      <path d={areaPath} fill="url(#spark-area)" />
      {/* glow layer */}
      <path d={linePath} fill="none" stroke={lineColor} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" opacity="0.25" filter="url(#spark-glow)" />
      {/* main line */}
      <path d={linePath} fill="none" stroke={lineColor} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" opacity="0.9" />
      {/* min dot — amber */}
      <circle cx={xs[minIdx].toFixed(1)} cy={ys[minIdx].toFixed(1)} r="2.5" fill="#d4a04a" opacity="0.9" />
      {/* max dot — era color */}
      <circle cx={xs[maxIdx].toFixed(1)} cy={ys[maxIdx].toFixed(1)} r="2.5" fill={lineColor} opacity="0.95" />
      {/* terminal dot with glow ring */}
      <circle cx={lastX} cy={lastY} r="4" fill={lineColor} opacity="0.12" />
      <circle cx={lastX} cy={lastY} r="2.2" fill={lineColor} opacity="1" />
    </svg>
  );
}

// ── Grade color palette (RAW → 10.0) ────────────────────────────────────────
const GRADE_PIE_COLORS: Record<string, string> = {
  'RAW': '#475569',
  '4.0': '#6b7280', '4.5': '#6b7280',
  '5.0': '#7c8ea0', '5.5': '#7c8ea0',
  '6.0': '#64748b', '6.5': '#64748b',
  '7.0': '#7ea8c4', '7.5': '#7ea8c4',
  '8.0': '#38bdf8', '8.5': '#38bdf8',
  '9.0': '#22d3ee', '9.2': '#22d3ee',
  '9.4': '#818cf8', '9.6': '#8b5cf6',
  '9.8': '#a78bfa', '9.9': '#f59e0b', '10.0': '#fde68a',
};
const gradeColor = (g: string) => GRADE_PIE_COLORS[g] ?? '#475569';

function DoomsdayClock({ totalEvents, highestTier }: { totalEvents: number; highestTier: number }) {
  const pct = Math.min(1, highestTier / 6);
  const color = pct === 0 ? 'rgba(255,255,255,0.1)'
    : pct < 0.34 ? '#4ade80'
    : pct < 0.67 ? '#f59e0b'
    : '#f87171';
  const r = 26;
  const cx = 34, cy = 34;
  const circ = 2 * Math.PI * r;
  const dash = `${pct * circ} ${circ}`;

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="68" height="68" viewBox="0 0 68 68">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="5" />
        {pct > 0 && (
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth="5"
            strokeDasharray={dash} strokeLinecap="round"
            transform={`rotate(-90 ${cx} ${cy})`} opacity="0.85"
            style={{ filter: pct > 0.66 ? `drop-shadow(0 0 4px ${color}80)` : 'none' }}
          />
        )}
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize="16" fill="#fff"
          fontFamily="monospace" fontWeight="500" style={{ dominantBaseline: 'middle' }}>
          {totalEvents}
        </text>
        <text x={cx} y={cy + 12} textAnchor="middle" fontSize="7"
          fill="rgba(255,255,255,0.3)" fontFamily="monospace" letterSpacing="1">
          {totalEvents === 0 ? 'CLEAR' : `T${highestTier}`}
        </text>
      </svg>
      <span className="text-[7px] uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.2)' }}>
        Interventions
      </span>
    </div>
  );
}

function ScarMetricCard({
  label, value, accent, gaugeValue, gaugeMin, gaugeMax, unit, description, linkedTick,
}: {
  label: string; value: string; accent: string; gaugeValue: number;
  gaugeMin: number; gaugeMax: number; unit: string; description: string; linkedTick?: number;
}) {
  const [open, setOpen] = useState(false);
  const range = gaugeMax - gaugeMin;
  const zeroPct = range > 0 ? ((0 - gaugeMin) / range) * 100 : 50;
  const valPct  = range > 0 ? Math.min(100, Math.max(0, ((gaugeValue - gaugeMin) / range) * 100)) : 50;
  const left  = Math.min(zeroPct, valPct);
  const width = Math.abs(valPct - zeroPct);

  return (
    <div
      className="rounded px-2.5 py-2 cursor-pointer select-none transition-all"
      style={{ backgroundColor: open ? `${accent}10` : `${accent}06`, border: `1px solid ${open ? accent : accent + '25'}`, transition: 'all 150ms ease' }}
      onClick={() => setOpen(o => !o)}
    >
      {/* Header row */}
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.62)' }}>{label}</span>
          <span className="text-[8px] px-1 rounded" style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.76)', fontFamily: 'monospace' }}>{open ? '▲' : '▼'}</span>
        </div>
        <span className="text-[12px]" style={{ color: accent, fontFamily: 'monospace', fontWeight: 500 }}>{value}</span>
      </div>

      {/* Direction gauge */}
      <div className="relative h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}>
        {/* Zero line marker */}
        <div className="absolute top-0 bottom-0 w-px" style={{ left: `${zeroPct}%`, backgroundColor: 'rgba(255,255,255,0.2)', zIndex: 2 }} />
        {/* Fill bar */}
        <div className="absolute top-0 bottom-0 rounded-full" style={{ left: `${left}%`, width: `${Math.max(1, width)}%`, backgroundColor: accent, opacity: 0.75 }} />
      </div>
      <div className="flex justify-between mt-0.5">
        <span className="text-[7px]" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>{gaugeMin}{unit}</span>
        <span className="text-[7px]" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>0</span>
        <span className="text-[7px]" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>+{gaugeMax}{unit}</span>
      </div>

      {/* Expanded info panel */}
      {open && (
        <div className="mt-2 pt-2" style={{ borderTop: `1px solid ${accent}20` }}>
          <p className="text-[9px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.70)' }}>{description}</p>
          {linkedTick != null && (
            <p className="text-[8px] mt-1.5" style={{ color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>
              Origin: Titan event at tick #{linkedTick.toLocaleString()}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function TemporalMemoryPanel({ mem, eraColors, gradeLattice, priceHistory }: {
  mem: TemporalMemory;
  eraColors: ReturnType<typeof getEraColors>;
  gradeLattice: GradePrice[];
  priceHistory: HistoryEntry[];
}) {
  const { lifetimeStats: ls, titanHistory: th, scarTissue: sc, timelineStrip } = mem;

  // ── Pie chart data derived from actual grade prices ──────────────────────
  const GRADE_ORDER_PIE = ['RAW','4.0','4.5','5.0','5.5','6.0','6.5','7.0','7.5','8.0','8.5','9.0','9.2','9.4','9.6','9.8'];
  const sortedLattice = useMemo(() =>
    [...gradeLattice]
      .filter(g => GRADE_ORDER_PIE.includes(g.grade))
      .sort((a, b) => GRADE_ORDER_PIE.indexOf(a.grade) - GRADE_ORDER_PIE.indexOf(b.grade)),
  [gradeLattice]);

  // Build observation count map from price history (grade → # of price observations)
  // Used as fallback volume signal when PriceCharting salesVolume is null
  const gradeObsMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const entry of (priceHistory || [])) {
      map[entry.grade] = (map[entry.grade] || 0) + 1;
    }
    return map;
  }, [priceHistory]);

  // Vol Baseline pie — real PriceCharting salesVolume first, fall back to priceHistory obs count
  const usingRealVolume = sortedLattice.some(g => (g.salesVolume ?? 0) > 0);
  const volPieData = useMemo(() => {
    return sortedLattice
      .map(g => {
        const vol = (g.salesVolume ?? 0) > 0
          ? g.salesVolume as number
          : (gradeObsMap[g.grade] || 0);
        return { name: g.grade, value: vol };
      })
      .filter(g => g.value > 0);
  }, [sortedLattice, gradeObsMap]);

  // Elasticity pie — price as fraction of total (how price weight distributes across grades)
  const elasticityPieData = useMemo(() =>
    sortedLattice
      .filter(g => g.priceCents > 0)
      .map(g => ({ name: g.grade, value: g.priceCents })),
  [sortedLattice]);

  // Spread Adj pie — dollar cost of scar spread per grade (price × |spreadAdj|, or price if no scar)
  const spreadMult = sc.hasScar ? Math.abs(sc.spreadAdj) : 0.001;
  const spreadPieData = useMemo(() =>
    sortedLattice
      .filter(g => g.priceCents > 0)
      .map(g => ({ name: g.grade, value: Math.round(g.priceCents * spreadMult * 100) / 100 || g.priceCents })),
  [sortedLattice, spreadMult]);

  const statCell = (label: string, value: string, sub?: string, accent?: string) => (
    <div key={label} className="flex flex-col gap-0.5">
      <div className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.3)' }}>{label}</div>
      <div className="text-[13px]" style={{ color: accent || 'rgba(255,255,255,0.75)', fontFamily: 'monospace' }}>{value}</div>
      {sub && <div className="text-[9px]" style={{ color: 'rgba(255,255,255,0.3)' }}>{sub}</div>}
    </div>
  );

  return (
    <Panel title="Temporal Memory" icon={<Clock className="w-3.5 h-3.5" />} eraColors={eraColors}>
      <div className="flex flex-col gap-4">

        {/* DOOMSDAY CLOCK — intervention severity at a glance */}
        <div className="flex items-center gap-4 pb-3" style={{ borderBottom: `1px solid ${eraColors.border}12` }}>
          <DoomsdayClock totalEvents={th.totalEvents} highestTier={th.highestTier} />
          <div className="flex flex-col gap-1.5 flex-1">
            <div className="text-[9px] uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.48)' }}>Market Intervention Record</div>
            {th.totalEvents === 0 ? (
              <div className="text-[10px]" style={{ color: 'rgba(255,255,255,0.62)', fontFamily: 'monospace' }}>
                No titan interventions on record. Market physics at baseline.
              </div>
            ) : (
              <div className="flex gap-4 flex-wrap">
                {[
                  { label: 'Events', val: th.totalEvents.toString() },
                  { label: 'Peak Tier', val: `T${th.highestTier} · ${TIER_LABELS[th.highestTier] || '—'}`, accent: TIER_COLORS[th.highestTier] },
                  { label: 'Last', val: th.mostRecentTick != null ? `Tick #${th.mostRecentTick.toLocaleString()}` : '—' },
                ].map(({ label, val, accent }) => (
                  <div key={label} className="flex flex-col gap-0.5">
                    <div className="text-[8px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.76)' }}>{label}</div>
                    <div className="text-[11px]" style={{ color: accent || 'rgba(255,255,255,0.6)', fontFamily: 'monospace' }}>{val}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* LIFETIME STATS GRID */}
        {ls ? (
          <div>
            <div className="text-[9px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.48)' }}>Lifetime Archive · CGC 9.8 Universal</div>
            <div className="grid grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-3 pb-3" style={{ borderBottom: `1px solid ${eraColors.border}15` }}>
              {statCell('All-Time High', fmt(ls.allTimeHighCents))}
              {statCell('All-Time Low', fmt(ls.allTimeLowCents))}
              {statCell('Max Drawdown', `−${ls.maxDrawdownPct.toFixed(1)}%`, 'peak-to-trough', ls.maxDrawdownPct > 30 ? '#f87171' : ls.maxDrawdownPct > 15 ? '#f59e0b' : '#86efac')}
              {statCell('Lifetime Vol', `${(ls.lifetimeCv * 100).toFixed(1)}%`, 'coefficient of variation')}
              {statCell('Avg Recovery', ls.avgRecoveryPoints != null ? `${ls.avgRecoveryPoints} obs` : '—', 'from −20% trough')}
              {statCell('Data Span', ls.dataSpanDays > 365 ? `${(ls.dataSpanDays / 365).toFixed(1)}y` : `${ls.dataSpanDays}d`, `${ls.pricePoints.toLocaleString()} observations`)}
            </div>
          </div>
        ) : (
          <div className="text-[10px] py-2" style={{ color: 'rgba(255,255,255,0.76)' }}>No 9.8 price history on record.</div>
        )}

        {/* TIMELINE STRIP */}
        {timelineStrip.length >= 2 && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.48)' }}>Price Timeline · Full History</span>
              {ls && (
                <span className="text-[9px]" style={{ color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>
                  {fmtDate(ls.firstObservation)} → {fmtDate(ls.lastObservation)}
                </span>
              )}
            </div>
            <div className="rounded overflow-hidden" style={{ backgroundColor: `${eraColors.border}07`, border: `1px solid ${eraColors.border}15`, padding: '4px 6px' }}>
              <SparklineStrip points={timelineStrip} eraColor={eraColors.border} />
            </div>
          </div>
        )}

        {/* GRADE DISTRIBUTION PIES — tied to vol / elasticity / spread */}
        {sortedLattice.length > 0 && (
          <div className="pt-1">
            <div className="text-[9px] uppercase tracking-widest mb-3" style={{ color: 'rgba(255,255,255,0.48)' }}>
              Grade Distribution · Scar Physics by Grade
            </div>
            <div className="grid grid-cols-3 gap-3">

              {/* Pie 1: Vol Baseline — where trading volume lives by grade */}
              <div>
                <div className="text-[8px] uppercase tracking-widest mb-1 text-center" style={{ color: 'rgba(255,255,255,0.2)' }}>Vol Baseline</div>
                <div className="text-[7px] text-center mb-1" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>
                  {sc.hasScar ? `+${(sc.volAdjustment * 100).toFixed(3)}%` : 'baseline'}
                </div>
                {volPieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={110}>
                    <PieChart>
                      <Pie data={volPieData} cx="50%" cy="50%" innerRadius={28} outerRadius={46}
                        dataKey="value" strokeWidth={0}>
                        {volPieData.map((entry) => (
                          <Cell key={entry.name} fill={gradeColor(entry.name)} opacity={0.85} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        contentStyle={{ backgroundColor: '#0a0f1a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '4px', fontSize: '10px', color: '#fff', fontFamily: 'monospace', padding: '4px 8px' }}
                        formatter={(val: number, _: string, props: any) => [
                          usingRealVolume ? `${val} sales` : `${val} obs`,
                          `CGC ${props.payload.name}`
                        ]}
                        itemStyle={{ color: '#fff' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[110px] flex items-center justify-center text-[8px]" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>no volume data</div>
                )}
                <div className="text-[7px] text-center mt-1" style={{ color: 'rgba(255,255,255,0.2)' }}>
                  {usingRealVolume ? 'sales by grade' : 'price obs by grade'}
                </div>
              </div>

              {/* Pie 2: Elasticity — price weight distribution across grades */}
              <div>
                <div className="text-[8px] uppercase tracking-widest mb-1 text-center" style={{ color: 'rgba(255,255,255,0.2)' }}>Elasticity</div>
                <div className="text-[7px] text-center mb-1" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>
                  {sc.hasScar ? (sc.elasticityAdj > 0 ? `+${sc.elasticityAdj.toFixed(4)}` : sc.elasticityAdj.toFixed(4)) : 'baseline'}
                </div>
                {elasticityPieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={110}>
                    <PieChart>
                      <Pie data={elasticityPieData} cx="50%" cy="50%" innerRadius={28} outerRadius={46}
                        dataKey="value" strokeWidth={0}>
                        {elasticityPieData.map((entry) => (
                          <Cell key={entry.name} fill={gradeColor(entry.name)} opacity={0.85} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        contentStyle={{ backgroundColor: '#0a0f1a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '4px', fontSize: '10px', color: '#fff', fontFamily: 'monospace', padding: '4px 8px' }}
                        formatter={(val: number, _: string, props: any) => [fmt(val), `CGC ${props.payload.name}`]}
                        itemStyle={{ color: '#fff' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[110px] flex items-center justify-center text-[8px]" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>no price data</div>
                )}
                <div className="text-[7px] text-center mt-1" style={{ color: 'rgba(255,255,255,0.2)' }}>price weight by grade</div>
              </div>

              {/* Pie 3: Spread Adj — dollar spread exposure by grade */}
              <div>
                <div className="text-[8px] uppercase tracking-widest mb-1 text-center" style={{ color: 'rgba(255,255,255,0.2)' }}>Spread Adj</div>
                <div className="text-[7px] text-center mb-1" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>
                  {sc.hasScar ? (sc.spreadAdj > 0 ? `+${(sc.spreadAdj * 10000).toFixed(0)} bps` : `${(sc.spreadAdj * 10000).toFixed(0)} bps`) : 'baseline'}
                </div>
                {spreadPieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={110}>
                    <PieChart>
                      <Pie data={spreadPieData} cx="50%" cy="50%" innerRadius={28} outerRadius={46}
                        dataKey="value" strokeWidth={0}>
                        {spreadPieData.map((entry) => (
                          <Cell key={entry.name} fill={gradeColor(entry.name)} opacity={0.85} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        contentStyle={{ backgroundColor: '#0a0f1a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '4px', fontSize: '10px', color: '#fff', fontFamily: 'monospace', padding: '4px 8px' }}
                        formatter={(val: number, _: string, props: any) => [sc.hasScar ? `${(val / 100).toFixed(4)} spread cost` : fmt(val), `CGC ${props.payload.name}`]}
                        itemStyle={{ color: '#fff' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[110px] flex items-center justify-center text-[8px]" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>no data</div>
                )}
                <div className="text-[7px] text-center mt-1" style={{ color: 'rgba(255,255,255,0.2)' }}>spread exposure by grade</div>
              </div>

            </div>
            {/* Grade color legend */}
            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
              {sortedLattice.map(g => (
                <div key={g.grade} className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: gradeColor(g.grade) }} />
                  <span className="text-[7px]" style={{ color: 'rgba(255,255,255,0.76)', fontFamily: 'monospace' }}>{g.grade}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TITAN HISTORY + SCAR TISSUE — side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* TITAN HISTORY */}
          <div>
            <div className="text-[9px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.48)' }}>Market Titan History</div>
            {th.totalEvents === 0 ? (
              <div className="rounded px-3 py-2.5" style={{ backgroundColor: 'rgba(74,222,128,0.04)', border: '1px solid rgba(74,222,128,0.12)' }}>
                <div className="text-[10px]" style={{ color: 'rgba(255,255,255,0.5)', fontFamily: 'monospace' }}>No interventions on record.</div>
                <div className="text-[9px] mt-0.5" style={{ color: 'rgba(255,255,255,0.76)' }}>No intervention recorded during observation window.</div>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <div className="flex gap-4 mb-1">
                  {[
                    { label: 'Interventions', val: th.totalEvents.toString() },
                    { label: 'Highest Tier', val: `T${th.highestTier} · ${TIER_LABELS[th.highestTier] || '—'}`, accent: TIER_COLORS[th.highestTier] },
                    { label: 'Last Tick', val: th.mostRecentTick != null ? `#${th.mostRecentTick.toLocaleString()}` : '—' },
                  ].map(({ label, val, accent }) => (
                    <div key={label} className="flex flex-col gap-0.5">
                      <div className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.3)' }}>{label}</div>
                      <div className="text-[11px]" style={{ color: accent || 'rgba(255,255,255,0.7)', fontFamily: 'monospace' }}>{val}</div>
                    </div>
                  ))}
                </div>
                {[...th.events].slice(-3).reverse().map((ev, i) => (
                  <TitanEventCard key={i} ev={ev} color={TIER_COLORS[ev.tier]} />
                ))}
              </div>
            )}
          </div>

          {/* SCAR TISSUE */}
          <div>
            <div className="text-[9px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.48)' }}>Scar Tissue · Permanent Market Memory</div>
            {!sc.hasScar ? (
              <div className="rounded px-3 py-2.5" style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)' }}>
                <div className="text-[10px]" style={{ color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace' }}>Scar Tissue: None</div>
                <div className="text-[9px] mt-0.5" style={{ color: 'rgba(255,255,255,0.2)' }}>No titan interventions recorded. Vol, elasticity & spread are at baseline.</div>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <ScarMetricCard
                  label="Vol Baseline"
                  value={sc.volAdjustment > 0 ? `+${(sc.volAdjustment * 100).toFixed(3)}%` : `${(sc.volAdjustment * 100).toFixed(3)}%`}
                  accent={sc.volAdjustment > 0 ? '#f87171' : '#4ade80'}
                  gaugeValue={sc.volAdjustment * 100}
                  gaugeMin={-5}
                  gaugeMax={5}
                  unit="%"
                  description="Permanent volatility floor adjustment applied to this equity's market physics. Positive values mean each tick carries more price variance — execution becomes less predictable and realized slippage increases. This modifier does not decay. It is the permanent residue of a Titan intervention event."
                  linkedTick={th.events.at(-1)?.tick}
                />
                <ScarMetricCard
                  label="Elasticity Residue"
                  value={sc.elasticityAdj > 0 ? `+${sc.elasticityAdj.toFixed(4)}` : `${sc.elasticityAdj.toFixed(4)}`}
                  accent={sc.elasticityAdj < 0 ? '#f87171' : '#fde68a'}
                  gaugeValue={sc.elasticityAdj}
                  gaugeMin={-0.5}
                  gaugeMax={0.5}
                  unit=""
                  description="Permanent price elasticity modifier. Negative values mean this market responds less forcefully to demand pressure — buyers move the price less per unit purchased. Positive values indicate heightened price sensitivity. Elasticity scars make large-block trades harder to execute without slippage."
                  linkedTick={th.events.at(-1)?.tick}
                />
                <ScarMetricCard
                  label="Spread Adj"
                  value={sc.spreadAdj > 0 ? `+${(sc.spreadAdj * 10000).toFixed(0)} bps` : `${(sc.spreadAdj * 10000).toFixed(0)} bps`}
                  accent={sc.spreadAdj > 0 ? '#f87171' : '#4ade80'}
                  gaugeValue={sc.spreadAdj * 10000}
                  gaugeMin={-100}
                  gaugeMax={100}
                  unit=" bps"
                  description="Permanent bid-ask spread penalty applied to all transactions on this equity. Every basis point (0.01%) adds round-trip friction. A +50 bps scar means every buy and sell costs an additional 0.50% in spread — compounding against short-horizon strategies. This is the market's permanent memory of liquidity stress."
                  linkedTick={th.events.at(-1)?.tick}
                />
              </div>
            )}
          </div>
        </div>

      </div>
    </Panel>
  );
}


function ContinuityRecordPanel({ data, eraColors }: {
  data: ArcData;
  eraColors: ReturnType<typeof getEraColors>;
}) {
  const CR = '#8fadc7';
  const [showRevisionHistory, setShowRevisionHistory] = useState(false);
  const { primaryArc: pa, secondaryArcs, totalArcs } = data;

  const arcTypeLabel = (t: string) => t.toUpperCase();

  const fmtDrawdown = (v: number) => {
    const sign = v <= 0 ? '' : '+';
    return `${sign}${v.toFixed(1)}%`;
  };

  return (
    <>
      <style>{`
        @keyframes cr-fadein { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
      <div className="rounded-lg overflow-hidden" style={{
        border: `1px solid ${CR}1a`,
        backgroundColor: 'rgba(143,173,199,0.009)',
        boxShadow: `0 0 24px rgba(143,173,199,0.028)`,
        animation: 'cr-fadein 140ms ease-out both',
      }}>

        {/* Header */}
        <div className="px-4 py-2 flex items-center gap-2" style={{
          backgroundColor: `${CR}08`,
          borderBottom: `1px solid ${CR}13`,
        }}>
          <MapIcon className="w-3.5 h-3.5" style={{ color: CR, opacity: 0.85 }} />
          <span className="text-[10px] font-semibold flex-1" style={{ color: CR, letterSpacing: '0.18em', textTransform: 'uppercase' }}>
            Continuity Record
          </span>
          <span className="text-[8px]" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
            {totalArcs} arc intersection{totalArcs !== 1 ? 's' : ''} · Structural Canon
          </span>
        </div>

        <div className="p-3.5">

          {/* PRIMARY ARC */}
          {pa && (
            <div>
              <div className="mb-1.5" style={{ color: 'rgba(255,255,255,0.42)', fontSize: '8px', letterSpacing: '0.16em', textTransform: 'uppercase' }}>
                Primary Arc
              </div>

              {/* Arc name row */}
              <div className="flex items-baseline justify-between gap-4 mb-1">
                <span style={{ color: (pa.arcStress?.t3PlusEvents ?? 0) > 0 ? 'rgba(255,237,200,0.78)' : 'rgba(255,255,255,0.78)', fontFamily: 'monospace', fontSize: '15px', letterSpacing: '0.10em', lineHeight: 1 }}>
                  {pa.name}
                </span>
                <span style={{ color: CR, fontFamily: 'monospace', fontSize: '10px', flexShrink: 0, opacity: 0.88 }}>
                  Part {pa.partNumber} of {pa.issueCount}
                </span>
              </div>

              {/* Arc classification row */}
              <div className="mb-2" style={{ color: 'rgba(255,255,255,0.54)', fontFamily: 'monospace', fontSize: '9px', letterSpacing: '0.08em' }}>
                <span style={{ textTransform: 'uppercase', letterSpacing: '0.12em' }}>{pa.arcType}</span>
                <span style={{ color: 'rgba(255,255,255,0.38)' }}> · </span>
                {pa.publisher}
                <span style={{ color: 'rgba(255,255,255,0.38)' }}> · </span>
                {pa.era}
              </div>

              {/* Issue span */}
              <div className="mb-2" style={{ color: 'rgba(255,255,255,0.42)', fontFamily: 'monospace', fontSize: '8px' }}>
                {pa.startIssueKey} → {pa.endIssueKey}
              </div>

              {/* Significance bar */}
              <div className="flex items-center gap-3 mb-2">
                <div className="flex-1 rounded-full" style={{ height: '1px', backgroundColor: 'rgba(255,255,255,0.05)' }}>
                  <div className="rounded-full" style={{ height: '1px', width: `${pa.significanceWeight * 100}%`, backgroundColor: CR, opacity: 0.7 }} />
                </div>
                <span style={{ color: CR, fontFamily: 'monospace', fontSize: '9px', flexShrink: 0, opacity: 0.7 }}>
                  {pa.significanceWeight.toFixed(3)} weight
                </span>
              </div>

              {/* Canon Index — universe-normalised structural rank */}
              {pa.arcRanking && (
                <>
                  <style>{`
                    .ct-wrap { position: relative; display: inline-block; cursor: default; }
                    .ct-tip {
                      position: absolute; bottom: calc(100% + 5px); left: 0;
                      opacity: 0; pointer-events: none;
                      transition: opacity 90ms ease 180ms;
                      white-space: nowrap;
                      background: rgba(14,18,24,0.97);
                      border: 1px solid rgba(255,255,255,0.07);
                      padding: 3px 8px;
                      font-family: monospace; font-size: 9px;
                      color: rgba(255,255,255,0.38);
                      letter-spacing: 0.07em;
                      z-index: 50;
                    }
                    .ct-wrap:hover .ct-tip { opacity: 1; }
                  `}</style>
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '8px', marginTop: '8px', marginBottom: '10px' }}>
                    <div style={{ color: 'rgba(255,255,255,0.42)', fontSize: '8px', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '5px' }}>
                      Canon Index
                    </div>
                    <div className="flex flex-col" style={{ gap: '3px' }}>
                      <div className="flex items-baseline" style={{ gap: '6px' }}>
                        <span style={{ color: `${CR}50`, fontSize: '9px', lineHeight: 1 }}>·</span>
                        <span style={{ fontFamily: 'monospace', fontSize: '9px' }}>
                          <span style={{ color: 'rgba(255,255,255,0.48)' }}>Structural Rank: </span>
                          <span style={{ color: 'rgba(255,255,255,0.76)' }}>{pa.arcRanking.structuralRank} of {pa.arcRanking.totalArcs}</span>
                        </span>
                      </div>
                      <div className="flex items-baseline" style={{ gap: '6px' }}>
                        <span style={{ color: `${CR}50`, fontSize: '9px', lineHeight: 1 }}>·</span>
                        <span style={{ fontFamily: 'monospace', fontSize: '9px' }}>
                          <span style={{ color: 'rgba(255,255,255,0.48)' }}>Canon Tier: </span>
                          <span className="ct-wrap" style={{ color: pa.arcRanking.canonTier === 'S' ? `${CR}ee` : pa.arcRanking.canonTier === 'A' ? `${CR}bb` : 'rgba(255,255,255,0.48)' }}>
                            {pa.arcRanking.canonTier}
                            {pa.arcRanking.structuralPosition && (
                              <span className="ct-tip">
                                {pa.arcRanking.structuralPosition} · distribution position
                              </span>
                            )}
                          </span>
                        </span>
                      </div>
                      <div className="flex items-baseline" style={{ gap: '6px' }}>
                        <span style={{ color: `${CR}50`, fontSize: '9px', lineHeight: 1 }}>·</span>
                        <span style={{ fontFamily: 'monospace', fontSize: '9px' }}>
                          <span style={{ color: 'rgba(255,255,255,0.48)' }}>Resilience Quartile: </span>
                          <span style={{ color: 'rgba(255,255,255,0.48)' }}>{pa.arcRanking.resilienceQuartile}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Canon Revision Log — sparse structural chronicle */}
              {pa.arcRanking && pa.revisionLog && pa.revisionLog.length > 0 && (() => {
                const latest = pa.revisionLog[0];
                const deltaAsi = latest.delta_asi ? parseFloat(latest.delta_asi) : null;
                const deltaStr = deltaAsi !== null
                  ? (deltaAsi >= 0 ? `+${deltaAsi.toFixed(3)}` : deltaAsi.toFixed(3))
                  : null;
                const tierShifted = latest.prev_tier && latest.prev_tier !== latest.new_tier;
                return (
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '8px', marginTop: '8px', marginBottom: '10px' }}>
                    <div className="flex items-center justify-between" style={{ marginBottom: '5px' }}>
                      <div style={{ color: 'rgba(255,255,255,0.42)', fontSize: '8px', letterSpacing: '0.14em', textTransform: 'uppercase' }}>
                        Canon Revision Log
                      </div>
                      <button
                        onClick={() => setShowRevisionHistory(v => !v)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: `${CR}60`, fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.08em', padding: 0 }}
                      >
                        {showRevisionHistory ? 'collapse' : 'view history'}
                      </button>
                    </div>
                    <div style={{ fontFamily: 'monospace', fontSize: '9px', lineHeight: 1.6 }}>
                      <div style={{ color: 'rgba(255,255,255,0.58)' }}>
                        Last structural shift: <span style={{ color: 'rgba(255,255,255,0.74)' }}>Tick {latest.tick_number}</span>
                      </div>
                      {tierShifted && (
                        <div style={{ color: 'rgba(255,255,255,0.58)' }}>
                          Tier <span style={{ color: 'rgba(255,255,255,0.44)' }}>{latest.prev_tier}</span>
                          {' → '}
                          <span style={{ color: latest.new_tier === 'S' ? `${CR}ee` : latest.new_tier === 'A' ? `${CR}bb` : 'rgba(255,255,255,0.52)' }}>
                            {latest.new_tier}
                          </span>
                        </div>
                      )}
                      {deltaStr && (
                        <div style={{ color: 'rgba(255,255,255,0.58)' }}>
                          Δ ASI <span style={{ color: deltaAsi! >= 0 ? `${CR}99` : 'rgba(200,100,100,0.7)' }}>{deltaStr}</span>
                        </div>
                      )}
                    </div>
                    {showRevisionHistory && (
                      <div style={{ marginTop: '8px', borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '6px' }}>
                        {pa.revisionLog.map((entry, i) => (
                          <div key={i} className="flex items-baseline justify-between" style={{ fontFamily: 'monospace', fontSize: '8px', color: 'rgba(255,255,255,0.76)', lineHeight: 1.7, borderBottom: i < pa.revisionLog!.length - 1 ? '1px solid rgba(255,255,255,0.03)' : 'none', paddingBottom: '1px' }}>
                            <span>Tick {entry.tick_number}</span>
                            <span style={{ color: entry.new_tier === 'S' ? `${CR}cc` : entry.new_tier === 'A' ? `${CR}99` : 'rgba(255,255,255,0.36)' }}>
                              Tier {entry.new_tier}
                            </span>
                            <span style={{ color: 'rgba(255,255,255,0.42)' }}>{parseFloat(entry.new_asi).toFixed(4)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Arc notes — quiet, terminal */}
              {pa.notes && (
                <div className="mb-3" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace', fontSize: '8px', lineHeight: '1.55', maxWidth: '82%' }}>
                  {pa.notes.length > 120 ? pa.notes.slice(0, 120) + '…' : pa.notes}
                </div>
              )}

              {/* STRUCTURAL EXPOSURE + ACTIVE DURATION + RESILIENCE PROFILE */}
              {pa.arcStress && (
                <>
                  {/* Structural Exposure */}
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '10px' }}>
                    <div style={{ color: 'rgba(255,255,255,0.42)', fontSize: '8px', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Structural Exposure
                    </div>
                    {!pa.arcStress.hasTradingHistory ? (
                      <div style={{ fontFamily: 'monospace', fontSize: '9px', color: 'rgba(255,255,255,0.48)', fontStyle: 'italic', lineHeight: 1.5 }}>
                        No sufficient trading history at grade 9.8 to compute stress profile.
                      </div>
                    ) : (
                      <div className="flex flex-col" style={{ gap: '3px' }}>
                        {[
                          { label: 'Max Drawdown', value: fmtDrawdown(pa.arcStress.maxDrawdownPct) },
                          { label: 'Peak Volatility', value: pa.arcStress.peakVolatility.toFixed(3) },
                          { label: 'T3+ Events', value: String(pa.arcStress.t3PlusEvents) },
                          { label: 'Titan Interventions', value: String(pa.arcStress.titanInterventions) },
                        ].map(({ label, value }) => (
                          <div key={label} className="flex items-baseline" style={{ gap: '6px' }}>
                            <span style={{ color: `${CR}50`, fontSize: '9px', lineHeight: 1 }}>·</span>
                            <span style={{ fontFamily: 'monospace', fontSize: '9px' }}>
                              <span style={{ color: 'rgba(255,255,255,0.48)' }}>{label}: </span>
                              <span style={{ color: 'rgba(255,255,255,0.48)' }}>{value}</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* A) Active Duration */}
                  {pa.arcStress.lifespanDays > 0 && (
                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '10px', marginTop: '10px' }}>
                      <div style={{ color: 'rgba(255,255,255,0.42)', fontSize: '8px', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '6px' }}>
                        Active Duration
                      </div>
                      <div className="flex flex-col" style={{ gap: '3px' }}>
                        <div className="flex items-baseline" style={{ gap: '6px' }}>
                          <span style={{ color: `${CR}50`, fontSize: '9px', lineHeight: 1 }}>·</span>
                          <span style={{ fontFamily: 'monospace', fontSize: '9px' }}>
                            <span style={{ color: 'rgba(255,255,255,0.48)' }}>Trading span: </span>
                            <span style={{ color: 'rgba(255,255,255,0.48)' }}>{pa.arcStress.lifespanDays} days</span>
                          </span>
                        </div>
                        {pa.arcStress.marketTimelinePct > 0 && (
                          <div className="flex items-baseline" style={{ gap: '6px' }}>
                            <span style={{ color: `${CR}50`, fontSize: '9px', lineHeight: 1 }}>·</span>
                            <span style={{ fontFamily: 'monospace', fontSize: '9px' }}>
                              <span style={{ color: 'rgba(255,255,255,0.48)' }}>Market timeline: </span>
                              <span style={{ color: 'rgba(255,255,255,0.48)' }}>{pa.arcStress.marketTimelinePct.toFixed(1)}%</span>
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* C) Resilience Profile */}
                  {pa.arcStress.recoveryDays != null && (
                    <div style={{ borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '10px', marginTop: '10px' }}>
                      <div style={{ color: 'rgba(255,255,255,0.42)', fontSize: '8px', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '6px' }}>
                        Resilience Profile
                      </div>
                      <div className="flex flex-col" style={{ gap: '3px' }}>
                        <div className="flex items-baseline" style={{ gap: '6px' }}>
                          <span style={{ color: `${CR}50`, fontSize: '9px', lineHeight: 1 }}>·</span>
                          <span style={{ fontFamily: 'monospace', fontSize: '9px' }}>
                            <span style={{ color: 'rgba(255,255,255,0.48)' }}>
                              {pa.arcStress.isFullyRecovered ? 'Recovered in' : 'Unrecovered —'}
                            </span>
                            {' '}
                            <span style={{ color: 'rgba(255,255,255,0.48)' }}>
                              {pa.arcStress.recoveryDays} days{!pa.arcStress.isFullyRecovered ? ' elapsed' : ''}
                            </span>
                          </span>
                        </div>
                        {pa.arcStress.recoveryVsMedianPct != null && (
                          <div className="flex items-baseline" style={{ gap: '6px' }}>
                            <span style={{ color: `${CR}50`, fontSize: '9px', lineHeight: 1 }}>·</span>
                            <span style={{ fontFamily: 'monospace', fontSize: '9px' }}>
                              {pa.arcStress.recoveryVsMedianPct > 0 ? (
                                <span style={{ color: `${CR}cc` }}>{pa.arcStress.recoveryVsMedianPct}% faster than market baseline</span>
                              ) : pa.arcStress.recoveryVsMedianPct < 0 ? (
                                <span style={{ color: 'rgba(255,255,255,0.62)' }}>{Math.abs(pa.arcStress.recoveryVsMedianPct)}% slower than market baseline</span>
                              ) : (
                                <span style={{ color: 'rgba(255,255,255,0.62)' }}>At market baseline</span>
                              )}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* SECONDARY ARC INTERSECTIONS */}
          {secondaryArcs.length > 0 && (
            <div className="mt-3.5 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
              <div className="mb-1.5" style={{ color: 'rgba(255,255,255,0.42)', fontSize: '8px', letterSpacing: '0.14em', textTransform: 'uppercase' }}>
                Also intersects
              </div>
              <div className="flex flex-col" style={{ gap: '3px' }}>
                {secondaryArcs.map((arc) => (
                  <div key={arc.arcId} className="flex items-baseline" style={{ gap: '6px' }}>
                    <span style={{ color: `${CR}45`, fontSize: '9px', lineHeight: 1 }}>·</span>
                    <span style={{ fontFamily: 'monospace', fontSize: '8px' }}>
                      <span style={{ color: 'rgba(255,255,255,0.66)' }}>{arc.name}</span>
                      <span style={{ color: 'rgba(255,255,255,0.42)' }}>
                        {' — '}{arc.partNumber != null ? `Part ${arc.partNumber} · ` : ''}{arcTypeLabel(arc.arcType)} · {arc.significanceWeight.toFixed(2)}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* No arc data */}
          {!pa && secondaryArcs.length === 0 && (
            <div style={{ color: 'rgba(255,255,255,0.46)', fontFamily: 'monospace', fontSize: '9px' }}>
              No arc placement on record.
            </div>
          )}

        </div>
      </div>
    </>
  );
}

function CulturalArchivePanel({ data, eraColors }: {
  data: CulturalIntelligence;
  eraColors: ReturnType<typeof getEraColors>;
}) {
  const { canonicalSignificance: cs, relatedAnalysis: ra, archiveSlots, narrative } = data;
  const CA = '#d4a04a';

  const sigColor = (label: string) => {
    if (label === 'Landmark Issue') return '#f59e0b';
    if (label === 'High Historical Significance') return '#d97706';
    if (label === 'Notable Historical Artifact') return '#b45309';
    if (label === 'Collector Artifact') return '#6b7280';
    return '#4b5563';
  };

  const sigC = sigColor(cs.significanceLabel);
  const scorePct = Math.round(cs.keyIssueScore * 100);
  const extraFlags = cs.flags.filter(f => f.toLowerCase() !== cs.era.toLowerCase());

  const SLOT_CONFIGS: { key: 'left' | 'center' | 'right'; label: string; isFocal: boolean }[] = [
    { key: 'left', label: 'Series Context', isFocal: false },
    { key: 'center', label: 'Issue Analysis', isFocal: true },
    { key: 'right', label: 'Creator Interview', isFocal: false },
  ];

  return (
    <>
      <style>{`
        @keyframes ca-fadein { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .ca-slot { transition: transform 0.14s ease, box-shadow 0.14s ease; }
        .ca-slot:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,0.45); }
        .ca-play { opacity: 0; transition: opacity 0.14s ease; }
        .ca-slot:hover .ca-play { opacity: 1; }
        .ca-thumb { transition: opacity 0.14s ease; }
        .ca-slot:hover .ca-thumb { opacity: 1 !important; }
      `}</style>

      <div className="rounded-lg overflow-hidden" style={{
        border: `1px solid ${CA}22`,
        backgroundColor: 'rgba(212,160,74,0.014)',
        animation: 'ca-fadein 140ms ease-out both',
      }}>

        {/* ── HEADER ── */}
        <div className="px-4 py-2.5 flex items-center gap-3" style={{
          backgroundColor: `${CA}08`,
          borderBottom: `1px solid ${CA}18`,
        }}>
          <BookOpen className="w-3.5 h-3.5 flex-shrink-0" style={{ color: CA, opacity: 0.85 }} />
          <span className="text-[10px] font-semibold flex-1" style={{ color: CA, letterSpacing: '0.18em', textTransform: 'uppercase' }}>
            Cultural Archive
          </span>
          {ra.culturalDensity ? (
            <div className="flex items-center gap-2">
              <span style={{ color: CA, fontFamily: 'monospace', fontSize: '12px', fontWeight: 500 }}>
                {ra.culturalDensity.cdiPercentile}
              </span>
              <span className="rounded px-1.5 py-0.5" style={{ backgroundColor: `${CA}14`, border: `1px solid ${CA}28`, color: `${CA}bb`, fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                CDI
              </span>
              <span style={{ color: 'rgba(255,255,255,0.42)', fontFamily: 'monospace', fontSize: '8px' }}>
                {ra.culturalDensity.matchCount} source{ra.culturalDensity.matchCount !== 1 ? 's' : ''}
              </span>
            </div>
          ) : (
            <span style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace', fontSize: '8px', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              {cs.publisher} · {cs.era}
            </span>
          )}
        </div>

        {/* ── CANONICAL WEIGHT BAND ── */}
        <div className="px-4 py-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <div className="flex items-start gap-5">

            {/* Score gauge + label */}
            <div className="flex-1 min-w-0">
              <div className="text-[8px] uppercase tracking-wider mb-1.5" style={{ color: 'rgba(255,255,255,0.42)', letterSpacing: '0.16em' }}>
                Canonical Weight
              </div>
              <div className="flex items-baseline gap-3 mb-2">
                <span style={{ color: sigC, fontFamily: 'monospace', fontSize: '14px', letterSpacing: '0.02em' }}>
                  {cs.significanceLabel}
                </span>
                <span style={{ color: sigC, fontFamily: 'monospace', fontSize: '10px', opacity: 0.55 }}>
                  {scorePct}
                </span>
              </div>
              <div className="relative rounded-full overflow-hidden" style={{ height: '6px', backgroundColor: 'rgba(255,255,255,0.06)' }}>
                <div className="absolute top-0 left-0 h-full rounded-full" style={{ width: `${scorePct}%`, backgroundColor: sigC, boxShadow: `0 0 8px ${sigC}80` }} />
              </div>
              {cs.premiumRatio > 1 && (
                <div className="mt-1.5" style={{ color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace', fontSize: '8px' }}>
                  Grade premium {cs.premiumRatio.toFixed(1)}× · raw → 9.8
                </div>
              )}
            </div>

            {/* Badges + flags */}
            <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                <span className="rounded-sm" style={{ backgroundColor: `${cs.eraColor}14`, border: `1px solid ${cs.eraColor}34`, color: cs.eraColor, fontSize: '8px', letterSpacing: '0.12em', textTransform: 'uppercase', padding: '2px 6px', fontWeight: 500 }}>
                  {cs.era}
                </span>
                <span className="rounded-sm" style={{ backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', color: 'rgba(255,255,255,0.76)', fontSize: '8px', letterSpacing: '0.1em', textTransform: 'uppercase', padding: '2px 6px' }}>
                  {cs.publisher}
                </span>
                {cs.isFirstIssue && (
                  <span className="rounded-sm" style={{ backgroundColor: `${CA}10`, border: `1px solid ${CA}28`, color: CA, fontSize: '8px', letterSpacing: '0.12em', textTransform: 'uppercase', padding: '2px 6px', fontWeight: 500 }}>
                    #1
                  </span>
                )}
              </div>
              {extraFlags.map(f => (
                <span key={f} style={{ color: 'rgba(255,255,255,0.54)', fontFamily: 'monospace', fontSize: '8px' }}>· {f}</span>
              ))}
            </div>

          </div>
        </div>

        {/* ── CULTURAL RESONANCE RADAR ── */}
        {(() => {
          const radarAxes = [
            { label: 'Narrative Impact', score: Math.min(1, cs.keyIssueScore * 1.1) },
            { label: 'Media Crossover', score: ra.culturalDensity ? Math.min(1, (ra.culturalDensity.matchCount ?? 0) / 20) : 0.1 },
            { label: 'Character Significance', score: cs.isFirstIssue ? 0.95 : Math.min(1, cs.keyIssueScore * 0.85) },
            { label: 'Collector Premium', score: Math.min(1, (cs.premiumRatio ?? 1) / 30) },
            { label: 'Census Rarity', score: 0.5 },
          ];
          const R = 52, CX = 70, CY = 62;
          const n = radarAxes.length;
          const pts = radarAxes.map((ax, i) => {
            const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
            return { ax, angle, x: CX + Math.cos(angle) * R * ax.score, y: CY + Math.sin(angle) * R * ax.score };
          });
          const outerPts = radarAxes.map((_, i) => {
            const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
            return { x: CX + Math.cos(angle) * R, y: CY + Math.sin(angle) * R };
          });
          const polyPoints = pts.map(p => `${p.x},${p.y}`).join(' ');
          const outerPoly = outerPts.map(p => `${p.x},${p.y}`).join(' ');
          const labelPts = radarAxes.map((ax, i) => {
            const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
            const lR = R + 14;
            return { label: ax.label, score: ax.score, x: CX + Math.cos(angle) * lR, y: CY + Math.sin(angle) * lR, angle };
          });
          return (
            <div className="px-4 py-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
              <div style={{ flexShrink: 0 }}>
                <div className="text-[7px] uppercase tracking-wider mb-2" style={{ color: 'rgba(255,255,255,0.3)', letterSpacing: '0.14em' }}>Cultural Resonance</div>
                <svg viewBox={`0 0 140 130`} width={140} height={130} style={{ overflow: 'visible' }}>
                  {/* Spiderweb rings */}
                  {[0.25, 0.5, 0.75, 1].map(frac => (
                    <polygon key={frac} points={outerPts.map(p => `${CX + (p.x - CX) * frac},${CY + (p.y - CY) * frac}`).join(' ')}
                      fill="none" stroke={`${CA}18`} strokeWidth="0.5" />
                  ))}
                  {/* Spokes */}
                  {outerPts.map((p, i) => (
                    <line key={i} x1={CX} y1={CY} x2={p.x} y2={p.y} stroke={`${CA}14`} strokeWidth="0.5" />
                  ))}
                  {/* Filled polygon */}
                  <polygon points={polyPoints} fill={`${sigC}22`} stroke={sigC} strokeWidth="1.2" strokeOpacity="0.7" />
                  {/* Axis dot markers */}
                  {pts.map((p, i) => (
                    <circle key={i} cx={p.x} cy={p.y} r="2.5" fill={sigC} opacity="0.8" />
                  ))}
                  {/* Center */}
                  <circle cx={CX} cy={CY} r="2" fill={`${CA}50`} />
                  {/* Labels */}
                  {labelPts.map((l, i) => (
                    <text key={i} x={l.x} y={l.y + 1} fontSize="5.5" fill={`${CA}99`}
                      textAnchor={l.x < CX - 5 ? 'end' : l.x > CX + 5 ? 'start' : 'middle'}
                      dominantBaseline="middle" style={{ fontFamily: 'monospace' }}>
                      {l.label}
                    </text>
                  ))}
                </svg>
              </div>
              <div className="flex-1 space-y-1.5 pt-5">
                {radarAxes.map((ax) => (
                  <div key={ax.label}>
                    <div className="flex items-center justify-between mb-0.5">
                      <span style={{ fontSize: '7px', color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace' }}>{ax.label}</span>
                      <span style={{ fontSize: '7px', color: sigC, fontFamily: 'monospace' }}>{Math.round(ax.score * 100)}</span>
                    </div>
                    <div className="rounded-full overflow-hidden" style={{ height: '3px', backgroundColor: 'rgba(255,255,255,0.05)' }}>
                      <div style={{ width: `${ax.score * 100}%`, height: '100%', backgroundColor: sigC, opacity: 0.7, borderRadius: '9999px' }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* ── THREE-SLOT VIDEO ARCHIVE ── */}
        <div className="p-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-[8px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.42)', letterSpacing: '0.16em' }}>
              Video Archive
            </span>
            <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }} />
            <span style={{ color: 'rgba(255,255,255,0.1)', fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              CMI · 3-slot
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', alignItems: 'stretch' }}>
            {SLOT_CONFIGS.map(({ key, label, isFocal }) => {
              const slot = archiveSlots?.[key] ?? null;
              const focalColor = '#f59e0b';
              const slotColor = isFocal ? focalColor : CA;
              if (!slot) {
                return (
                  <div key={key} style={{ position: 'relative', aspectRatio: '16/9', border: `1px dashed ${slotColor}18`, borderRadius: '4px', overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.01)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: '6px 8px', background: 'linear-gradient(to bottom, rgba(0,0,0,0.7) 0%, transparent 100%)' }}>
                      <span style={{ color: `${slotColor}50`, fontSize: '7px', letterSpacing: '0.14em', textTransform: 'uppercase', fontFamily: 'monospace' }}>{label}</span>
                    </div>
                    <span style={{ color: 'rgba(255,255,255,0.1)', fontFamily: 'monospace', fontSize: '8px' }}>Not indexed</span>
                  </div>
                );
              }
              return (
                <a
                  key={key}
                  href={slot.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ca-slot"
                  style={{ display: 'block', textDecoration: 'none', border: `1px solid ${isFocal ? focalColor + '30' : 'rgba(255,255,255,0.07)'}`, borderRadius: '4px', overflow: 'hidden', backgroundColor: '#111' }}
                >
                  <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, overflow: 'hidden' }}>
                    <img
                      src={`https://img.youtube.com/vi/${slot.videoId}/mqdefault.jpg`}
                      alt=""
                      className="ca-thumb"
                      style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.88 }}
                      onError={(e) => {
                        const img = e.target as HTMLImageElement;
                        if (!img.src.includes('hqdefault')) {
                          img.src = `https://img.youtube.com/vi/${slot.videoId}/hqdefault.jpg`;
                        } else if (!img.src.includes('/0.jpg')) {
                          img.src = `https://img.youtube.com/vi/${slot.videoId}/0.jpg`;
                        } else {
                          img.style.display = 'none';
                        }
                      }}
                    />
                    {/* top label overlay */}
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: '6px 8px', background: 'linear-gradient(to bottom, rgba(0,0,0,0.75) 0%, transparent 100%)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <span style={{ color: `${slotColor}cc`, fontSize: '7px', letterSpacing: '0.14em', textTransform: 'uppercase', fontFamily: 'monospace' }}>{label}</span>
                      {isFocal && <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: focalColor, opacity: 0.9, flexShrink: 0, display: 'inline-block' }} />}
                    </div>
                    {/* bottom channel + title overlay */}
                    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '18px 8px 6px', background: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, transparent 100%)' }}>
                      <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: '8px', lineHeight: 1.25, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const }}>
                        {slot.title}
                      </div>
                      <div style={{ color: `${CA}88`, fontFamily: 'monospace', fontSize: '7px', marginTop: '2px', letterSpacing: '0.04em' }}>{slot.channel}</div>
                    </div>
                    {/* play button */}
                    <div className="ca-play" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <div style={{ width: isFocal ? 38 : 28, height: isFocal ? 38 : 28, borderRadius: '50%', backgroundColor: 'rgba(0,0,0,0.45)', border: `1px solid ${isFocal ? focalColor + '60' : 'rgba(255,255,255,0.3)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(2px)' }}>
                        <span style={{ color: 'rgba(255,255,255,0.92)', fontSize: isFocal ? 13 : 10, marginLeft: '2px' }}>▶</span>
                      </div>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </div>

        {/* ── ISSUE NARRATIVE + STORY ARC ── */}
        {narrative && (
          <div className="p-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
            <div className="flex items-center gap-2 mb-4">
              <span className="text-[8px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.42)', letterSpacing: '0.16em' }}>
                Issue Dossier
              </span>
              <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }} />
              <span style={{ color: `${CA}40`, fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                AI · OpenRouter
              </span>
            </div>

            {/* Primary: Issue Narrative — blockquote style */}
            <div style={{ position: 'relative', padding: '14px 16px 14px 24px', backgroundColor: `${CA}07`, border: `1px solid ${CA}22`, borderLeft: `3px solid ${CA}70`, borderRadius: '4px', marginBottom: '10px' }}>
              <div style={{ position: 'absolute', top: '6px', left: '8px', color: CA, fontSize: '40px', lineHeight: 1, opacity: 0.18, fontFamily: 'Georgia, serif', pointerEvents: 'none', userSelect: 'none' }}>"</div>
              <div style={{ color: CA, fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '8px', opacity: 0.75 }}>
                Issue Narrative
              </div>
              <div style={{ color: 'rgba(255,255,255,0.76)', fontSize: '12px', lineHeight: '1.75', fontStyle: 'italic', fontFamily: 'Hind, sans-serif' }}>
                {narrative.issueNarrative}
              </div>
            </div>

            {/* Story Arc — full width, distinct color */}
            <div style={{ padding: '14px 16px', backgroundColor: 'rgba(99,102,241,0.05)', border: '1px solid rgba(99,102,241,0.18)', borderLeft: '3px solid rgba(99,102,241,0.5)', borderRadius: '4px', marginBottom: '10px' }}>
              <div style={{ color: '#818cf8', fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '8px', opacity: 0.85 }}>
                Story Arc
              </div>
              <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: '10px', lineHeight: '1.6' }}>
                {narrative.storyArc}
              </div>
            </div>

            {/* Supporting row: Series History + Historical Context */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: narrative.collectorIntel ? '8px' : 0 }}>
              {[
                { label: 'Series History', text: narrative.seriesHistory, color: CA },
                { label: 'Historical Context', text: narrative.historicalContext, color: CA },
              ].map(({ label, text, color }) => (
                <div key={label} style={{ padding: '10px 12px', backgroundColor: `${color}04`, border: `1px solid ${color}10`, borderRadius: '4px' }}>
                  <div style={{ color: `${color}70`, fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '5px' }}>
                    {label}
                  </div>
                  <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px', lineHeight: '1.55' }}>
                    {text}
                  </div>
                </div>
              ))}
            </div>

            {/* Collector intel + market signal strip */}
            {(narrative.collectorIntel || narrative.marketSignal) && (
              <div style={{ display: 'grid', gridTemplateColumns: narrative.collectorIntel && narrative.marketSignal ? '1fr 1fr' : '1fr', gap: '8px', marginTop: '0' }}>
                {narrative.collectorIntel && (
                  <div style={{ padding: '10px 12px', backgroundColor: 'rgba(245,158,11,0.04)', border: '1px solid rgba(245,158,11,0.12)', borderRadius: '4px' }}>
                    <div style={{ color: 'rgba(245,158,11,0.65)', fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '5px' }}>
                      Collector Intel
                    </div>
                    <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '9px', lineHeight: '1.55' }}>
                      {narrative.collectorIntel}
                    </div>
                  </div>
                )}
                {narrative.marketSignal && (
                  <div style={{ padding: '10px 12px', backgroundColor: 'rgba(74,222,128,0.03)', border: '1px solid rgba(74,222,128,0.1)', borderRadius: '4px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                    <div style={{ color: 'rgba(74,222,128,0.6)', fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '5px' }}>
                      Market Signal
                    </div>
                    <div style={{ color: 'rgba(74,222,128,0.75)', fontSize: '9px', lineHeight: '1.5', fontStyle: 'italic' }}>
                      {narrative.marketSignal}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── HISTORICAL SERIES · KEY FACTS · ASSET METADATA ── */}
        {narrative && (narrative.historicalSeries || narrative.keyFacts || narrative.assetMetadata) && (
          <div className="p-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[8px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.42)', letterSpacing: '0.16em' }}>
                Deep Archive
              </span>
              <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }} />
              <span style={{ color: `${CA}40`, fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                AI · OpenRouter
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>

              {/* Historical Series */}
              <div style={{ padding: '12px 14px', backgroundColor: 'rgba(139,92,246,0.04)', border: '1px solid rgba(139,92,246,0.14)', borderLeft: '3px solid rgba(139,92,246,0.45)', borderRadius: '4px' }}>
                <div style={{ color: 'rgba(139,92,246,0.75)', fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '8px' }}>
                  Historical Series
                </div>
                <div style={{ color: 'rgba(255,255,255,0.48)', fontSize: '9.5px', lineHeight: '1.62' }}>
                  {narrative.historicalSeries || '—'}
                </div>
              </div>

              {/* Key Facts */}
              <div style={{ padding: '12px 14px', backgroundColor: `${CA}05`, border: `1px solid ${CA}18`, borderLeft: `3px solid ${CA}55`, borderRadius: '4px' }}>
                <div style={{ color: `${CA}80`, fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '8px' }}>
                  Key Facts
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {(narrative.keyFacts || '').split(' · ').filter(Boolean).map((fact: string, i: number) => (
                    <div key={i} style={{ display: 'flex', gap: '7px', alignItems: 'flex-start' }}>
                      <span style={{ color: `${CA}60`, fontFamily: 'monospace', fontSize: '8px', flexShrink: 0, marginTop: '1px' }}>·</span>
                      <span style={{ color: 'rgba(255,255,255,0.48)', fontSize: '9px', lineHeight: '1.5' }}>{fact.trim()}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Asset Metadata */}
              <div style={{ padding: '12px 14px', backgroundColor: 'rgba(56,189,248,0.03)', border: '1px solid rgba(56,189,248,0.12)', borderLeft: '3px solid rgba(56,189,248,0.4)', borderRadius: '4px' }}>
                <div style={{ color: 'rgba(56,189,248,0.7)', fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.18em', textTransform: 'uppercase', marginBottom: '8px' }}>
                  Asset Metadata
                </div>
                <div style={{ color: 'rgba(255,255,255,0.48)', fontSize: '9.5px', lineHeight: '1.62' }}>
                  {narrative.assetMetadata || '—'}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ── DOSSIER FOOTER ── */}
        <div className="px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="text-[7px] uppercase tracking-wider mb-0.5" style={{ color: 'rgba(255,255,255,0.1)', letterSpacing: '0.14em' }}>
              Filed Query
            </div>
            <div className="text-[8px] italic" style={{ color: 'rgba(255,255,255,0.42)', fontFamily: 'monospace', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
              {ra.semanticQuery}
            </div>
          </div>
          <span style={{ color: 'rgba(255,255,255,0.1)', fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.1em', textTransform: 'uppercase', flexShrink: 0 }}>
            CMI · {ra.pineconeOk ? 'Live' : 'Archive'}
          </span>
        </div>

      </div>
    </>
  );
}



function AISectionBlock({ text, accentColor, label = 'AI Analysis' }: { text: string | null | undefined; accentColor: string; label?: string }) {
  if (!text) return null;
  return (
    <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '7px' }}>
        <span style={{ color: 'rgba(255,255,255,0.42)', fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.16em', textTransform: 'uppercase' }}>{label}</span>
        <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255,255,255,0.04)' }} />
        <span style={{ color: 'rgba(255,255,255,0.1)', fontFamily: 'monospace', fontSize: '7px', letterSpacing: '0.1em', textTransform: 'uppercase' }}>OpenRouter</span>
      </div>
      <p style={{ color: 'rgba(255,255,255,0.76)', fontSize: '10px', lineHeight: '1.68', margin: 0, borderLeft: `2px solid ${accentColor}45`, paddingLeft: '10px' }}>
        {text}
      </p>
    </div>
  );
}

function InstrumentIntelligencePanel({ intel, eraColors }: {
  intel: InstrumentIntelligence;
  eraColors: ReturnType<typeof getEraColors>;
}) {
  const anchor = ANCHOR_CLASS_CONFIG[intel.anchorClass] ?? ANCHOR_CLASS_CONFIG.OTC;
  const liqColor = LIQUIDITY_TIER_COLOR[intel.liquidityTier] ?? 'rgba(255,255,255,0.4)';

  const volZone = intel.volatilityPct == null ? null
    : intel.volatilityPct >= 75 ? { label: 'HIGH', color: '#f87171' }
    : intel.volatilityPct >= 40 ? { label: 'MODERATE', color: '#fbbf24' }
    : { label: 'LOW', color: '#4ade80' };

  return (
    <Panel title="Instrument Intelligence" icon={<Zap className="w-3.5 h-3.5" />} eraColors={eraColors}>
      <div className="grid grid-cols-1 gap-3">

        {/* Row 1: Anchor class + Liquidity */}
        <div className="grid grid-cols-2 gap-3">
          {/* Anchor Classification */}
          <div className="rounded p-3" style={{ backgroundColor: `${anchor.color}08`, border: `1px solid ${anchor.color}28` }}>
            <div className="text-[9px] uppercase tracking-wider mb-1.5" style={{ color: 'rgba(255,255,255,0.76)' }}>Classification</div>
            <div className="text-[15px] mb-0.5" style={{ color: anchor.color, fontFamily: 'monospace', letterSpacing: '0.12em' }}>
              {anchor.label}
            </div>
            <div className="text-[9px] leading-snug" style={{ color: 'rgba(255,255,255,0.62)', whiteSpace: 'pre-line' }}>{anchor.desc}</div>
          </div>

          {/* Liquidity */}
          <div className="rounded p-3" style={{ backgroundColor: `${liqColor}08`, border: `1px solid ${liqColor}28` }}>
            <div className="text-[9px] uppercase tracking-wider mb-1.5" style={{ color: 'rgba(255,255,255,0.76)' }}>Liquidity</div>
            <div className="flex items-baseline gap-2 mb-1">
              <span className="text-[15px]" style={{ color: liqColor, fontFamily: 'monospace' }}>{intel.liquidityTier}</span>
              <span className="text-[11px]" style={{ color: 'rgba(255,255,255,0.62)', fontFamily: 'monospace' }}>{intel.liquidityScore}/100</span>
            </div>
            {/* Score bar */}
            <div className="h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${intel.liquidityScore}%`, backgroundColor: liqColor, opacity: 0.75 }} />
            </div>
            {intel.expectedFillDays != null && (
              <div className="text-[9px] mt-1.5" style={{ color: 'rgba(255,255,255,0.3)' }}>
                Est. fill: ~{intel.expectedFillDays}d cadence
              </div>
            )}
          </div>
        </div>

        {/* Row 2: Volatility regime + percentile */}
        {intel.volatilityPct != null && volZone && (() => {
          const REGIME_CONFIG: Record<string, { label: string; color: string; glow: string; desc: string; pulseMs: number }> = {
            CALM:     { label: 'CALM',     color: '#4ade80', glow: '#4ade8020', desc: 'Orderly dispersion. Stable fill conditions recorded. No structural stress observed.', pulseMs: 0 },
            NORMAL:   { label: 'NORMAL',   color: '#94a3b8', glow: '#94a3b818', desc: 'Baseline volatility. Series-median dispersion. Observation window clear.', pulseMs: 0 },
            ELEVATED: { label: 'ELEVATED', color: '#f59e0b', glow: '#f59e0b30', desc: 'Dispersion expanding. Spread widening and liquidity drain observed. Monitor execution.', pulseMs: 2400 },
            PANIC:    { label: 'PANIC',    color: '#f87171', glow: '#f8717148', desc: 'Extreme dispersion. Structural stress confirmed. Elevated execution failure probability.', pulseMs: 1400 },
          };
          const regime = intel.volatilityRegime ? REGIME_CONFIG[intel.volatilityRegime] : REGIME_CONFIG.NORMAL;

          return (
            <div className="rounded overflow-hidden" style={{ border: `1px solid ${regime.color}30` }}>
              {/* Regime declaration header */}
              <div className="px-3 py-2 flex items-center justify-between" style={{ backgroundColor: `${regime.color}12`, borderBottom: `1px solid ${regime.color}25` }}>
                <div className="flex items-center gap-2">
                  {/* Pulse indicator for elevated/panic */}
                  {regime.pulseMs > 0 && (
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: regime.color, animation: `ping ${regime.pulseMs}ms cubic-bezier(0,0,0.2,1) infinite` }} />
                      <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: regime.color }} />
                    </span>
                  )}
                  <span className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.62)' }}>Volatility Regime</span>
                </div>
                <span
                  className="text-[11px] font-semibold tracking-widest px-2.5 py-0.5 rounded"
                  style={{ color: regime.color, fontFamily: 'monospace', backgroundColor: `${regime.color}18`, border: `1px solid ${regime.color}50`, letterSpacing: '0.16em' }}
                >
                  {regime.label}
                </span>
              </div>

              <div className="p-3">
                {/* Percentile bar */}
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-xl font-semibold shrink-0" style={{ color: regime.color, fontFamily: 'monospace', width: '3.5rem' }}>
                    {intel.volatilityPct}<span className="text-xs ml-0.5" style={{ fontWeight: 300 }}>th</span>
                  </span>
                  <div className="flex-1">
                    <div className="relative h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}>
                      {/* Zone backgrounds */}
                      <div className="absolute inset-y-0 left-0" style={{ width: '25%', backgroundColor: '#4ade8012' }} />
                      <div className="absolute inset-y-0" style={{ left: '25%', width: '35%', backgroundColor: '#94a3b80a' }} />
                      <div className="absolute inset-y-0" style={{ left: '60%', width: '25%', backgroundColor: '#f59e0b10' }} />
                      <div className="absolute inset-y-0 right-0" style={{ width: '15%', backgroundColor: '#f8717114' }} />
                      {/* Cursor */}
                      <div
                        className="absolute top-0.5 bottom-0.5 w-1.5 rounded-full transition-all"
                        style={{ left: `calc(${Math.min(97, Math.max(2, intel.volatilityPct ?? 0))}% - 3px)`, backgroundColor: regime.color, boxShadow: `0 0 8px ${regime.glow}` }}
                      />
                    </div>
                    <div className="flex justify-between text-[8px] mt-0.5" style={{ color: 'rgba(255,255,255,0.42)' }}>
                      <span>Calm</span><span>Normal</span><span>Elevated</span><span>Panic</span>
                    </div>
                  </div>
                </div>

                {/* Regime description */}
                <p className="text-[9px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.62)' }}>
                  {regime.desc}
                </p>

                {/* CV footnote */}
                {intel.volatilityCv != null && (
                  <div className="mt-2 pt-2 flex items-center justify-between" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <span className="text-[8px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.2)' }}>Coefficient of Variation</span>
                    <span className="text-[9px] font-semibold" style={{ fontFamily: 'monospace', color: regime.color }}>{intel.volatilityCv.toFixed(1)}%</span>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Tectonic State — composite stress index, 7-tier pressure bands, Titan overlay */}
        {intel.marketRegime && (() => {
          const mr = intel.marketRegime;
          const MR_COLOR: Record<string, string> = { CALM: '#4ade80', NORMAL: '#94a3b8', ELEVATED: '#f59e0b', PANIC: '#f87171' };
          const TIER_COLOR = ['#4ade80','#86efac','#fde68a','#f59e0b','#fb923c','#f87171','#dc2626'];
          const TITAN_LABEL: Record<number, string> = { 1: 'Minor Stabilization', 2: 'Structural Backstop', 3: 'Systemic Containment', 4: 'Titan Reset' };
          const mrColor    = MR_COLOR[mr.fourStateRegime] ?? '#94a3b8';
          const tierColor  = TIER_COLOR[mr.tectonicTier] ?? '#94a3b8';
          const drawdownPct = mr.drawdown != null ? (mr.drawdown * 100).toFixed(1) : null;
          const overlayPct  = mr.titanOverlayTotal > 0 ? Math.round((mr.titanOverlayRemaining / mr.titanOverlayTotal) * 100) : 0;
          const stressBarW  = mr.stressIndex != null ? Math.round(mr.stressIndex * 100) : 0;
          const hasScars    = (mr.scarVolAdjustment > 0) || (mr.scarElasticityAdj < 0) || (mr.scarSpreadAdj > 0);

          return (
            <div className="space-y-2">
              {/* Titan Overlay Banner — shown only when active */}
              {mr.titanOverlayActive && (
                <div className="rounded px-3 py-2 flex items-center justify-between" style={{ backgroundColor: 'rgba(251,146,60,0.08)', border: '1px solid rgba(251,146,60,0.35)' }}>
                  <div>
                    <div className="text-[9px] uppercase tracking-wider mb-0.5" style={{ color: '#fb923c' }}>Titan Intervention Active</div>
                    <div className="text-[8px]" style={{ color: 'rgba(255,255,255,0.4)' }}>{TITAN_LABEL[mr.titanOverlayTier] ?? 'Intervention'} · Tier {mr.titanOverlayTier}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[14px]" style={{ color: '#fb923c', fontFamily: 'monospace' }}>{mr.titanOverlayRemaining}</div>
                    <div className="text-[8px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.76)' }}>ticks rem</div>
                    <div className="mt-1 rounded-full overflow-hidden" style={{ width: 48, height: 3, backgroundColor: 'rgba(255,255,255,0.1)' }}>
                      <div style={{ width: `${overlayPct}%`, height: '100%', backgroundColor: '#fb923c', transition: 'width 0.3s' }} />
                    </div>
                  </div>
                </div>
              )}

              {/* Main tectonic block */}
              <div className="rounded p-3" style={{ backgroundColor: 'rgba(255,255,255,0.015)', border: `1px solid ${tierColor}22` }}>
                {/* Header: tectonic tier + 4-state regime */}
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <div className="text-[8px] uppercase tracking-wider mb-0.5" style={{ color: 'rgba(255,255,255,0.2)' }}>Tectonic Pressure</div>
                    <div className="text-[11px]" style={{ color: tierColor, fontFamily: 'monospace' }}>
                      T{mr.tectonicTier} — {mr.tectonicLabel}
                    </div>
                  </div>
                  <span className="text-[9px] uppercase tracking-widest px-2 py-0.5 rounded" style={{ color: mrColor, backgroundColor: `${mrColor}10`, border: `1px solid ${mrColor}30`, fontFamily: 'monospace' }}>
                    {mr.fourStateRegime}
                  </span>
                </div>

                {/* Stress index bar */}
                {mr.stressIndex != null && (
                  <div className="mb-2">
                    <div className="flex justify-between mb-0.5">
                      <span className="text-[8px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.2)' }}>Stress Index</span>
                      <span className="text-[8px]" style={{ color: tierColor, fontFamily: 'monospace' }}>{(mr.stressIndex * 100).toFixed(1)}</span>
                    </div>
                    <div className="rounded-full overflow-hidden" style={{ height: 3, backgroundColor: 'rgba(255,255,255,0.08)' }}>
                      <div style={{ width: `${Math.min(100, stressBarW)}%`, height: '100%', backgroundColor: tierColor, transition: 'width 0.3s' }} />
                    </div>
                  </div>
                )}

                {/* Metrics grid */}
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <div className="text-[8px] uppercase tracking-wider mb-0.5" style={{ color: 'rgba(255,255,255,0.42)' }}>Phase</div>
                    <div className="text-[9px]" style={{ color: mr.binaryRegime === 'VOLATILE' ? '#f59e0b' : '#4ade80', fontFamily: 'monospace' }}>{mr.binaryRegime}</div>
                  </div>
                  <div>
                    <div className="text-[8px] uppercase tracking-wider mb-0.5" style={{ color: 'rgba(255,255,255,0.42)' }}>Drawdown</div>
                    <div className="text-[9px]" style={{ color: drawdownPct && parseFloat(drawdownPct) <= -10 ? '#f87171' : 'rgba(255,255,255,0.45)', fontFamily: 'monospace' }}>{drawdownPct != null ? `${drawdownPct}%` : '—'}</div>
                  </div>
                  <div>
                    <div className="text-[8px] uppercase tracking-wider mb-0.5" style={{ color: 'rgba(255,255,255,0.42)' }}>Panic Ticks</div>
                    <div className="text-[9px]" style={{ color: mr.panicDurationTicks > 0 ? '#f87171' : 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>{mr.panicDurationTicks}</div>
                  </div>
                  <div>
                    <div className="text-[8px] uppercase tracking-wider mb-0.5" style={{ color: 'rgba(255,255,255,0.42)' }}>Tick</div>
                    <div className="text-[9px]" style={{ color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>#{mr.tick}</div>
                  </div>
                </div>

                {/* Scar tissue — permanent residue from past interventions */}
                {hasScars && (
                  <div className="mt-2 pt-2" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <div className="text-[8px] uppercase tracking-wider mb-1" style={{ color: 'rgba(255,255,255,0.40)' }}>Scar Tissue</div>
                    <div className="flex gap-3">
                      {mr.scarVolAdjustment > 0 && (
                        <span className="text-[8px]" style={{ color: 'rgba(248,113,113,0.6)', fontFamily: 'monospace' }}>vol +{(mr.scarVolAdjustment * 10000).toFixed(1)}bp</span>
                      )}
                      {mr.scarElasticityAdj < 0 && (
                        <span className="text-[8px]" style={{ color: 'rgba(248,113,113,0.6)', fontFamily: 'monospace' }}>elast {(mr.scarElasticityAdj * 100).toFixed(1)}%</span>
                      )}
                      {mr.scarSpreadAdj > 0 && (
                        <span className="text-[8px]" style={{ color: 'rgba(248,113,113,0.6)', fontFamily: 'monospace' }}>spread +{(mr.scarSpreadAdj * 100).toFixed(1)}%</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </Panel>
  );
}

function ExecutionPreviewModal({ variant, keyPrices, intel, onClose, eraColors, action }: {
  variant: DetailResponse['variant'];
  keyPrices: DetailResponse['keyPrices'];
  intel: InstrumentIntelligence;
  onClose: () => void;
  eraColors: ReturnType<typeof getEraColors>;
  action: 'buy' | 'sell';
}) {
  const fmv = (keyPrices.sovPriceCents || keyPrices.fmv98Cents) / 100;
  const liqColor = LIQUIDITY_TIER_CONFIG[intel.liquidityTier] ?? 'rgba(255,255,255,0.4)';
  const anchor = ANCHOR_CLASS_CONFIG[intel.anchorClass];

  const cx = intel.computedExecution;
  const fillProb = cx.fillProbability;
  const slipBps  = cx.slippageBps;
  const liqState = intel.liquidityTier;

  // Estimated fill range from server-computed slippage
  const slipLow  = fmv * (1 - slipBps[1] / 10000);
  const slipHigh = fmv * (1 + slipBps[0] / 10000);
  const fillLow  = action === 'buy'  ? fmv : slipLow;
  const fillHigh = action === 'buy'  ? slipHigh : fmv;

  // Regime delta display — show how regime shifted the base
  const regimeDeltaSlip = slipBps[1] - cx.baseSlippageBps[1];
  const regimeDeltaFill = fillProb - cx.baseFillProbability;

  const actionColor = action === 'buy' ? '#4ade80' : '#f87171';
  const actionLabel = action === 'buy' ? 'BUY' : 'SELL';

  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{ zIndex: 300, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="rounded-xl overflow-hidden"
        style={{ width: '420px', border: `1px solid ${eraColors.border}40`, backgroundColor: '#0d1220' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 flex items-center justify-between" style={{ borderBottom: `1px solid ${eraColors.border}20`, backgroundColor: `${eraColors.border}08` }}>
          <div>
            <div className="text-[9px] uppercase tracking-widest mb-0.5" style={{ color: eraColors.border }}>Execution Preview</div>
            <div className="text-xs" style={{ color: 'rgba(255,255,255,0.6)' }}>
              {variant.workName} #{variant.issueNumber} · CGC 9.8
            </div>
          </div>
          <span className="text-[11px] px-3 py-1 rounded uppercase tracking-widest" style={{ backgroundColor: `${actionColor}18`, color: actionColor, border: `1px solid ${actionColor}40` }}>
            {actionLabel}
          </span>
        </div>

        <div className="p-5 space-y-4">

          {/* Structural Risk Banner — PANIC regime only */}
          {cx.structuralRiskFlag && (
            <div className="rounded px-3 py-2.5 flex items-start gap-2.5" style={{ backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.35)' }}>
              <div className="mt-0.5 w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: '#ef4444', boxShadow: '0 0 6px #ef4444', animation: 'pulse 0.8s ease-in-out infinite' }} />
              <div>
                <div className="text-[9px] uppercase tracking-widest mb-0.5" style={{ color: '#ef4444' }}>Structural Risk Active</div>
                <div className="text-[10px]" style={{ color: 'rgba(239,68,68,0.75)' }}>
                  PANIC regime. Spread multiplier ×1.6, slippage ×1.8. Fill probability severely degraded. Execution risk elevated.
                </div>
              </div>
            </div>
          )}

          {/* Price block */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Current FMV', val: `$${fmv.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, color: '#fff' },
              { label: 'Fill Low', val: `$${fillLow.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, color: action === 'buy' ? '#4ade80' : '#f87171' },
              { label: 'Fill High', val: `$${fillHigh.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, color: action === 'buy' ? '#fbbf24' : '#4ade80' },
            ].map(({ label, val, color }) => (
              <div key={label} className="rounded p-2.5 text-center" style={{ backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                <div className="text-[8px] uppercase tracking-wider mb-1" style={{ color: 'rgba(255,255,255,0.3)' }}>{label}</div>
                <div className="text-sm font-semibold" style={{ color, fontFamily: 'monospace' }}>{val}</div>
              </div>
            ))}
          </div>

          {/* Execution metrics */}
          <div className="space-y-2.5">
            {[
              {
                label: 'Fill Probability',
                val: `${fillProb}%`,
                delta: regimeDeltaFill,
                deltaLabel: regimeDeltaFill !== 0 ? `${regimeDeltaFill > 0 ? '+' : ''}${regimeDeltaFill}% regime` : null,
                color: fillProb >= 75 ? '#4ade80' : fillProb >= 50 ? '#fbbf24' : '#f87171',
                barW: fillProb,
                barColor: fillProb >= 75 ? '#4ade80' : fillProb >= 50 ? '#fbbf24' : '#f87171',
              },
              {
                label: 'Slippage Estimate',
                val: `${slipBps[0]}–${slipBps[1]} bps`,
                delta: regimeDeltaSlip,
                deltaLabel: regimeDeltaSlip !== 0 ? `${regimeDeltaSlip > 0 ? '+' : ''}${regimeDeltaSlip} bps regime` : null,
                color: slipBps[1] <= 20 ? '#4ade80' : slipBps[1] <= 80 ? '#fbbf24' : '#f87171',
                barW: Math.min(100, (slipBps[1] / 270) * 100),
                barColor: slipBps[1] <= 20 ? '#4ade80' : slipBps[1] <= 80 ? '#fbbf24' : '#f87171',
              },
            ].map(({ label, val, color, barW, barColor, deltaLabel, delta }) => (
              <div key={label}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.62)' }}>{label}</span>
                  <div className="flex items-center gap-2">
                    {deltaLabel && (
                      <span className="text-[8px]" style={{ color: delta! > 0 ? (label === 'Fill Probability' ? '#4ade80' : '#f87171') : (label === 'Fill Probability' ? '#f87171' : '#4ade80'), fontFamily: 'monospace' }}>
                        {deltaLabel}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold" style={{ color, fontFamily: 'monospace' }}>{val}</span>
                  </div>
                </div>
                <div className="h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}>
                  <div className="h-full rounded-full transition-all" style={{ width: `${barW}%`, backgroundColor: barColor }} />
                </div>
              </div>
            ))}
          </div>

          {/* Instrument context */}
          <div className="rounded p-3 space-y-1.5" style={{ backgroundColor: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.07)' }}>
            <div className="flex items-center justify-between">
              <span className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.3)' }}>Classification</span>
              <span className="text-[10px] font-semibold" style={{ color: anchor.color, fontFamily: 'monospace' }}>{anchor.label}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.3)' }}>Liquidity Tier</span>
              <span className="text-[10px] font-semibold" style={{ color: liqColor, fontFamily: 'monospace' }}>{intel.liquidityTier} · {intel.liquidityScore}/100</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.3)' }}>Volatility Regime</span>
              <span className="text-[10px]" style={{ color: cx.regime === 'PANIC' ? '#ef4444' : cx.regime === 'ELEVATED' ? '#f59e0b' : cx.regime === 'CALM' ? '#4ade80' : 'rgba(255,255,255,0.6)', fontFamily: 'monospace' }}>
                {cx.regime ?? '—'}
              </span>
            </div>
            {cx.fillDays != null && (
              <div className="flex items-center justify-between">
                <span className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.3)' }}>Expected Fill</span>
                <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.6)', fontFamily: 'monospace' }}>~{cx.fillDays} day cadence</span>
              </div>
            )}
          </div>

          <p className="text-[8px] text-center" style={{ color: 'rgba(255,255,255,0.2)' }}>
            Simulated execution preview · No trade is executed · Parameters computed server-side via regime policy {cx.policyVersion ?? 'v1'}
          </p>

          <button
            onClick={onClose}
            className="w-full py-2 rounded text-xs uppercase tracking-widest transition-all"
            style={{ backgroundColor: `${eraColors.border}15`, color: eraColors.border, border: `1px solid ${eraColors.border}35` }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

const LIQUIDITY_TIER_CONFIG: Record<string, string> = {
  Deep: '#4ade80', Active: '#a3e635', Thin: '#fbbf24', Dormant: '#f87171',
};

function CreatorsPanel({ assetId, eraColors, creatorSignature }: { assetId: string; eraColors: ReturnType<typeof getEraColors>; creatorSignature?: string | null }) {
  const { data, isLoading } = useQuery<{ data: Creator[] }>({
    queryKey: ['creators', assetId],
    queryFn: async () => {
      const res = await fetch(`/api/creators/${assetId}`);
      if (!res.ok) return { data: [] };
      return res.json();
    },
    staleTime: 300000,
  });

  const creators = data?.data || [];
  const roleOrder = ['writer', 'penciler', 'inker', 'colorist', 'letterer', 'cover', 'artist', 'creator', 'editor'];
  const sorted = [...creators].sort((a, b) => {
    const ai = roleOrder.indexOf(a.role.toLowerCase());
    const bi = roleOrder.indexOf(b.role.toLowerCase());
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  const dbEmpty = !isLoading && sorted.length === 0;

  const { data: aiCreatorsData, isLoading: aiLoading } = useQuery<{ success: boolean; creators: Array<{ name: string; role: string; bio: string; keyWorks: string; imageUrl: string | null }> }>({
    queryKey: ['ai-creators', assetId],
    queryFn: async () => {
      const res = await fetch(`/api/hammer/ai-creators/${assetId}`);
      if (!res.ok) return { success: false, creators: [] };
      return res.json();
    },
    staleTime: 30 * 60 * 1000,
  });

  const aiCreators = aiCreatorsData?.creators || [];

  // Merge DB + AI, prefer DB data, deduplicate by normalized name
  const mergedCreators = useMemo(() => {
    const dbNames = new Set(sorted.map(c => c.name.toLowerCase().trim()));
    const aiOnly = aiCreators.filter(c => !dbNames.has(c.name.toLowerCase().trim()));
    const dbMapped = sorted.map(c => ({ name: c.name, role: c.role, bio: c.bio, notableWorks: c.notableWorks, imageUrl: c.imageUrl, isAi: false }));
    const aiMapped = aiOnly.map(c => ({ name: c.name, role: c.role, bio: c.bio, notableWorks: c.keyWorks, imageUrl: c.imageUrl, isAi: true }));
    const all = [...dbMapped, ...aiMapped];
    return all.sort((a, b) => {
      const ai = roleOrder.indexOf(a.role.toLowerCase());
      const bi = roleOrder.indexOf(b.role.toLowerCase());
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
  }, [sorted, aiCreators]);

  const ROLE_COLORS: Record<string, string> = {
    writer: '#a78bfa',
    penciler: '#60a5fa',
    inker: '#fbbf24',
    colorist: '#4ade80',
    letterer: '#34d399',
    cover: '#f472b6',
    artist: '#60a5fa',
    creator: '#a78bfa',
    editor: 'rgba(255,255,255,0.35)',
  };
  const roleColor = (role: string) => ROLE_COLORS[role.toLowerCase()] ?? 'rgba(255,255,255,0.35)';

  const renderCreatorCard = (c: { name: string; role: string; bio: string | null; notableWorks: string | string[] | null; imageUrl: string | null | undefined; isAi: boolean }, i: number) => {
    const { name, role, bio, notableWorks, imageUrl, isAi } = c;
    const initials = name.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase();
    const works = typeof notableWorks === 'string' ? notableWorks : (notableWorks || []).join(', ');
    const rc = roleColor(role);
    return (
      <div key={i} className="py-2.5 px-2.5 rounded" style={{ backgroundColor: `${rc}08`, border: `1px solid ${rc}20` }}>
        <div className="flex items-start gap-3">
          <Link href={`/creator/${encodeURIComponent(name)}`} className="flex-shrink-0">
            <div className="rounded-lg overflow-hidden flex items-center justify-center"
              style={{ width: '48px', height: '48px', border: `1px solid ${rc}40`, backgroundColor: `${rc}18` }}>
              {imageUrl ? (
                <img src={imageUrl} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <span className="text-[13px]" style={{ color: rc, fontFamily: 'monospace' }}>{initials}</span>
              )}
            </div>
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <Link href={`/creator/${encodeURIComponent(name)}`} className="text-xs hover:underline" style={{ color: '#fff' }}>
                {name}
              </Link>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {isAi && (
                  <span className="text-[7px] px-1 py-0.5 rounded uppercase tracking-wider" style={{ backgroundColor: 'rgba(167,139,250,0.12)', color: 'rgba(167,139,250,0.7)', border: '1px solid rgba(167,139,250,0.22)', fontFamily: 'monospace', letterSpacing: '0.12em' }}>
                    AI
                  </span>
                )}
                <span className="text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider" style={{ backgroundColor: `${rc}18`, color: rc, border: `1px solid ${rc}35` }}>
                  {role}
                </span>
              </div>
            </div>
            {bio && (
              <p className="text-[10px] mt-1 leading-relaxed" style={{ color: 'rgba(255,255,255,0.70)' }}>{bio}</p>
            )}
            {works && (
              <p className="text-[9px] mt-0.5" style={{ color: 'rgba(255,255,255,0.3)' }}>
                Known for: {works}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  };

  const showLoading = isLoading || (mergedCreators.length === 0 && aiLoading);

  return (
    <Panel title="Creators" icon={<Users className="w-3.5 h-3.5" />} eraColors={eraColors}>
      {showLoading ? (
        <div className="h-16 flex items-center justify-center" style={{ color: 'rgba(255,255,255,0.40)', fontSize: '11px' }}>Researching creative team…</div>
      ) : mergedCreators.length > 0 ? (
        <div className="space-y-2">
          {mergedCreators.map((c, i) => renderCreatorCard(c, i))}
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'rgba(255,255,255,0.3)' }}>No creator data on record for this issue.</p>
      )}
      <AISectionBlock text={creatorSignature} accentColor="#a78bfa" label="Creator Market Signature" />
    </Panel>
  );
}

const CHARACTER_KEYWORDS: Record<string, string[]> = {
  'Captain America': ['Steve Rogers', 'Sam Wilson', 'Bucky', 'Winter Soldier', 'Nomad', 'HYDRA', 'Red Skull'],
  'Iron Man': ['Tony Stark', 'Pepper Potts', 'War Machine', 'Rhodey', 'Mandarin', 'Stark Industries', 'Armor Wars'],
  'Incredible Hulk': ['Bruce Banner', 'She-Hulk', 'gamma', 'Abomination', 'Betty Ross', 'Banner'],
  'Amazing Spider-Man': ['Peter Parker', 'Mary Jane', 'Gwen Stacy', 'Venom', 'Green Goblin', 'Mysterio', 'Symbiote'],
  'Spider-Man': ['Peter Parker', 'Miles Morales', 'Mary Jane', 'Venom', 'Green Goblin', 'Symbiote'],
  'Thor': ['Jane Foster', 'Loki', 'Asgard', 'Odin', 'Mjolnir', 'Hela', 'Asgardian'],
  'Wolverine': ['Logan', 'X-Men', 'mutant', 'adamantium', 'Weapon X', 'Jubilee', 'berserker', 'claws'],
  'X-Men': ['Xavier', 'mutant', 'Cyclops', 'Jean Grey', 'Storm', 'Magneto', 'Professor X'],
  'Avengers': ['Tony Stark', 'Steve Rogers', 'Black Widow', 'Hawkeye', 'Vision', 'Scarlet Witch'],
  'Fantastic Four': ['Reed Richards', 'Susan Storm', 'Johnny Storm', 'Ben Grimm', 'Doctor Doom', 'Thing'],
  'Daredevil': ['Matt Murdock', 'Kingpin', "Hell's Kitchen", 'Murdock', 'Elektra'],
  'Black Panther': ["T'Challa", 'Wakanda', 'Vibranium', 'Shuri', 'Killmonger'],
  'Star Wars': ['Luke Skywalker', 'Darth Vader', 'Han Solo', 'Leia', 'Jedi', 'Sith', 'Skywalker'],
  'Superman': ['Clark Kent', 'Lex Luthor', 'Kryptonite', 'Lois Lane', 'Metropolis', 'Kryptonian'],
  'Batman': ['Bruce Wayne', 'Gotham', 'Joker', 'Robin', 'Alfred', 'Wayne', 'Commissioner Gordon'],
};

const INTERVIEW_SIGNALS = ['interview', 'exclusive', 'talks about', 'speaks with', 'creator spotlight', 'behind the scenes', 'in conversation', 'creator talk', 'sits down'];
const PREVIEW_SIGNALS = ['preview', 'first look', 'advance', 'solicitation', 'solicit'];
const REVIEW_SIGNALS = ['review', 'reviewed', 'rating', 'verdict', 'breakdown'];
const EXCLUSIVE_SIGNALS = ['exclusive', 'breaking', 'announced', 'confirmed', 'revealed'];

function classifyNewsItem(title: string, summary: string): { type: string; color: string } {
  const text = (title + ' ' + summary).toLowerCase();
  if (INTERVIEW_SIGNALS.some(s => text.includes(s))) return { type: 'INTERVIEW', color: '#a78bfa' };
  if (PREVIEW_SIGNALS.some(s => text.includes(s))) return { type: 'PREVIEW', color: '#38bdf8' };
  if (REVIEW_SIGNALS.some(s => text.includes(s))) return { type: 'REVIEW', color: '#4ade80' };
  if (EXCLUSIVE_SIGNALS.some(s => text.includes(s))) return { type: 'EXCLUSIVE', color: '#fbbf24' };
  return { type: 'NEWS', color: 'rgba(255,255,255,0.4)' };
}

function scoreNewsItem(item: NewsItem, keywords: string[], creatorNames: string[]): number {
  const text = (item.title + ' ' + (item.summary ?? '')).toLowerCase();
  let score = 0;

  for (const kw of keywords) {
    if (text.includes(kw.toLowerCase())) score += kw.length > 6 ? 3 : 2;
  }
  for (const name of creatorNames) {
    if (name.length > 3 && text.includes(name.toLowerCase())) score += 4;
  }
  const classification = classifyNewsItem(item.title, item.summary ?? '');
  if (classification.type === 'INTERVIEW' && score > 0) score += 3;
  if (classification.type === 'EXCLUSIVE' && score > 0) score += 2;

  return score;
}

function NewsPanel({ workName, publisher, assetId, eraColors, priceHistory = [], censusSummary, seriesIssues = [], issueMeta, saleIntelligence, coverImageUrl }: {
  workName: string; publisher: string; assetId: string; eraColors: ReturnType<typeof getEraColors>;
  priceHistory?: HistoryEntry[];
  censusSummary?: { totalGraded: number; highGradeCount: number; snapshotDate: string; histogram: { grade: string; count: number }[] } | null;
  seriesIssues?: RelatedIssue[];
  issueMeta?: any;
  saleIntelligence?: { totalSales: number; lastSaleDate: string | null; daysSinceLastSale: number | null; confidenceWeightedMeanPrice: number | null; } | null;
  coverImageUrl?: string | null;
}) {
  const { data: newsData, isLoading } = useQuery<{ success: boolean; data: any[]; count: number }>({
    queryKey: ['news-latest'],
    queryFn: async () => {
      const res = await fetch('/api/news/latest');
      if (!res.ok) return { success: false, data: [], count: 0 };
      return res.json();
    },
    staleTime: 120000,
  });

  const { data: creatorData } = useQuery<{ data: Creator[] }>({
    queryKey: ['creators', assetId],
    queryFn: async () => {
      const res = await fetch(`/api/creators/${assetId}`);
      if (!res.ok) return { data: [] };
      return res.json();
    },
    staleTime: 300000,
  });

  // ── Zone 1: Signal Strip — derive 3 signals from real data ──
  const priceMomentum = useMemo(() => {
    if (priceHistory.length < 4) return null;
    const sorted = [...priceHistory].sort((a, b) => a.observedAt.localeCompare(b.observedAt));
    const recent = sorted.slice(-4);
    const older = sorted.slice(0, Math.max(1, sorted.length - 4));
    const recentAvg = recent.reduce((s, h) => s + h.priceCents, 0) / recent.length;
    const olderAvg = older.reduce((s, h) => s + h.priceCents, 0) / older.length;
    if (olderAvg === 0) return null;
    const pct = ((recentAvg - olderAvg) / olderAvg) * 100;
    if (pct >= 5) return { label: 'RISING', value: `+${pct.toFixed(1)}%`, color: '#4ade80', desc: 'Recent price observations trending above prior baseline.' };
    if (pct <= -5) return { label: 'FALLING', value: `${pct.toFixed(1)}%`, color: '#f87171', desc: 'Recent price observations trending below prior baseline.' };
    return { label: 'FLAT', value: `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`, color: '#fbbf24', desc: 'Price observations stable — no clear directional trend.' };
  }, [priceHistory]);

  const censusVelocity = useMemo(() => {
    if (!censusSummary) return null;
    const total = censusSummary.totalGraded;
    if (total === 0) return { label: 'UNGRADED', value: '0', color: 'rgba(255,255,255,0.3)', desc: 'No CGC census data on record for this issue.' };
    const highGrade = censusSummary.highGradeCount;
    const hgPct = total > 0 ? (highGrade / total) * 100 : 0;
    if (hgPct >= 30) return { label: 'HIGH-GRADE POOL', value: `${total.toLocaleString()}`, color: '#f87171', desc: `${highGrade.toLocaleString()} of ${total.toLocaleString()} graded copies are 9.8+. Elevated high-grade supply compresses scarcity premium.` };
    if (total >= 1000) return { label: 'ABUNDANT', value: `${total.toLocaleString()}`, color: '#fbbf24', desc: `${total.toLocaleString()} graded copies on census — large population. Liquidity likely but scarcity premium is limited.` };
    if (total <= 100) return { label: 'SCARCE', value: `${total.toLocaleString()}`, color: '#4ade80', desc: `Only ${total.toLocaleString()} graded copies recorded. Low population supports scarcity premium for high grades.` };
    return { label: 'MODERATE', value: `${total.toLocaleString()}`, color: eraColors.border, desc: `${total.toLocaleString()} graded copies — moderate supply. Grade distribution drives value concentration.` };
  }, [censusSummary, eraColors.border]);

  const marketSentiment = useMemo(() => {
    const sales = saleIntelligence?.totalSales ?? 0;
    const days = saleIntelligence?.daysSinceLastSale;
    if (sales === 0) return { label: 'DORMANT', value: 'No sales', color: 'rgba(255,255,255,0.3)', desc: 'No verified sales on record. Pricing based on PriceCharting observations only.' };
    if (days !== null && days !== undefined && days > 730) return { label: 'ILLIQUID', value: `${sales} sales`, color: '#fbbf24', desc: `Last verified sale was ${days} days ago. Market is thin — price discovery may be stale.` };
    if (sales >= 20) return { label: 'ACTIVE', value: `${sales} sales`, color: '#4ade80', desc: `${sales} verified sales recorded — strong confirmed market with reliable price discovery.` };
    return { label: 'THIN', value: `${sales} sales`, color: eraColors.border, desc: `${sales} verified sales — limited but confirmed market. FMV pricing has some evidence base.` };
  }, [saleIntelligence, eraColors.border]);

  // ── Zone 3: News with enhanced character filtering ──
  const allItems: NewsItem[] = (newsData?.data || []).map((r: any) => ({
    id: r.id,
    title: r.headline || r.title || '',
    summary: r.description || r.summary || null,
    url: r.url,
    source: r.source,
    publishedAt: r.published_at || r.publishedAt || '',
    aiScore: typeof r.score === 'number' ? r.score : null,
  }));

  const creatorNames = (creatorData?.data || []).map(c => c.name).filter(Boolean);
  const firstAppearances: string[] = issueMeta?.first_appearances?.map((fa: any) => typeof fa === 'string' ? fa : fa.name).filter(Boolean) ?? [];

  const charKeywords = CHARACTER_KEYWORDS[workName] || [];
  const baseKeywords = [
    workName,
    ...workName.split(' ').filter(w => w.length > 3),
    ...charKeywords,
    ...firstAppearances,
    publisher,
    'comic', 'comics',
  ];

  const scored = allItems
    .map(item => ({ item, score: scoreNewsItem(item, baseKeywords, creatorNames) }))
    .sort((a, b) => b.score - a.score);

  const relevant = scored.filter(s => s.score > 0).slice(0, 6);
  const fallback = scored.slice(0, Math.max(0, 6 - relevant.length)).filter(s => s.score === 0);
  const shown = [...relevant, ...fallback].slice(0, 6);
  const hasRelevant = relevant.length > 0;

  const totalRelevanceScore = relevant.reduce((sum, s) => sum + s.score, 0);
  const mediaVelocity = totalRelevanceScore >= 20
    ? { label: 'ELEVATED', color: '#f87171' }
    : totalRelevanceScore >= 8
    ? { label: 'ACTIVE', color: '#fbbf24' }
    : { label: 'QUIET', color: 'rgba(255,255,255,0.3)' };

  // ── Zone 4: Comparable siblings — nearest issues by 9.8 FMV ──
  const comparables = useMemo(() => {
    if (!seriesIssues || seriesIssues.length === 0) return [];
    const currentFmv = seriesIssues.find(s => s.id === assetId)?.fmv98Cents ?? 0;
    return [...seriesIssues]
      .filter(s => s.id !== assetId && s.fmv98Cents > 0)
      .sort((a, b) => Math.abs((a.fmv98Cents ?? 0) - currentFmv) - Math.abs((b.fmv98Cents ?? 0) - currentFmv))
      .slice(0, 3);
  }, [seriesIssues, assetId]);

  const SOURCE_COLORS: Record<string, string> = {
    'cbr': '#f59e0b', 'bleeding cool': '#ef4444', 'the beat': '#38bdf8',
    'aipt comics': '#4ade80', 'comicbook.com': '#60a5fa', 'comicbook': '#60a5fa',
  };
  const sourceColor = (src: string) => {
    const k = src.toLowerCase();
    for (const [key, color] of Object.entries(SOURCE_COLORS)) {
      if (k.includes(key)) return color;
    }
    return eraColors.border;
  };

  const signals = [priceMomentum, censusVelocity, marketSentiment].filter(Boolean) as NonNullable<typeof priceMomentum>[];

  return (
    <Panel
      title="Issue Intelligence"
      icon={<Newspaper className="w-3.5 h-3.5" />}
      eraColors={eraColors}
      action={
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: mediaVelocity.color, boxShadow: mediaVelocity.label !== 'QUIET' ? `0 0 5px ${mediaVelocity.color}` : 'none' }} />
          <span className="text-[8px] uppercase tracking-wider" style={{ color: mediaVelocity.color }}>{mediaVelocity.label}</span>
        </div>
      }
    >
      {/* ── Zone 1: Signal Strip ── */}
      {signals.length > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-4">
          {signals.map((sig, i) => (
            <div key={i} className="rounded-lg p-3 relative group"
              style={{ background: `linear-gradient(135deg, ${sig.color}0c, rgba(0,0,0,0.25))`, border: `1px solid ${sig.color}28` }}>
              <div style={{ fontSize: '7px', color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>
                {i === 0 ? 'Price Momentum' : i === 1 ? 'Census Supply' : 'Market Sentiment'}
              </div>
              <div style={{ fontSize: '11px', fontFamily: 'monospace', color: sig.color, lineHeight: 1.2 }}>{sig.value}</div>
              <div style={{ fontSize: '8px', color: sig.color, marginTop: 2, letterSpacing: '0.06em' }}>{sig.label}</div>
              {/* Tooltip on hover */}
              <div className="absolute left-0 bottom-full mb-1.5 z-20 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 w-44"
                style={{ backgroundColor: '#0a0a0f', border: `1px solid ${sig.color}40`, borderRadius: '6px', padding: '8px 10px', boxShadow: `0 4px 20px rgba(0,0,0,0.6)` }}>
                <p style={{ fontSize: '9px', color: 'rgba(255,255,255,0.7)', lineHeight: 1.5 }}>{sig.desc}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Zone 2 + Zone 4: Video + Comparables side by side ── */}
      {comparables.length > 0 && (
        <div className="mb-4">
          <div style={{ fontSize: '7px', color: 'rgba(255,255,255,0.25)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
            Comparable Issues · Nearest by 9.8 FMV
          </div>
          <div className="flex gap-2">
            {comparables.map(comp => (
              <a key={comp.id} href={`/asset/equity/${comp.id}`}
                className="flex-1 rounded-lg p-2.5 transition-all block"
                style={{ backgroundColor: 'rgba(255,255,255,0.025)', border: `1px solid ${eraColors.border}25`, textDecoration: 'none' }}
                onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)')}
                onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.025)')}>
                {comp.coverImageUrl && (
                  <img src={comp.coverImageUrl} alt={comp.issueNumber}
                    className="w-full rounded mb-2 object-cover"
                    style={{ height: '64px', objectFit: 'cover', objectPosition: 'top' }} />
                )}
                <div style={{ fontSize: '8px', color: eraColors.border, fontFamily: 'monospace' }}>#{comp.issueNumber}</div>
                <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.75)', fontFamily: 'monospace', marginTop: 2 }}>
                  ${((comp.fmv98Cents ?? 0) / 100).toFixed(2)}
                </div>
                <div style={{ fontSize: '7px', color: 'rgba(255,255,255,0.3)', marginTop: 1 }}>9.8 FMV</div>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* ── Zone 3: Character-filtered News ── */}
      <div>
        <div style={{ fontSize: '7px', color: 'rgba(255,255,255,0.25)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
          {hasRelevant
            ? `${relevant.length} matched stories · ${firstAppearances.length > 0 ? firstAppearances.slice(0,2).join(', ') + ' · ' : ''}${workName}`
            : `General market intelligence · no ${workName}-specific stories`}
        </div>
        {isLoading ? (
          <div className="h-12 flex items-center justify-center" style={{ color: 'rgba(255,255,255,0.2)', fontSize: '10px' }}>Fetching intelligence…</div>
        ) : shown.length === 0 ? (
          <div className="flex items-center justify-center py-4 gap-2">
            <Newspaper className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.12)' }} />
            <p className="text-[10px]" style={{ color: 'rgba(255,255,255,0.28)' }}>No relevant news found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {shown.map(({ item, score }) => {
              const classification = classifyNewsItem(item.title, item.summary ?? '');
              const isInterview = classification.type === 'INTERVIEW';
              const sc = sourceColor(item.source || '');
              const aiScore = (item as any).aiScore;
              return (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded p-2.5 transition-all"
                  style={{
                    backgroundColor: isInterview ? '#a78bfa08' : 'rgba(255,255,255,0.02)',
                    border: `1px solid ${isInterview ? '#a78bfa25' : score > 0 ? `${eraColors.border}25` : 'rgba(255,255,255,0.06)'}`,
                    textDecoration: 'none',
                    borderLeft: score > 0 ? `3px solid ${eraColors.border}60` : `3px solid rgba(255,255,255,0.06)`,
                  }}
                  onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)')}
                  onMouseLeave={e => (e.currentTarget.style.backgroundColor = isInterview ? '#a78bfa08' : 'rgba(255,255,255,0.02)')}
                >
                  <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                    <span className="text-[8px] px-1.5 py-0.5 rounded uppercase tracking-wider flex-shrink-0"
                      style={{ backgroundColor: `${classification.color}18`, color: classification.color, border: `1px solid ${classification.color}30` }}>
                      {classification.type}
                    </span>
                    <span className="flex items-center gap-1 text-[8px] px-1.5 py-0.5 rounded flex-shrink-0"
                      style={{ backgroundColor: `${sc}12`, color: sc, border: `1px solid ${sc}28` }}>
                      <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: sc, display: 'inline-block' }} />
                      {item.source || 'News'}
                    </span>
                    {aiScore !== null && aiScore >= 6 && (
                      <span className="text-[7px] tabular-nums" style={{ color: aiScore >= 8 ? '#4ade80' : 'rgba(255,255,255,0.32)', fontFamily: 'monospace' }}>
                        AI {aiScore.toFixed(1)}
                      </span>
                    )}
                    <span className="ml-auto text-[8px]" style={{ color: 'rgba(255,255,255,0.2)' }}>
                      {item.publishedAt ? new Date(item.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug line-clamp-2" style={{ color: score > 0 ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.45)' }}>
                    {item.title}
                  </p>
                  {item.summary && (
                    <p className="text-[9px] mt-1 line-clamp-1" style={{ color: 'rgba(255,255,255,0.35)' }}>{item.summary}</p>
                  )}
                </a>
              );
            })}
          </div>
        )}
        <p className="text-[7px] mt-2" style={{ color: 'rgba(255,255,255,0.2)' }}>
          AI-scored · {creatorNames.length > 0 ? `Tracking ${creatorNames.slice(0,2).join(', ')}` : `Tracking ${workName} + related`} · refreshes every 2h
        </p>
      </div>
    </Panel>
  );
}

function GradeSpreadPanel({ grades, eraColors, priceHistory = [], censusNarrative, survivorBias }: { grades: GradePrice[]; eraColors: ReturnType<typeof getEraColors>; priceHistory?: HistoryEntry[]; censusNarrative?: string | null; survivorBias?: string | null }) {

  const gradeTrendPct = useMemo(() => {
    const map: Record<string, number> = {};
    const byGrade: Record<string, HistoryEntry[]> = {};
    for (const h of priceHistory) {
      (byGrade[h.grade] ||= []).push(h);
    }
    for (const [grade, entries] of Object.entries(byGrade)) {
      const s = [...entries].sort((a, b) => a.observedAt.localeCompare(b.observedAt));
      if (s.length < 2) continue;
      const first = s[0].priceCents;
      const last  = s[s.length - 1].priceCents;
      if (first === 0) continue;
      map[grade] = ((last - first) / first) * 100;
    }
    return map;
  }, [priceHistory]);

  const trendBarColor = (grade: string, isAnchor: boolean, isRaw: boolean): string => {
    const pct = gradeTrendPct[grade];
    if (pct == null) return isAnchor ? eraColors.border : isRaw ? 'rgba(255,255,255,0.2)' : `${eraColors.border}50`;
    if (pct > 2)  return isAnchor ? '#22c55e' : '#22c55e90';
    if (pct < -2) return isAnchor ? '#ef4444' : '#ef444490';
    return isAnchor ? '#eab308' : '#eab30880';
  };

  const trendTextColor = (grade: string, fallback: string): string => {
    const pct = gradeTrendPct[grade];
    if (pct == null) return fallback;
    if (pct > 2)  return '#4ade80';
    if (pct < -2) return '#f87171';
    return '#fde68a';
  };

  const sorted = useMemo(() => {
    return [...grades]
      .sort((a, b) => {
        const ai = GRADE_ORDER.indexOf(a.grade); const bi = GRADE_ORDER.indexOf(b.grade);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      })
      .filter(g => g.priceCents > 0);
  }, [grades]);

  if (sorted.length === 0) return null;

  const ceiling = sorted.find(g => g.grade === '9.8')?.priceCents ?? sorted[0].priceCents;
  const rawEntry = sorted.find(g => g.grade === 'RAW');
  const rawFloor = rawEntry?.priceCents ?? 0;
  const maxPrice = sorted[0].priceCents;
  const liquidGrades = sorted.filter(g => (g.salesVolume ?? 0) > 0).length;
  const spreadMultiple = rawFloor > 0 ? (ceiling / rawFloor) : null;

  // Grade-to-grade delta: % change from the next lower grade
  const gradeDelta = (idx: number): number | null => {
    if (idx >= sorted.length - 1) return null;
    const curr = sorted[idx].priceCents;
    const lower = sorted[idx + 1].priceCents;
    if (!lower) return null;
    return ((curr - lower) / lower) * 100;
  };

  // Premium vs raw floor
  const rawPremium = (priceCents: number): number | null => {
    if (!rawFloor || rawFloor === 0) return null;
    return ((priceCents - rawFloor) / rawFloor) * 100;
  };

  const fmtPct = (v: number | null, showPlus = true): string => {
    if (v == null) return '—';
    return (showPlus && v > 0 ? '+' : '') + v.toFixed(0) + '%';
  };

  const fmtMultiple = (v: number | null): string => {
    if (v == null || v <= 0) return '—';
    return v >= 10 ? `${v.toFixed(0)}×` : `${v.toFixed(1)}×`;
  };

  // Color for premium column — more premium = warmer
  const premiumColor = (pct: number | null): string => {
    if (pct == null) return 'rgba(255,255,255,0.25)';
    if (pct > 2000) return '#f87171';
    if (pct > 500)  return '#fb923c';
    if (pct > 100)  return '#fde68a';
    if (pct > 0)    return '#86efac';
    return 'rgba(255,255,255,0.3)';
  };

  // Top inflection points — biggest grade-to-grade step jumps
  const topInflections = useMemo(() => {
    return sorted
      .map((g, idx) => {
        const delta = gradeDelta(idx);
        if (delta == null || delta <= 0) return null;
        const lower = sorted[idx + 1];
        return { from: lower.grade, to: g.grade, delta, toCents: g.priceCents };
      })
      .filter(Boolean)
      .sort((a, b) => b!.delta - a!.delta)
      .slice(0, 4) as { from: string; to: string; delta: number; toCents: number }[];
  }, [sorted]);

  // Compression zones — adjacent grades within 8% of each other
  const compressionZones = useMemo(() => {
    const zones: { low: string; high: string; pct: number }[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const delta = gradeDelta(i);
      if (delta != null && delta >= 0 && delta < 8) {
        zones.push({ low: sorted[i + 1].grade, high: sorted[i].grade, pct: delta });
      }
    }
    return zones;
  }, [sorted]);

  // Sweet spot — highest volume grade at or below median price
  const sweetSpotGrade = useMemo(() => {
    const withVol = sorted.filter(g => (g.salesVolume ?? 0) > 0);
    if (withVol.length === 0) return null;
    const medianPrice = sorted[Math.floor(sorted.length / 2)]?.priceCents ?? 0;
    const accessible = withVol.filter(g => g.priceCents <= medianPrice * 1.25);
    if (accessible.length === 0) return withVol.sort((a, b) => (b.salesVolume as number) - (a.salesVolume as number))[0];
    return accessible.sort((a, b) => (b.salesVolume as number) - (a.salesVolume as number))[0];
  }, [sorted]);

  // Trophy gap — step from 9.2 to 9.4 (entry to trophy tier boundary)
  const trophyGapPct = useMemo(() => {
    const g94 = sorted.find(g => g.grade === '9.4');
    const g92 = sorted.find(g => g.grade === '9.2');
    if (!g94 || !g92 || g92.priceCents === 0) return null;
    return ((g94.priceCents - g92.priceCents) / g92.priceCents) * 100;
  }, [sorted]);

  // 9.8→9.6 crown gap
  const crownGapPct = useMemo(() => {
    const g98 = sorted.find(g => g.grade === '9.8');
    const g96 = sorted.find(g => g.grade === '9.6');
    if (!g98 || !g96 || g96.priceCents === 0) return null;
    return ((g98.priceCents - g96.priceCents) / g96.priceCents) * 100;
  }, [sorted]);

  return (
    <Panel title="Grade Spread" icon={<BarChart2 className="w-3.5 h-3.5" />} eraColors={eraColors}>

      {/* ── Summary header ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-4 gap-3 mb-4 pb-3" style={{ borderBottom: `1px solid ${eraColors.border}15` }}>
        {[
          { label: 'RAW Floor', value: rawFloor > 0 ? fmt(rawFloor) : '—', sub: 'ungraded baseline' },
          { label: '9.8 Ceiling', value: fmt(ceiling), sub: 'sovereign anchor', accent: eraColors.border },
          { label: 'Spread', value: fmtMultiple(spreadMultiple), sub: rawFloor > 0 ? 'RAW → 9.8 multiple' : 'no raw price', accent: spreadMultiple && spreadMultiple > 10 ? '#f87171' : '#fde68a' },
          { label: 'Liquid Grades', value: liquidGrades > 0 ? `${liquidGrades} of ${sorted.length}` : `${sorted.length} priced`, sub: liquidGrades > 0 ? 'have sales volume' : 'volume unknown' },
        ].map(({ label, value, sub, accent }) => (
          <div key={label} className="flex flex-col gap-0.5">
            <div className="text-[8px] uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.76)' }}>{label}</div>
            <div className="text-[13px]" style={{ color: accent || '#fff', fontFamily: 'monospace' }}>{value}</div>
            <div className="text-[8px]" style={{ color: 'rgba(255,255,255,0.2)' }}>{sub}</div>
          </div>
        ))}
      </div>

      {/* ── Column headers ──────────────────────────────────────────────── */}
      <div className="grid items-center gap-2 pb-1.5 mb-1" style={{
        gridTemplateColumns: '4.5rem 1fr 5.5rem 5.5rem 4rem 3.5rem',
        borderBottom: `1px solid rgba(255,255,255,0.06)`,
      }}>
        {['Grade', '', 'Price', 'vs RAW', 'Step ↑', 'Volume'].map(h => (
          <span key={h} className="text-[8px] uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.48)', textAlign: h === '' ? 'left' : 'right' }}>{h}</span>
        ))}
      </div>

      {/* ── Grade rows ──────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-0.5">
        {sorted.map((g, idx) => {
          const isAnchor   = g.grade === '9.8';
          const isRaw      = g.grade === 'RAW';
          const barW       = maxPrice > 0 ? Math.max(2, (g.priceCents / maxPrice) * 100) : 0;
          const prem       = rawPremium(g.priceCents);
          const delta      = gradeDelta(idx);
          const hasVol     = (g.salesVolume ?? 0) > 0;

          return (
            <div
              key={g.grade}
              className="grid items-center gap-2 rounded px-1 py-1.5"
              style={{
                gridTemplateColumns: '4.5rem 1fr 5.5rem 5.5rem 4rem 3.5rem',
                backgroundColor: isAnchor ? `${eraColors.border}0a` : 'transparent',
                borderLeft: isAnchor ? `2px solid ${eraColors.border}60` : '2px solid transparent',
              }}
            >
              {/* Grade label */}
              <div className="flex items-center gap-1">
                <span
                  className="text-[10px]"
                  style={{ color: isAnchor ? eraColors.border : isRaw ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.65)', fontFamily: 'monospace' }}
                >
                  {isRaw ? 'RAW' : `CGC ${g.grade}`}
                </span>
                {isAnchor && <span className="text-[7px] px-0.5 rounded" style={{ backgroundColor: `${eraColors.border}20`, color: `${eraColors.border}cc` }}>anchor</span>}
              </div>

              {/* Price bar */}
              <div className="flex items-center gap-1 min-w-0">
                <div className="relative flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.05)' }}>
                  <div
                    className="absolute left-0 top-0 bottom-0 rounded-full"
                    style={{
                      width: `${barW}%`,
                      backgroundColor: trendBarColor(g.grade, isAnchor, isRaw),
                    }}
                  />
                </div>
              </div>

              {/* Price */}
              <div className="text-right">
                <span className="text-[11px]" style={{ fontFamily: 'monospace', color: trendTextColor(g.grade, isAnchor ? '#fff' : 'rgba(255,255,255,0.75)') }}>
                  {fmt(g.priceCents)}
                </span>
                {g.observedAt && (
                  <div className="text-[7px]" style={{ color: 'rgba(255,255,255,0.2)' }}>
                    {new Date(g.observedAt).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })}
                  </div>
                )}
              </div>

              {/* vs RAW premium */}
              <div className="text-right">
                {isRaw ? (
                  <span className="text-[9px]" style={{ color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>floor</span>
                ) : (
                  <span className="text-[10px]" style={{ color: premiumColor(prem), fontFamily: 'monospace' }}>
                    {fmtPct(prem)}
                  </span>
                )}
              </div>

              {/* Step up from next lower grade */}
              <div className="text-right">
                {delta != null ? (
                  <span className="text-[9px]" style={{ color: delta > 50 ? '#fde68a' : 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>
                    {fmtPct(delta)}
                  </span>
                ) : (
                  <span className="text-[9px]" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>—</span>
                )}
              </div>

              {/* Volume */}
              <div className="text-right">
                {hasVol ? (
                  <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.55)', fontFamily: 'monospace' }}>
                    {(g.salesVolume as number).toLocaleString()}
                  </span>
                ) : (
                  <span className="text-[9px]" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>—</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Analytics bottom ────────────────────────────────────────────── */}
      <div className="mt-4 pt-3 grid grid-cols-3 gap-4" style={{ borderTop: `1px solid ${eraColors.border}12` }}>

        {/* KEY INFLECTIONS — biggest grade-to-grade value jumps */}
        <div>
          <div className="text-[8px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.48)' }}>Key Inflections</div>
          {topInflections.length === 0 ? (
            <div className="text-[8px]" style={{ color: 'rgba(255,255,255,0.42)', fontFamily: 'monospace' }}>insufficient grade data</div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {topInflections.map((inf, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-[9px]" style={{ color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>
                      {inf.from === 'RAW' ? 'RAW' : `${inf.from}`}
                    </span>
                    <span className="text-[8px]" style={{ color: 'rgba(255,255,255,0.40)' }}>→</span>
                    <span className="text-[9px]" style={{ color: inf.delta > 100 ? '#f87171' : inf.delta > 40 ? '#fde68a' : '#86efac', fontFamily: 'monospace' }}>
                      {inf.to === 'RAW' ? 'RAW' : `${inf.to}`}
                    </span>
                  </div>
                  <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(255,255,255,0.05)' }} />
                  <span className="text-[10px] shrink-0" style={{
                    fontFamily: 'monospace',
                    color: inf.delta > 100 ? '#f87171' : inf.delta > 40 ? '#fde68a' : '#86efac',
                  }}>+{inf.delta.toFixed(0)}%</span>
                </div>
              ))}
            </div>
          )}
          {trophyGapPct != null && (
            <div className="mt-2 pt-2" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="text-[7px] uppercase tracking-wider mb-1" style={{ color: 'rgba(255,255,255,0.42)' }}>Trophy boundary</div>
              <div className="flex items-center gap-2">
                <span className="text-[8px]" style={{ color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>9.2 → 9.4</span>
                <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(255,255,255,0.05)' }} />
                <span className="text-[9px]" style={{ color: trophyGapPct > 30 ? '#f59e0b' : 'rgba(255,255,255,0.4)', fontFamily: 'monospace' }}>
                  {trophyGapPct > 0 ? '+' : ''}{trophyGapPct.toFixed(0)}%
                </span>
              </div>
              {crownGapPct != null && (
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[8px]" style={{ color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>9.6 → 9.8</span>
                  <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(255,255,255,0.05)' }} />
                  <span className="text-[9px]" style={{ color: crownGapPct > 30 ? '#f59e0b' : 'rgba(255,255,255,0.4)', fontFamily: 'monospace' }}>
                    {crownGapPct > 0 ? '+' : ''}{crownGapPct.toFixed(0)}%
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* GRADE MOMENTUM — per-grade trend from price history */}
        <div>
          <div className="text-[8px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.48)' }}>Grade Momentum</div>
          {Object.keys(gradeTrendPct).length === 0 ? (
            <div className="text-[8px]" style={{ color: 'rgba(255,255,255,0.42)', fontFamily: 'monospace' }}>no history data</div>
          ) : (
            <div className="flex flex-wrap gap-1">
              {sorted.map(g => {
                const pct = gradeTrendPct[g.grade];
                if (pct == null) return null;
                const up   = pct > 2;
                const down = pct < -2;
                const color = up ? '#4ade80' : down ? '#f87171' : '#fde68a';
                const arrow = up ? '↑' : down ? '↓' : '→';
                return (
                  <div
                    key={g.grade}
                    className="flex items-center gap-0.5 px-1.5 py-0.5 rounded"
                    style={{ backgroundColor: `${color}10`, border: `1px solid ${color}25` }}
                  >
                    <span className="text-[8px]" style={{ color: 'rgba(255,255,255,0.70)', fontFamily: 'monospace' }}>
                      {g.grade === 'RAW' ? 'RAW' : g.grade}
                    </span>
                    <span className="text-[9px]" style={{ color }}>{arrow}</span>
                    <span className="text-[8px]" style={{ color, fontFamily: 'monospace' }}>
                      {pct > 0 ? '+' : ''}{pct.toFixed(0)}%
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          {sweetSpotGrade && (
            <div className="mt-2 pt-2" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="text-[7px] uppercase tracking-wider mb-1" style={{ color: 'rgba(255,255,255,0.42)' }}>Volume sweet spot</div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[11px]" style={{ fontFamily: 'monospace', color: eraColors.border }}>
                  {sweetSpotGrade.grade === 'RAW' ? 'RAW' : `CGC ${sweetSpotGrade.grade}`}
                </span>
                <span className="text-[9px]" style={{ color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace' }}>
                  {fmt(sweetSpotGrade.priceCents)}
                </span>
                <span className="text-[8px]" style={{ color: 'rgba(255,255,255,0.76)', fontFamily: 'monospace' }}>
                  {(sweetSpotGrade.salesVolume as number).toLocaleString()} sales
                </span>
              </div>
              <div className="text-[7px] mt-0.5" style={{ color: 'rgba(255,255,255,0.2)' }}>
                highest liquidity at accessible price tier
              </div>
            </div>
          )}
        </div>

        {/* SPREAD INTELLIGENCE — compression zones + narrative */}
        <div>
          <div className="text-[8px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.48)' }}>Spread Intelligence</div>
          <div className="flex flex-col gap-1.5">
            {spreadMultiple != null && spreadMultiple > 1 && (
              <div className="rounded px-2 py-1.5" style={{ backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
                <div className="text-[7px] uppercase tracking-wider mb-0.5" style={{ color: 'rgba(255,255,255,0.2)' }}>Grade sensitivity</div>
                <div className="text-[9px]" style={{ color: 'rgba(255,255,255,0.55)', fontFamily: 'monospace', lineHeight: '1.4' }}>
                  {fmtMultiple(spreadMultiple)} RAW → 9.8 — {spreadMultiple > 50 ? 'extreme: condition is everything on this book' : spreadMultiple > 10 ? 'high: grading adds substantial value' : 'moderate: grade premium exists but not dominant'}
                </div>
              </div>
            )}
            {compressionZones.length > 0 && (
              <div className="rounded px-2 py-1.5" style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="text-[7px] uppercase tracking-wider mb-1" style={{ color: 'rgba(255,255,255,0.2)' }}>Compression zones <span style={{ color: 'rgba(255,255,255,0.12)' }}>&lt;8% step</span></div>
                <div className="flex flex-wrap gap-1">
                  {compressionZones.slice(0, 5).map((z, i) => (
                    <div key={i} className="flex items-center gap-0.5">
                      <span className="text-[8px]" style={{ color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>{z.low}–{z.high}</span>
                      <span className="text-[7px]" style={{ color: 'rgba(255,255,255,0.40)', fontFamily: 'monospace' }}>{z.pct.toFixed(0)}%</span>
                    </div>
                  ))}
                </div>
                <div className="text-[7px] mt-1" style={{ color: 'rgba(255,255,255,0.42)' }}>
                  compressed grades: grading premium absorbed into bid-ask noise
                </div>
              </div>
            )}
            <div className="text-[7px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.42)' }}>
              vs RAW = premium above ungraded · Step ↑ = lift from next lower grade · Volume from PriceCharting
            </div>
          </div>
        </div>

      </div>
      <AISectionBlock text={censusNarrative} accentColor="#8fadc7" label="Census Intelligence" />
      <AISectionBlock text={survivorBias} accentColor="#b87333" label="Supply Analysis" />
    </Panel>
  );
}

function RecentSalesPanel({ sales, saleIntelligence, priceHistory, eraColors }: {
  sales: SaleRecord[];
  saleIntelligence: { totalSales: number; lastSaleDate: string | null; daysSinceLastSale: number | null; confidenceWeightedMeanPrice: number | null; } | null;
  priceHistory: HistoryEntry[];
  eraColors: ReturnType<typeof getEraColors>;
}) {
  const fmtPrice = (cents: number) =>
    `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const cwmp = saleIntelligence?.confidenceWeightedMeanPrice;
  const totalSales = saleIntelligence?.totalSales ?? 0;
  const daysSince = saleIntelligence?.daysSinceLastSale;

  // Build per-grade price activity from priceHistory (fallback when no real sales)
  const gradeActivity = useMemo(() => {
    if (sales.length > 0 || priceHistory.length === 0) return [];
    const byGrade: Record<string, HistoryEntry[]> = {};
    for (const h of priceHistory) {
      if (!byGrade[h.grade]) byGrade[h.grade] = [];
      byGrade[h.grade].push(h);
    }
    return GRADE_ORDER
      .filter(g => byGrade[g]?.length > 0)
      .map(g => {
        const sorted = [...byGrade[g]].sort((a, b) =>
          new Date(b.observedAt).getTime() - new Date(a.observedAt).getTime()
        );
        const latest = sorted[0];
        const prev = sorted[1] ?? null;
        const deltaPct = prev && prev.priceCents > 0
          ? ((latest.priceCents - prev.priceCents) / prev.priceCents) * 100
          : null;
        return { grade: g, latest, prev, deltaPct };
      });
  }, [sales, priceHistory]);

  const [actionNote, setActionNote] = useState<string | null>(null);
  const showNote = (msg: string) => {
    setActionNote(msg);
    setTimeout(() => setActionNote(null), 2200);
  };

  const VENUE_COLORS: Record<string, string> = {
    ebay: '#60a5fa', 'comic link': '#4ade80', comiclink: '#4ade80',
    heritage: '#fbbf24', goldin: '#a78bfa', mycomicshop: '#34d399',
  };
  const venueColor = (v: string) => {
    const k = v.toLowerCase().trim();
    for (const [key, color] of Object.entries(VENUE_COLORS)) {
      if (k.includes(key)) return color;
    }
    return 'rgba(255,255,255,0.42)';
  };

  // Sales sparkline: chronological price points
  const sparklineOptions = useMemo<Highcharts.Options | null>(() => {
    if (sales.length < 2) return null;
    const sorted = [...sales]
      .filter(s => s.priceCents > 0 && s.soldAt)
      .sort((a, b) => new Date(a.soldAt!).getTime() - new Date(b.soldAt!).getTime());
    if (sorted.length < 2) return null;
    const prices = sorted.map(s => +(s.priceCents / 100).toFixed(2));
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const trend = prices[prices.length - 1] - prices[0];
    const lineColor = trend >= 0 ? '#4ade80' : '#f87171';
    return {
      chart: { backgroundColor: 'transparent', height: 72, margin: [4, 4, 4, 4], animation: false },
      title: { text: undefined }, credits: { enabled: false }, legend: { enabled: false },
      xAxis: { visible: false },
      yAxis: { visible: false, min: minP * 0.92, max: maxP * 1.08 },
      tooltip: {
        enabled: true, backgroundColor: 'rgba(10,15,26,0.95)', borderColor: lineColor + '60',
        style: { color: '#fff', fontSize: '10px' },
        formatter: function(this: any) { return `$${Number(this.y).toFixed(2)}`; },
      },
      plotOptions: { series: { animation: false } },
      series: [{
        type: 'line',
        data: prices,
        lineWidth: 1.5,
        color: lineColor,
        marker: { enabled: sorted.length <= 10, radius: 2, fillColor: lineColor },
        fillColor: {
          linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
          stops: [[0, lineColor + '30'], [1, lineColor + '04']],
        },
      }],
    };
  }, [sales]);

  // Venue distribution for donut
  const venueDonut = useMemo(() => {
    if (sales.length === 0) return [];
    const counts: Record<string, number> = {};
    for (const s of sales) {
      const raw = s.venue?.replace(/^(ARTICLE|INDEX):/, '') ?? 'Unknown';
      const key = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({
      name, count,
      color: venueColor(name),
      pct: Math.round((count / sales.length) * 100),
    }));
  }, [sales]);

  // Grade evidence bar — which grades have price history
  const gradesWithData = useMemo(() => {
    const grades = new Set(priceHistory.filter(h => h.priceCents > 0).map(h => h.grade));
    return ['RAW','4.0','6.0','8.0','9.2','9.4','9.6','9.8'].map(g => ({
      grade: g, hasData: grades.has(g),
    }));
  }, [priceHistory]);

  return (
    <Panel title="Recent Sales" icon={<Activity className="w-3.5 h-3.5" />} eraColors={eraColors}>

      {/* ── Intelligence strip ── */}
      {totalSales > 0 && (
        <div className="rounded-lg mb-4 p-3" style={{ background: `linear-gradient(135deg, ${eraColors.border}0d, rgba(0,0,0,0.3))`, border: `1px solid ${eraColors.border}28` }}>
          <div className="flex items-start gap-4 flex-wrap">
            <div>
              <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '8px', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>Recorded Sales</div>
              <div style={{ color: '#fff', fontSize: '22px', fontFamily: 'monospace', lineHeight: 1 }}>{totalSales}</div>
            </div>
            {cwmp && cwmp > 0 && (
              <div>
                <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '8px', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>Conf.-Weighted Avg</div>
                <div style={{ color: eraColors.border, fontSize: '22px', fontFamily: 'monospace', lineHeight: 1 }}>{fmtPrice(cwmp)}</div>
              </div>
            )}
            {daysSince !== null && daysSince !== undefined && (
              <div>
                <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: '8px', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>
                  Days Since Last Sale
                </div>
                <div style={{ color: daysSince > 730 ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.75)', fontSize: '22px', fontFamily: 'monospace', lineHeight: 1 }}>
                  {daysSince.toLocaleString()}
                </div>
              </div>
            )}
          </div>

          {/* Sparkline + venue row */}
          {sparklineOptions && (
            <div className="flex gap-3 mt-3 pt-3" style={{ borderTop: `1px solid ${eraColors.border}18` }}>
              {/* Sparkline */}
              <div className="flex-1 min-w-0">
                <div style={{ color: 'rgba(255,255,255,0.2)', fontSize: '7px', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 3 }}>Price Trajectory</div>
                <HighchartsReact highcharts={Highcharts} options={sparklineOptions} />
              </div>
              {/* Venue donut / list */}
              {venueDonut.length > 0 && (
                <div style={{ flexShrink: 0, minWidth: '80px' }}>
                  <div style={{ color: 'rgba(255,255,255,0.2)', fontSize: '7px', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>By Venue</div>
                  <div className="space-y-1">
                    {venueDonut.slice(0, 4).map(v => (
                      <div key={v.name} className="flex items-center gap-1.5">
                        <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: v.color, flexShrink: 0 }} />
                        <div style={{ flex: 1, height: '3px', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '2px', overflow: 'hidden' }}>
                          <div style={{ width: `${v.pct}%`, height: '100%', backgroundColor: v.color, borderRadius: '2px' }} />
                        </div>
                        <span style={{ fontSize: '7px', color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace', flexShrink: 0 }}>{v.pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Grade coverage strip */}
          <div className="flex gap-1 mt-3 pt-2" style={{ borderTop: `1px solid rgba(255,255,255,0.06)` }}>
            {gradesWithData.map(({ grade, hasData }) => (
              <div key={grade} className="flex-1 rounded-sm py-1 text-center"
                style={{ backgroundColor: hasData ? `${eraColors.border}22` : 'rgba(255,255,255,0.03)', border: `1px solid ${hasData ? eraColors.border + '40' : 'rgba(255,255,255,0.06)'}` }}>
                <div style={{ fontSize: '6px', color: hasData ? eraColors.border : 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>{grade}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Action bar ────────────────────────────────────── */}
      <div className="flex items-center gap-2 mb-4">
        {[
          { label: 'Watch', icon: '◎', color: '#fbbf24', msg: 'Watchlist — coming soon' },
          { label: 'Alert', icon: '◈', color: '#38bdf8', msg: 'Price alerts — coming soon' },
          { label: 'Compare', icon: '⊞', color: '#a78bfa', msg: 'Grade comparison — scroll to Grade Spread' },
        ].map(({ label, icon, color, msg }) => (
          <button key={label} onClick={() => showNote(msg)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-[9px] uppercase tracking-widest transition-all"
            style={{
              backgroundColor: `${color}10`,
              border: `1px solid ${color}35`,
              color,
              cursor: 'pointer',
              letterSpacing: '0.1em',
            }}
            onMouseEnter={e => (e.currentTarget.style.backgroundColor = `${color}1e`)}
            onMouseLeave={e => (e.currentTarget.style.backgroundColor = `${color}10`)}
          >
            <span style={{ fontFamily: 'monospace', fontSize: '10px' }}>{icon}</span>
            {label}
          </button>
        ))}
        {actionNote && (
          <span className="text-[9px] ml-1" style={{ color: 'rgba(255,255,255,0.45)', fontStyle: 'italic' }}>
            {actionNote}
          </span>
        )}
      </div>

      {sales.length === 0 && gradeActivity.length > 0 ? (
        /* ── PriceCharting observation feed (fallback) ── */
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[8px] uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.3)' }}>
              No verified sales · PriceCharting price observations
            </span>
            <span className="text-[8px] px-1.5 py-0.5 rounded" style={{ backgroundColor: '#fbbf2410', color: '#fbbf24', border: '1px solid #fbbf2428' }}>
              Price observations · not individual sales
            </span>
          </div>
          <div className="space-y-1">
            {gradeActivity.map(({ grade, latest, prev, deltaPct }) => {
              const gc = gradeColor(grade);
              const deltaColor = deltaPct === null ? 'rgba(255,255,255,0.25)'
                : deltaPct > 0 ? '#4ade80' : deltaPct < 0 ? '#f87171' : 'rgba(255,255,255,0.4)';
              const deltaLabel = deltaPct === null ? '—'
                : `${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(2)}%`;
              const obsDate = new Date(latest.observedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
              return (
                <div key={grade} className="flex items-center gap-2 px-2.5 py-1.5 rounded"
                  style={{ backgroundColor: `${gc}08`, border: `1px solid ${gc}18` }}>
                  {/* Grade badge */}
                  <span className="text-[10px] w-10 text-center shrink-0 rounded px-1 py-0.5 tabular-nums"
                    style={{ backgroundColor: `${gc}18`, color: gc, fontFamily: 'monospace', border: `1px solid ${gc}30` }}>
                    {grade === 'RAW' ? 'RAW' : grade}
                  </span>
                  {/* Price */}
                  <span className="text-[11px] flex-1 tabular-nums" style={{ color: 'rgba(255,255,255,0.8)', fontFamily: 'monospace' }}>
                    {fmtPrice(latest.priceCents)}
                  </span>
                  {/* Prev price subtle */}
                  {prev && (
                    <span className="text-[9px] tabular-nums hidden sm:block" style={{ color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>
                      {fmtPrice(prev.priceCents)}
                    </span>
                  )}
                  {/* Delta */}
                  <span className="text-[10px] w-16 text-right tabular-nums shrink-0" style={{ color: deltaColor, fontFamily: 'monospace' }}>
                    {deltaLabel}
                  </span>
                  {/* Date */}
                  <span className="text-[8px] w-20 text-right shrink-0" style={{ color: 'rgba(255,255,255,0.2)' }}>
                    {obsDate}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : sales.length === 0 ? (
        <p className="text-xs text-center py-4" style={{ color: 'rgba(255,255,255,0.76)' }}>
          No recorded sales yet
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr style={{ borderBottom: `1px solid ${eraColors.border}20` }}>
                {['Date', 'Grade', 'Venue', 'Sale Price', 'vs FMV'].map(h => (
                  <th key={h} className="text-left pb-2 pr-4 last:pr-0"
                    style={{ color: 'rgba(255,255,255,0.3)', fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 500 }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sales.map((s, i) => {
                const date = s.soldAt ? new Date(s.soldAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
                const price = s.priceCents > 0 ? fmtPrice(s.priceCents) : '—';
                const rawVenue = s.venue?.replace(/^(ARTICLE|INDEX):/, '') ?? '';
                const venue = rawVenue ? rawVenue.charAt(0).toUpperCase() + rawVenue.slice(1).toLowerCase() : '—';
                const linkUrl = s.sourceUrl?.startsWith('ARTICLE:') || s.sourceUrl?.startsWith('INDEX:') ? null : s.sourceUrl;
                const vColor = rawVenue ? venueColor(rawVenue) : 'rgba(255,255,255,0.3)';

                const delta = s.saleDeltaPct;
                const deltaColor = delta === null ? 'rgba(255,255,255,0.3)'
                  : delta >= 0 ? '#4ade80' : '#f87171';
                const deltaLabel = delta === null ? '—'
                  : `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%`;

                return (
                  <tr key={i} style={{ borderBottom: `1px solid rgba(255,255,255,0.04)` }}>
                    <td className="py-2 pr-4" style={{ color: 'rgba(255,255,255,0.70)' }}>{date}</td>
                    <td className="py-2 pr-4">
                      <span className="px-1.5 py-0.5 rounded text-[10px]"
                        style={{ backgroundColor: `${eraColors.border}18`, color: eraColors.border, fontFamily: 'monospace' }}>
                        CGC {s.grade}
                      </span>
                    </td>
                    <td className="py-2 pr-4">
                      <span className="flex items-center gap-1.5">
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: vColor, display: 'inline-block', flexShrink: 0 }} />
                        <span style={{ color: 'rgba(255,255,255,0.68)' }}>{venue}</span>
                      </span>
                    </td>
                    <td className="py-2 pr-4" style={{ color: 'rgba(255,255,255,0.85)', fontFamily: 'monospace' }}>{price}</td>
                    <td className="py-2" style={{ color: deltaColor, fontFamily: 'monospace', fontSize: '11px' }}>{deltaLabel}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

const RANK_MEDAL = ['#fbbf24', '#94a3b8', '#c97c3a', 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0.25)', 'rgba(255,255,255,0.2)', 'rgba(255,255,255,0.15)', 'rgba(255,255,255,0.12)'];
const RANK_LABEL_TEXT = ['APEX', 'NEAR-APEX', 'BLUE CHIP', 'MID-TIER', 'ENTRY'];

// ── Sub-components for SeriesRankPanel ─────────────────────────────────────────

function CoverFilmstrip({ issues, currentId, eraColors }: {
  issues: RelatedIssue[]; currentId: string; eraColors: ReturnType<typeof getEraColors>;
}) {
  const bp = (s: RelatedIssue) => s.sovPriceCents || s.fmv98Cents || 0;
  const top10 = issues.slice(0, 10);
  if (top10.length < 2) return null;
  const maxP = bp(top10[0]) || 1;
  const MIN_W = 38, MAX_W = 76;
  return (
    <div className="mb-4">
      <div className="text-[7px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.18)', letterSpacing: '0.12em' }}>
        Value Leaders · Best Grade · Top {top10.length}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
        {top10.map((s, i) => {
          const isCurrent = s.id === currentId;
          const isPeak = i === 0;
          const frac = bp(s) / maxP;
          const w = Math.round(MIN_W + frac * (MAX_W - MIN_W));
          const h = Math.round(w * 1.52);
          const coverUrl = proxyCoverUrl(s.coverImageUrl);
          const borderCol = isCurrent ? eraColors.border : isPeak ? '#fbbf24' : 'rgba(255,255,255,0.08)';
          const shadow = isCurrent
            ? `0 0 10px ${eraColors.border}66, 0 0 20px ${eraColors.border}22`
            : isPeak ? '0 0 8px #fbbf2444' : 'none';
          return (
            <Link key={s.id} href={`/asset/equity/${s.id}`} style={{ textDecoration: 'none', flexShrink: 0 }}>
              <div style={{ width: `${w}px` }}>
                {/* Cover image */}
                <div className="relative rounded overflow-hidden"
                  style={{ width: `${w}px`, height: `${h}px`, border: `1.5px solid ${borderCol}`, boxShadow: shadow, backgroundColor: `${eraColors.border}10` }}>
                  {coverUrl ? (
                    <img src={coverUrl} alt={`#${s.issueNumber}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  ) : (
                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: `linear-gradient(135deg, ${eraColors.border}18, ${eraColors.border}06)` }}>
                      <span style={{ fontSize: '8px', color: `${eraColors.border}55`, fontFamily: 'monospace' }}>#{s.issueNumber}</span>
                    </div>
                  )}
                  {/* Crown for peak */}
                  {isPeak && (
                    <div className="absolute top-0.5 left-0.5 px-1 rounded-sm"
                      style={{ backgroundColor: '#fbbf24ee', fontSize: '6px', color: '#000', fontFamily: 'monospace', lineHeight: '12px' }}>
                      #1
                    </div>
                  )}
                  {/* VIEWING badge */}
                  {isCurrent && (
                    <div className="absolute bottom-0 left-0 right-0 text-center py-0.5"
                      style={{ backgroundColor: `${eraColors.border}dd`, fontSize: '6px', color: '#000', fontFamily: 'monospace', letterSpacing: '0.05em' }}>
                      VIEWING
                    </div>
                  )}
                  {/* Rank badge for non-peak non-current */}
                  {!isPeak && !isCurrent && (
                    <div className="absolute top-0.5 left-0.5 px-0.5 rounded-sm"
                      style={{ backgroundColor: 'rgba(0,0,0,0.6)', fontSize: '6px', color: 'rgba(255,255,255,0.55)', fontFamily: 'monospace', lineHeight: '11px' }}>
                      {i + 1}
                    </div>
                  )}
                </div>
                {/* Below cover: issue number + price */}
                <div className="mt-0.5 text-center">
                  <div style={{ fontSize: '7px', color: isCurrent ? eraColors.border : 'rgba(255,255,255,0.45)', fontFamily: 'monospace' }}>
                    #{s.issueNumber}
                  </div>
                  <div style={{ fontSize: '7px', color: isPeak ? '#fbbf24' : isCurrent ? eraColors.border : 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>
                    {bp(s) > 0 ? fmt(bp(s)) : '—'}
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function ValueSkylineChart({ issues, currentId, eraColors }: {
  issues: RelatedIssue[]; currentId: string; eraColors: ReturnType<typeof getEraColors>;
}) {
  const bp = (s: RelatedIssue) => s.sovPriceCents || s.fmv98Cents || 0;
  const SOV_FLOOR = 4500; // $45.00 in cents
  // Sort chronologically by issue number
  const sorted = useMemo(() => {
    return [...issues]
      .filter(s => bp(s) > 0)
      .sort((a, b) => {
        const na = parseFloat(a.issueNumber) || 0;
        const nb = parseFloat(b.issueNumber) || 0;
        return na - nb;
      });
  }, [issues]);

  if (sorted.length < 2) return null;

  const maxP = Math.max(...sorted.map(bp));
  const peakId = [...sorted].sort((a, b) => bp(b) - bp(a))[0]?.id;

  const SVG_W = 400, SVG_H = 120;
  const PAD_L = 2, PAD_R = 2, PAD_T = 20, PAD_B = 4;
  const chartW = SVG_W - PAD_L - PAD_R;
  const chartH = SVG_H - PAD_T - PAD_B;
  const n = sorted.length;
  const barW = Math.max(2, Math.min(6, Math.floor(chartW / n) - 1));
  const gap = Math.max(1, Math.floor(chartW / n) - barW);
  const totalSlotW = barW + gap;

  // SOV floor Y position
  const sovY = PAD_T + chartH - (SOV_FLOOR / maxP) * chartH;

  return (
    <div className="mb-4 rounded" style={{ border: `1px solid ${eraColors.border}14`, backgroundColor: 'rgba(0,0,0,0.25)', padding: '8px 10px 6px' }}>
      <div className="text-[7px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.18)', letterSpacing: '0.12em' }}>
        Value Topology · Best Available Grade · Chronological
      </div>
      <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} width="100%" height={SVG_H} preserveAspectRatio="none" style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <filter id="skyline-glow-current">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <filter id="skyline-glow-peak">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {/* SOV floor line */}
        {maxP > SOV_FLOOR && (
          <>
            <line x1={PAD_L} y1={sovY} x2={SVG_W - PAD_R} y2={sovY}
              stroke="#fbbf24" strokeWidth="0.5" strokeDasharray="3 4" opacity="0.3" />
            <text x={PAD_L + 2} y={sovY - 2} fontSize="5.5" fill="#fbbf24" opacity="0.45" style={{ fontFamily: 'monospace' }}>$45 SOV</text>
          </>
        )}
        {/* Bars */}
        {sorted.map((s, i) => {
          const isCurrent = s.id === currentId;
          const isPeak = s.id === peakId;
          const barH = Math.max(2, (bp(s) / maxP) * chartH);
          const x = PAD_L + i * totalSlotW + (totalSlotW - barW) / 2;
          const y = PAD_T + chartH - barH;
          const valuePct = bp(s) / maxP;
          const col = isCurrent ? eraColors.border : isPeak ? '#fbbf24'
            : valuePct >= 0.8 ? eraColors.border
            : valuePct >= 0.5 ? `${eraColors.border}99`
            : `${eraColors.border}59`;
          const opacity = isCurrent ? 1 : isPeak ? 0.9 : valuePct >= 0.8 ? 0.85 : valuePct >= 0.5 ? 0.65 : 0.45;
          return (
            <g key={s.id}>
              {/* Bar */}
              <rect x={x} y={y} width={barW} height={barH}
                fill={col} opacity={opacity}
                filter={isCurrent ? 'url(#skyline-glow-current)' : isPeak ? 'url(#skyline-glow-peak)' : undefined}
                rx="0.5"
              />
              {/* Top glow cap for current */}
              {isCurrent && (
                <rect x={x - 1} y={y} width={barW + 2} height={2}
                  fill={eraColors.border} opacity={0.9} rx="0.5" />
              )}
              {/* Label above bar */}
              {isCurrent && (
                <text x={x + barW / 2} y={y - 4} fontSize="6" fill={eraColors.border} textAnchor="middle" opacity={0.95} style={{ fontFamily: 'monospace' }}>▲</text>
              )}
              {isPeak && !isCurrent && (
                <text x={x + barW / 2} y={y - 3} fontSize="5.5" fill="#fbbf24" textAnchor="middle" opacity={0.8} style={{ fontFamily: 'monospace' }}>PEAK</text>
              )}
            </g>
          );
        })}
        {/* Baseline */}
        <line x1={PAD_L} y1={PAD_T + chartH} x2={SVG_W - PAD_R} y2={PAD_T + chartH}
          stroke="rgba(255,255,255,0.08)" strokeWidth="0.5" />
      </svg>
      <div className="flex justify-between mt-1">
        <span style={{ fontSize: '6px', color: 'rgba(255,255,255,0.25)', fontFamily: 'monospace' }}>
          #{sorted[0]?.issueNumber}
        </span>
        <span style={{ fontSize: '6px', color: 'rgba(255,255,255,0.15)', fontFamily: 'monospace' }}>
          {sorted.length} issues · value by issue number
        </span>
        <span style={{ fontSize: '6px', color: 'rgba(255,255,255,0.25)', fontFamily: 'monospace' }}>
          #{sorted[sorted.length - 1]?.issueNumber}
        </span>
      </div>
    </div>
  );
}

function CensusValueScatter({ issues, currentId, eraColors }: {
  issues: RelatedIssue[]; currentId: string; eraColors: ReturnType<typeof getEraColors>;
}) {
  const _bp = (s: RelatedIssue) => s.sovPriceCents || s.fmv98Cents || 0;
  const plotIssues = useMemo(() =>
    issues.filter(s => (s.censusTotal ?? 0) > 0 && _bp(s) > 0),
    [issues]
  );
  if (plotIssues.length < 2) return null;

  const SVG_W = 200, SVG_H = 120;
  const PAD_L = 14, PAD_R = 8, PAD_T = 10, PAD_B = 14;
  const cW = SVG_W - PAD_L - PAD_R;
  const cH = SVG_H - PAD_T - PAD_B;

  const maxFmv = Math.max(...plotIssues.map(_bp));
  const censuses = plotIssues.map(s => s.censusTotal!);
  const minC = Math.min(...censuses), maxC = Math.max(...censuses);
  const logMin = Math.log(Math.max(1, minC));
  const logMax = Math.log(Math.max(2, maxC));

  const toX = (c: number) => PAD_L + ((Math.log(Math.max(1, c)) - logMin) / Math.max(logMax - logMin, 1)) * cW;
  const toY = (fmv: number) => PAD_T + cH - (fmv / maxFmv) * cH;

  // Midpoints for quadrant lines
  const midX = PAD_L + cW / 2;
  const midY = PAD_T + cH / 2;

  return (
    <div className="rounded" style={{ border: `1px solid ${eraColors.border}14`, backgroundColor: 'rgba(0,0,0,0.25)', padding: '8px 10px 6px' }}>
      <div className="text-[7px] uppercase tracking-widest mb-1" style={{ color: 'rgba(255,255,255,0.18)', letterSpacing: '0.12em' }}>
        Supply vs. Demand
      </div>
      <svg viewBox={`0 0 ${SVG_W} ${SVG_H}`} width="100%" height={SVG_H} style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <filter id="scatter-glow">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {/* Quadrant fills */}
        <rect x={PAD_L} y={PAD_T} width={cW / 2} height={cH / 2} fill="#4ade8008" />
        <rect x={midX} y={PAD_T} width={cW / 2} height={cH / 2} fill="#fbbf2408" />
        <rect x={PAD_L} y={midY} width={cW / 2} height={cH / 2} fill="#60a5fa08" />
        <rect x={midX} y={midY} width={cW / 2} height={cH / 2} fill="#f8717108" />
        {/* Quadrant dividers */}
        <line x1={midX} y1={PAD_T} x2={midX} y2={PAD_T + cH} stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" />
        <line x1={PAD_L} y1={midY} x2={PAD_L + cW} y2={midY} stroke="rgba(255,255,255,0.06)" strokeWidth="0.5" />
        {/* Quadrant micro-labels */}
        <text x={PAD_L + 3} y={PAD_T + 8} fontSize="4.5" fill="#4ade80" opacity="0.5" style={{ fontFamily: 'monospace' }}>SCARCE</text>
        <text x={PAD_L + 3} y={PAD_T + 13} fontSize="4.5" fill="#4ade80" opacity="0.5" style={{ fontFamily: 'monospace' }}>+VALUE</text>
        <text x={midX + 3} y={PAD_T + 8} fontSize="4.5" fill="#fbbf24" opacity="0.5" style={{ fontFamily: 'monospace' }}>ABUNDANT</text>
        <text x={midX + 3} y={PAD_T + 13} fontSize="4.5" fill="#fbbf24" opacity="0.5" style={{ fontFamily: 'monospace' }}>+VALUE</text>
        <text x={PAD_L + 3} y={midY + 14} fontSize="4.5" fill="#60a5fa" opacity="0.5" style={{ fontFamily: 'monospace' }}>SCARCE</text>
        <text x={PAD_L + 3} y={midY + 19} fontSize="4.5" fill="#60a5fa" opacity="0.5" style={{ fontFamily: 'monospace' }}>+CHEAP</text>
        <text x={midX + 3} y={midY + 14} fontSize="4.5" fill="#f87171" opacity="0.45" style={{ fontFamily: 'monospace' }}>MASS</text>
        <text x={midX + 3} y={midY + 19} fontSize="4.5" fill="#f87171" opacity="0.45" style={{ fontFamily: 'monospace' }}>MARKET</text>
        {/* Dots for all sibling issues */}
        {plotIssues.map(s => {
          const isCurrent = s.id === currentId;
          const cx = toX(s.censusTotal!);
          const cy = toY(_bp(s));
          return (
            <g key={s.id}>
              {isCurrent && (
                <circle cx={cx} cy={cy} r="8" fill={eraColors.border} opacity="0.12" filter="url(#scatter-glow)" />
              )}
              <circle
                cx={cx} cy={cy}
                r={isCurrent ? 4.5 : 2.5}
                fill={isCurrent ? eraColors.border : `${eraColors.border}55`}
                opacity={isCurrent ? 1 : 0.6}
                filter={isCurrent ? 'url(#scatter-glow)' : undefined}
              />
            </g>
          );
        })}
        {/* Axis labels */}
        <text x={PAD_L} y={SVG_H - 2} fontSize="4.5" fill="rgba(255,255,255,0.2)" style={{ fontFamily: 'monospace' }}>RARE</text>
        <text x={PAD_L + cW - 14} y={SVG_H - 2} fontSize="4.5" fill="rgba(255,255,255,0.2)" style={{ fontFamily: 'monospace' }}>COMMON</text>
        <text x={2} y={PAD_T + 3} fontSize="4.5" fill="rgba(255,255,255,0.2)" style={{ fontFamily: 'monospace' }}>HI</text>
        <text x={2} y={PAD_T + cH - 3} fontSize="4.5" fill="rgba(255,255,255,0.2)" style={{ fontFamily: 'monospace' }}>LO</text>
      </svg>
      <div className="mt-0.5" style={{ fontSize: '6px', color: 'rgba(255,255,255,0.15)', fontFamily: 'monospace', textAlign: 'center' }}>
        X: census pop · Y: 9.8 FMV · {plotIssues.length} issues
      </div>
    </div>
  );
}

function GradeCompressionChart({ currentIssue, peakIssue, eraColors }: {
  currentIssue: RelatedIssue; peakIssue: RelatedIssue; eraColors: ReturnType<typeof getEraColors>;
}) {
  const grades: Array<{ label: string; currentCents: number | null; peakCents: number | null }> = [
    { label: 'RAW',  currentCents: currentIssue.fmvRawCents, peakCents: peakIssue.fmvRawCents },
    { label: '9.4',  currentCents: currentIssue.fmv94Cents,  peakCents: peakIssue.fmv94Cents  },
    { label: '9.6',  currentCents: currentIssue.fmv96Cents,  peakCents: peakIssue.fmv96Cents  },
    { label: '9.8',  currentCents: currentIssue.fmv98Cents,  peakCents: peakIssue.fmv98Cents  },
  ];

  const nonNullCurrent = grades.filter(g => g.currentCents && g.currentCents > 0).length;
  if (nonNullCurrent < 2) return null;

  const isPeakSelf = currentIssue.id === peakIssue.id;

  const maxVal = Math.max(
    ...grades.map(g => Math.max(g.currentCents || 0, g.peakCents || 0))
  );

  const currentLift = currentIssue.fmv98Cents && currentIssue.fmvRawCents && currentIssue.fmvRawCents > 0
    ? (currentIssue.fmv98Cents / currentIssue.fmvRawCents).toFixed(1)
    : null;
  const peakLift = peakIssue.fmv98Cents && peakIssue.fmvRawCents && peakIssue.fmvRawCents > 0
    ? (peakIssue.fmv98Cents / peakIssue.fmvRawCents).toFixed(1)
    : null;

  return (
    <div className="rounded" style={{ border: `1px solid ${eraColors.border}14`, backgroundColor: 'rgba(0,0,0,0.25)', padding: '8px 10px 6px' }}>
      <div className="text-[7px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.18)', letterSpacing: '0.12em' }}>
        Grade Compression
      </div>
      {/* Legend */}
      {!isPeakSelf && (
        <div className="flex gap-3 mb-2">
          <div className="flex items-center gap-1">
            <div className="w-2 h-1.5 rounded-sm" style={{ backgroundColor: eraColors.border }} />
            <span style={{ fontSize: '7px', color: 'rgba(255,255,255,0.45)', fontFamily: 'monospace' }}>This issue</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-2 h-1.5 rounded-sm" style={{ backgroundColor: '#fbbf2460' }} />
            <span style={{ fontSize: '7px', color: 'rgba(255,255,255,0.45)', fontFamily: 'monospace' }}>Series peak</span>
          </div>
        </div>
      )}
      <div className="space-y-1.5">
        {grades.map(({ label, currentCents, peakCents }) => {
          const cW = currentCents && maxVal > 0 ? (currentCents / maxVal) * 100 : 0;
          const pW = peakCents && maxVal > 0 ? (peakCents / maxVal) * 100 : 0;
          return (
            <div key={label}>
              <div className="flex items-center justify-between mb-0.5">
                <span style={{ fontSize: '7px', color: 'rgba(255,255,255,0.35)', fontFamily: 'monospace', width: '22px' }}>{label}</span>
                <div className="flex-1 mx-1.5">
                  {/* Current bar */}
                  <div className="rounded-sm mb-0.5 overflow-hidden" style={{ height: '8px', backgroundColor: 'rgba(255,255,255,0.06)' }}>
                    <div style={{ width: `${cW}%`, height: '100%', backgroundColor: eraColors.border, borderRadius: '2px' }} />
                  </div>
                  {/* Peak bar (only if not same issue) */}
                  {!isPeakSelf && (
                    <div className="rounded-sm overflow-hidden" style={{ height: '8px', backgroundColor: 'rgba(255,255,255,0.06)' }}>
                      <div style={{ width: `${pW}%`, height: '100%', backgroundColor: '#fbbf24', borderRadius: '2px', opacity: 0.72 }} />
                    </div>
                  )}
                </div>
                <div className="text-right" style={{ minWidth: '42px' }}>
                  <div style={{ fontSize: '7px', color: currentCents ? eraColors.border : 'rgba(255,255,255,0.15)', fontFamily: 'monospace' }}>
                    {currentCents ? fmt(currentCents) : '—'}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {/* Lift ratios */}
      <div className="flex gap-3 mt-2 pt-2" style={{ borderTop: `1px solid rgba(255,255,255,0.05)` }}>
        {currentLift && (
          <div>
            <div style={{ fontSize: '6px', color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>THIS ISSUE LIFT</div>
            <div style={{ fontSize: '11px', color: eraColors.border, fontFamily: 'monospace' }}>{currentLift}×</div>
          </div>
        )}
        {peakLift && !isPeakSelf && (
          <div>
            <div style={{ fontSize: '6px', color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>PEAK LIFT</div>
            <div style={{ fontSize: '11px', color: '#fbbf24', fontFamily: 'monospace' }}>{peakLift}×</div>
          </div>
        )}
        {!currentLift && !peakLift && (
          <div style={{ fontSize: '7px', color: 'rgba(255,255,255,0.15)', fontFamily: 'monospace' }}>RAW data unavailable for lift calc</div>
        )}
      </div>
    </div>
  );
}

function SeriesRankPanel({ seriesIssues, currentId, eraColors, seriesName = '', currentEra = '' }: {
  seriesIssues: RelatedIssue[]; currentId: string; eraColors: ReturnType<typeof getEraColors>;
  seriesName?: string; currentEra?: string;
}) {
  const bestPrice = (s: RelatedIssue) => s.sovPriceCents || s.fmv98Cents || 0;

  const ranked = useMemo(() => {
    return [...seriesIssues]
      .filter(s => bestPrice(s) > 0)
      .sort((a, b) => bestPrice(b) - bestPrice(a));
  }, [seriesIssues]);

  if (ranked.length === 0) return null;

  const maxPrice = bestPrice(ranked[0]);
  const currentRank = ranked.findIndex(s => s.id === currentId);
  const currentIssue = ranked.find(s => s.id === currentId);
  const peakIssue = ranked[0];
  const currentPrice = currentIssue ? bestPrice(currentIssue) : 0;
  const deltaFromPeak = currentRank === 0 ? 0 : currentPrice > 0 ? maxPrice - currentPrice : null;
  const shareOfPeak = currentPrice > 0 ? Math.round((currentPrice / maxPrice) * 100) : null;

  // Rank fraction: 0 = first (best), 1 = last (worst)
  const rankFraction = currentRank >= 0 ? currentRank / Math.max(ranked.length - 1, 1) : 0.5;
  const rankColor = currentRank < 0 ? 'rgba(255,255,255,0.3)'
    : rankFraction <= 0.25 ? '#4ade80'
    : rankFraction <= 0.5  ? eraColors.border
    : rankFraction <= 0.75 ? '#fbbf24'
    : '#f87171';

  const beatsPct = currentRank >= 0
    ? Math.round(((ranked.length - 1 - currentRank) / Math.max(ranked.length - 1, 1)) * 100)
    : null;

  const tierIndex = rankFraction <= 0.2 ? 0 : rankFraction <= 0.4 ? 1 : rankFraction <= 0.6 ? 2 : rankFraction <= 0.8 ? 3 : 4;
  const tierLabel = RANK_LABEL_TEXT[tierIndex] || 'ENTRY';

  // Market dominance: this issue's sovereign price / sum of all sovereign prices in series
  const totalMarketCap = ranked.reduce((sum, s) => sum + bestPrice(s), 0);
  const dominancePct = totalMarketCap > 0 && currentPrice > 0
    ? Math.round((currentPrice / totalMarketCap) * 100)
    : null;

  // SVG donut ring for dominance
  const DONUT_R = 28, DONUT_CX = 32, DONUT_CY = 32, DONUT_STROKE = 6;
  const circumference = 2 * Math.PI * DONUT_R;
  const dominanceArc = dominancePct !== null ? (dominancePct / 100) * circumference : 0;

  const top8 = ranked.slice(0, 8);
  const showCurrentOutside = currentRank >= 8 && currentIssue;
  const eraBlurb = ERA_CONTEXT[currentEra] || null;

  const beatsAccent  = beatsPct !== null && beatsPct >= 75 ? '#4ade80' : beatsPct !== null && beatsPct >= 50 ? eraColors.border : '#fbbf24';
  const peakAccent   = deltaFromPeak === 0 ? '#fbbf24' : eraColors.border;
  const shareAccent  = shareOfPeak !== null && shareOfPeak >= 75 ? '#4ade80' : shareOfPeak !== null && shareOfPeak >= 50 ? eraColors.border : '#fbbf24';

  const { data: narrativeData } = useQuery<{ narrative: string | null }>({
    queryKey: ['series-rank-narrative', currentId],
    queryFn: async () => {
      const res = await fetch(`/api/hammer/series-rank-narrative/${currentId}`);
      if (!res.ok) return { narrative: null };
      return res.json();
    },
    staleTime: 86_400_000,
    retry: 1,
    enabled: ranked.length > 1,
  });

  return (
    <Panel title="Series Position" icon={<Trophy className="w-3.5 h-3.5" />} eraColors={eraColors}>

      {/* ── 1. Cover Filmstrip ───────────────────────────────── */}
      <CoverFilmstrip issues={ranked} currentId={currentId} eraColors={eraColors} />

      {/* ── 2. Cinematic header row: Rank + Donut + Stats ───── */}
      <div className="flex items-center gap-4 mb-4 pb-4" style={{ borderBottom: `1px solid ${eraColors.border}12` }}>

        {/* Large rank numeral */}
        <div className="shrink-0 text-center" style={{ minWidth: '64px' }}>
          <div style={{ fontSize: '7px', color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace', letterSpacing: '0.1em', marginBottom: '2px' }}>RANK</div>
          <div style={{ fontSize: '36px', lineHeight: 1, color: rankColor, fontFamily: 'monospace', fontWeight: 500 }}>
            {currentRank >= 0 ? `#${currentRank + 1}` : '—'}
          </div>
          <div style={{ fontSize: '8px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', marginTop: '2px' }}>
            of {ranked.length}
          </div>
          {/* Tier badge */}
          <div className="inline-block mt-1.5 px-1.5 py-0.5 rounded-sm"
            style={{ backgroundColor: `${rankColor}18`, color: rankColor, border: `1px solid ${rankColor}35`, fontSize: '6px', fontFamily: 'monospace', letterSpacing: '0.08em' }}>
            {tierLabel}
          </div>
        </div>

        {/* Market dominance donut */}
        {dominancePct !== null && (
          <div className="shrink-0 flex flex-col items-center">
            <svg width="64" height="64" viewBox="0 0 64 64">
              {/* Background ring */}
              <circle cx={DONUT_CX} cy={DONUT_CY} r={DONUT_R}
                fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={DONUT_STROKE} />
              {/* Dominance arc */}
              <circle cx={DONUT_CX} cy={DONUT_CY} r={DONUT_R}
                fill="none" stroke={rankColor} strokeWidth={DONUT_STROKE}
                strokeDasharray={`${dominanceArc.toFixed(1)} ${circumference.toFixed(1)}`}
                strokeDashoffset={circumference / 4}
                strokeLinecap="round"
                style={{ filter: `drop-shadow(0 0 3px ${rankColor}66)` }}
              />
              {/* Center text */}
              <text x={DONUT_CX} y={DONUT_CY + 1} textAnchor="middle" dominantBaseline="middle"
                fontSize="10" fill={rankColor} style={{ fontFamily: 'monospace', fontWeight: 500 }}>
                {dominancePct}%
              </text>
              <text x={DONUT_CX} y={DONUT_CY + 12} textAnchor="middle"
                fontSize="5" fill="rgba(255,255,255,0.2)" style={{ fontFamily: 'monospace' }}>
                of series
              </text>
            </svg>
            <div style={{ fontSize: '6px', color: 'rgba(255,255,255,0.18)', fontFamily: 'monospace', marginTop: '-4px', textAlign: 'center' }}>
              mkt dominance
            </div>
          </div>
        )}

        {/* Stats column */}
        <div className="flex-1 flex flex-col gap-1.5">
          {[
            {
              label: 'Beats',
              value: beatsPct !== null ? `${beatsPct}% of series` : '—',
              accent: beatsAccent,
              valueColor: beatsPct !== null && beatsPct >= 50 ? beatsAccent : 'rgba(255,255,255,0.5)',
            },
            {
              label: 'vs. Series Peak',
              value: deltaFromPeak === null ? '—' : deltaFromPeak === 0 ? 'AT PEAK ▲' : `−${fmt(deltaFromPeak)}`,
              accent: peakAccent,
              valueColor: deltaFromPeak === 0 ? '#fbbf24' : 'rgba(255,255,255,0.5)',
            },
            {
              label: 'Share of Peak',
              value: shareOfPeak !== null ? `${shareOfPeak}%` : '—',
              accent: shareAccent,
              valueColor: shareOfPeak !== null && shareOfPeak >= 75 ? shareAccent : 'rgba(255,255,255,0.5)',
            },
          ].map(({ label, value, accent, valueColor }) => (
            <div key={label} className="flex items-center justify-between px-2 py-1.5 rounded relative overflow-hidden"
              style={{ backgroundColor: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="absolute left-0 top-0 bottom-0 w-0.5" style={{ backgroundColor: accent }} />
              <span style={{ fontSize: '8px', color: 'rgba(255,255,255,0.5)', fontFamily: 'monospace', paddingLeft: '4px' }}>{label}</span>
              <span style={{ fontSize: '11px', color: valueColor, fontFamily: 'monospace' }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── 3. Value Skyline Chart (chronological) ──────────── */}
      <ValueSkylineChart issues={ranked} currentId={currentId} eraColors={eraColors} />

      {/* ── 4. Two-column: Census Scatter + Grade Compression ── */}
      {currentIssue && (
        <div className="grid grid-cols-2 gap-3 mb-4">
          <CensusValueScatter issues={ranked} currentId={currentId} eraColors={eraColors} />
          <GradeCompressionChart currentIssue={currentIssue} peakIssue={peakIssue} eraColors={eraColors} />
        </div>
      )}

      {/* ── 5. Leaderboard (top 8 with covers) ─────────────── */}
      <div className="mb-3">
        <div className="text-[7px] uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.18)', letterSpacing: '0.12em' }}>
          Top Issues · Best Available Grade
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          {top8.map((s, i) => {
            const isCurrent = s.id === currentId;
            const isApex = i === 0;
            const pctOfPeak = Math.round((bestPrice(s) / maxPrice) * 100);
            const medalColor = RANK_MEDAL[i] || 'rgba(255,255,255,0.12)';
            const rowBg = isCurrent ? `${eraColors.border}0c` : isApex ? '#fbbf2405' : 'transparent';
            const rowBorder = isCurrent ? `${eraColors.border}45` : isApex ? '#fbbf2420' : 'rgba(255,255,255,0.05)';
            const coverUrl = proxyCoverUrl(s.coverImageUrl);
            return (
              <Link
                key={s.id}
                href={`/asset/equity/${s.id}`}
                className="block rounded px-1.5 py-1 group"
                style={{ border: `1px solid ${rowBorder}`, backgroundColor: rowBg, textDecoration: 'none' }}
              >
                <div className="flex items-center gap-1.5">
                  {/* Rank number */}
                  <span style={{ fontSize: '10px', color: medalColor, fontFamily: 'monospace', minWidth: '14px', textAlign: 'center', flexShrink: 0 }}>
                    {i + 1}
                  </span>
                  {/* Cover thumbnail */}
                  <div className="rounded overflow-hidden shrink-0"
                    style={{ width: '22px', height: '30px', backgroundColor: `${eraColors.border}10`, border: `1px solid ${isCurrent ? eraColors.border : 'rgba(255,255,255,0.06)'}` }}>
                    {coverUrl ? (
                      <img src={coverUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    ) : (
                      <div style={{ width: '100%', height: '100%', background: `${eraColors.border}10` }} />
                    )}
                  </div>
                  {/* Issue info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1">
                      <span style={{ fontSize: '9px', color: isCurrent ? '#fff' : 'rgba(255,255,255,0.65)', fontFamily: 'monospace' }}>
                        #{s.issueNumber}
                      </span>
                      {s.year > 0 && (
                        <span style={{ fontSize: '7px', color: 'rgba(255,255,255,0.25)', fontFamily: 'monospace' }}>'{String(s.year).slice(2)}</span>
                      )}
                      {isCurrent && (
                        <span style={{ fontSize: '5.5px', padding: '0 3px', borderRadius: '2px', backgroundColor: `${eraColors.border}20`, color: eraColors.border, border: `1px solid ${eraColors.border}35`, fontFamily: 'monospace' }}>▶</span>
                      )}
                    </div>
                    <div style={{ fontSize: '8px', color: isCurrent ? eraColors.border : isApex ? '#fbbf24' : 'rgba(255,255,255,0.4)', fontFamily: 'monospace' }}>
                      {bestPrice(s) > 0 ? fmt(bestPrice(s)) : '—'}
                    </div>
                  </div>
                  {/* % of peak */}
                  {!isApex && (
                    <div style={{ fontSize: '7px', color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace', flexShrink: 0 }}>
                      {pctOfPeak}%
                    </div>
                  )}
                </div>
                {/* Progress bar */}
                <div className="mt-1 rounded-full overflow-hidden" style={{ height: '2px', backgroundColor: 'rgba(255,255,255,0.04)' }}>
                  <div style={{
                    width: `${pctOfPeak}%`, height: '100%', borderRadius: '1px',
                    background: isCurrent
                      ? `linear-gradient(to right, ${eraColors.border}bb, ${eraColors.border}44)`
                      : isApex
                        ? 'linear-gradient(to right, #fbbf24aa, #fbbf2433)'
                        : `linear-gradient(to right, ${medalColor}, transparent)`,
                  }} />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Current issue if outside top 8 */}
        {showCurrentOutside && (
          <div className="mt-2">
            <div style={{ fontSize: '7px', textAlign: 'center', padding: '4px', color: 'rgba(255,255,255,0.15)', fontFamily: 'monospace' }}>· · ·</div>
            <Link
              href={`/asset/equity/${currentIssue.id}`}
              className="block rounded px-1.5 py-1"
              style={{ border: `1px solid ${eraColors.border}45`, backgroundColor: `${eraColors.border}0c`, textDecoration: 'none' }}
            >
              <div className="flex items-center gap-1.5">
                <span style={{ fontSize: '10px', color: eraColors.border, fontFamily: 'monospace', minWidth: '14px', textAlign: 'center' }}>{currentRank + 1}</span>
                <div className="rounded overflow-hidden shrink-0"
                  style={{ width: '22px', height: '30px', border: `1px solid ${eraColors.border}`, backgroundColor: `${eraColors.border}10` }}>
                  {proxyCoverUrl(currentIssue.coverImageUrl) ? (
                    <img src={proxyCoverUrl(currentIssue.coverImageUrl)!} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  ) : (
                    <div style={{ width: '100%', height: '100%', background: `${eraColors.border}10` }} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <span style={{ fontSize: '9px', color: '#fff', fontFamily: 'monospace' }}>#{currentIssue.issueNumber}</span>
                    <span style={{ fontSize: '5.5px', padding: '0 3px', borderRadius: '2px', backgroundColor: `${eraColors.border}20`, color: eraColors.border, border: `1px solid ${eraColors.border}35`, fontFamily: 'monospace' }}>VIEWING</span>
                  </div>
                  <div style={{ fontSize: '8px', color: eraColors.border, fontFamily: 'monospace' }}>
                    {currentIssue.fmv98Cents ? fmt(currentIssue.fmv98Cents) : '—'}
                  </div>
                </div>
                {shareOfPeak !== null && (
                  <div style={{ fontSize: '7px', color: 'rgba(255,255,255,0.25)', fontFamily: 'monospace', flexShrink: 0 }}>{shareOfPeak}%</div>
                )}
              </div>
              <div className="mt-1 rounded-full overflow-hidden" style={{ height: '2px', backgroundColor: 'rgba(255,255,255,0.04)' }}>
                <div style={{ width: `${shareOfPeak || 0}%`, height: '100%', background: `linear-gradient(to right, ${eraColors.border}bb, ${eraColors.border}33)`, borderRadius: '1px' }} />
              </div>
            </Link>
          </div>
        )}
      </div>

      {/* ── 6. Era blurb + AI narrative (preserved) ─────────── */}
      {eraBlurb && (
        <div className="mt-2 pt-3" style={{ borderTop: `1px solid ${eraColors.border}12` }}>
          <div style={{ fontSize: '7px', color: eraColors.border, opacity: 0.5, letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '4px' }}>
            {ERA_LABELS[currentEra] || currentEra} Context
          </div>
          <p style={{ fontSize: '8px', lineHeight: '1.6', color: 'rgba(255,255,255,0.65)' }}>
            {eraBlurb}
          </p>
        </div>
      )}
      <AISectionBlock text={narrativeData?.narrative ?? null} accentColor={eraColors.border} label="Series Value Intelligence" />
    </Panel>
  );
}

const ERA_CONTEXT: Record<string, string> = {
  golden: 'Published during the Golden Age (1938–1956), when superheroes were born. These issues represent the founding mythology of the medium — extreme scarcity, condition sensitivity, and cultural significance compound their value.',
  silver: 'Silver Age (1956–1970) — the era that redefined the superhero genre. Scientific themes, moral complexity, and Stan Lee\'s Marvel revolution define this period. High-grade copies command aggressive premiums.',
  bronze: 'Bronze Age (1970–1984) — comics grew darker and more socially aware. The era of classic runs, creator-driven storytelling, and the birth of serious collecting culture. Newsstand variants carry a meaningful scarcity premium.',
  copper: 'Copper Age (1984–1991) — the speculator boom begins. Direct market matures, prestige formats launch. First appearances from this era have become blue chips. High print runs mean condition is the differentiator.',
  modern: 'Modern Age (1992–present) — foil cover era, variant proliferation, and the independent movement. Strong narrative significance drives key issue demand. Census-registered copies anchor pricing.',
  postmodern: 'Postmodern era — deconstructionist storytelling and trade paperback culture. Sustained demand comes from adaptations and creator prestige rather than print scarcity.',
  independent: 'Independent publisher — outside the Marvel/DC duopoly. These issues often carry outsized cultural impact with far greater natural scarcity. No returnable copies, no overprint buffer.',
};

function deriveKeySignals(s: RelatedIssue, rank: number): Array<{ label: string; color: string }> {
  const out: Array<{ label: string; color: string }> = [];
  if (rank === 1) out.push({ label: 'Series Benchmark', color: '#fbbf24' });
  if (s.fmvRawCents && s.fmv98Cents) {
    const lift = s.fmv98Cents / s.fmvRawCents;
    if (lift >= 5) out.push({ label: 'Extreme Grade Sensitivity', color: '#f87171' });
    else if (lift >= 2.5) out.push({ label: 'High Grade Premium', color: '#fb923c' });
  }
  if (s.census98 !== null && s.census98 < 15) out.push({ label: 'Trophy Eligible', color: '#a78bfa' });
  if (s.censusTotal !== null && s.censusTotal < 50) out.push({ label: 'Scarce Population', color: '#60a5fa' });
  else if (s.censusTotal !== null && s.censusTotal < 200) out.push({ label: 'Limited Float', color: '#64748b' });
  if (s.fmv96Cents && s.fmv98Cents && s.fmv98Cents > s.fmv96Cents * 1.6) out.push({ label: 'Grade-Sensitive', color: '#34d399' });
  return out.slice(0, 3);
}

function RunHighlightsPanel({ workName, seriesIssues, otherPrintings, currentId, currentIssueNumber, eraColors }: {
  workName: string;
  seriesIssues: RelatedIssue[];
  otherPrintings: OtherPrinting[];
  currentId: string;
  currentIssueNumber: string;
  eraColors: ReturnType<typeof getEraColors>;
}) {
  const _bestP = (s: RelatedIssue) => s.sovPriceCents || s.fmv98Cents || 0;
  const keyIssues = useMemo(() => {
    return [...seriesIssues]
      .filter(s => _bestP(s) > 0)
      .sort((a, b) => _bestP(b) - _bestP(a))
      .slice(0, 5);
  }, [seriesIssues]);

  const maxPrice = keyIssues[0] ? _bestP(keyIssues[0]) : 1;

  const ERA_SHORT: Record<string, string> = {
    platinum: 'Platinum', golden: 'Golden', atomic: 'Atomic',
    silver: 'Silver', bronze: 'Bronze', copper: 'Copper',
    modern: 'Modern', independent: 'Indie', postmodern: 'Post-Mod',
  };

  return (
    <Panel
      title={`${workName} — Key Issues`}
      icon={<Trophy className="w-3.5 h-3.5" />}
      eraColors={eraColors}
      action={
        <span className="text-[8px] px-2 py-0.5 rounded uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.3)', backgroundColor: 'rgba(255,255,255,0.04)' }}>
          Ranked by 9.8 FMV
        </span>
      }
    >
      {keyIssues.length === 0 ? (
        <p className="text-xs" style={{ color: 'rgba(255,255,255,0.3)' }}>No priced issues on record for this series.</p>
      ) : (
        <div className="space-y-3">
          {keyIssues.map((s, i) => {
            const isCurrent = s.id === currentId;
            const barW = Math.round(((s.fmv98Cents || 0) / maxPrice) * 100);
            const signals = deriveKeySignals(s, i + 1);
            const rankColors = ['#fbbf24', '#94a3b8', '#cd7f32', 'rgba(255,255,255,0.3)', 'rgba(255,255,255,0.2)'];
            const rankColor = rankColors[i] || 'rgba(255,255,255,0.2)';
            const liftPct = s.fmvRawCents && s.fmv98Cents && s.fmvRawCents > 0
              ? Math.round(((s.fmv98Cents - s.fmvRawCents) / s.fmvRawCents) * 100)
              : null;

            return (
              <Link
                key={s.id}
                href={`/asset/equity/${s.id}`}
                className="block rounded group transition-all"
                style={{
                  border: `1px solid ${isCurrent ? eraColors.border + '80' : 'rgba(255,255,255,0.07)'}`,
                  backgroundColor: isCurrent ? `${eraColors.border}0d` : 'rgba(255,255,255,0.01)',
                  boxShadow: isCurrent ? `0 0 16px ${eraColors.border}18, inset 0 0 0 1px ${eraColors.border}20` : 'none',
                  textDecoration: 'none',
                }}
                onMouseEnter={e => { if (!isCurrent) { e.currentTarget.style.backgroundColor = `${eraColors.border}07`; e.currentTarget.style.borderColor = `${eraColors.border}35`; } }}
                onMouseLeave={e => { if (!isCurrent) { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.01)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)'; } }}
              >
                {/* Top accent stripe for rank 1 */}
                {i === 0 && (
                  <div style={{ height: '2px', background: `linear-gradient(90deg, ${eraColors.border}00, ${rankColor}, ${eraColors.border}00)`, borderRadius: '2px 2px 0 0' }} />
                )}

                <div className="flex gap-3 p-3">
                  {/* Cover */}
                  <div className="flex-shrink-0 flex flex-col items-center gap-1.5">
                    <div
                      className="rounded overflow-hidden flex items-center justify-center"
                      style={{
                        width: '60px', height: '84px',
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        border: `1px solid ${isCurrent ? eraColors.border + '60' : rankColor + '40'}`,
                        boxShadow: isCurrent ? `0 0 10px ${eraColors.border}20` : 'none',
                      }}
                    >
                      {proxyCoverUrl(s.coverImageUrl) ? (
                        <img src={proxyCoverUrl(s.coverImageUrl)!} alt={`${workName} #${s.issueNumber}`} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
                      ) : (
                        <span style={{ fontSize: '16px', color: `${eraColors.border}50`, fontFamily: 'Hind, sans-serif' }}>#{s.issueNumber}</span>
                      )}
                    </div>
                    {/* Rank badge */}
                    <div
                      className="flex items-center justify-center rounded"
                      style={{
                        width: '60px', padding: '2px 0',
                        backgroundColor: `${rankColor}18`,
                        border: `1px solid ${rankColor}50`,
                      }}
                    >
                      <span style={{ fontSize: '8px', fontFamily: 'Hind, sans-serif', fontWeight: 500, color: rankColor, letterSpacing: '0.5px' }}>
                        #{i + 1} RANK
                      </span>
                    </div>
                  </div>

                  {/* Data column */}
                  <div className="flex-1 min-w-0 flex flex-col gap-2">

                    {/* Row 1: Title + issue + year + badges */}
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <p
                            className="truncate"
                            style={{ fontSize: '12px', fontWeight: 500, color: isCurrent ? '#fff' : 'rgba(255,255,255,0.85)', lineHeight: 1.2, fontFamily: 'Hind, sans-serif' }}
                            title={s.productName}
                          >
                            {s.productName || `${workName} #${s.issueNumber}`}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span style={{ fontSize: '10px', color: isCurrent ? eraColors.border : 'rgba(255,255,255,0.45)', fontFamily: 'Hind, sans-serif' }}>
                              Issue #{s.issueNumber}{s.year ? ` · ${s.year}` : ''}
                            </span>
                            {s.publicationEra && (
                              <span style={{ fontSize: '8px', color: 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                                {ERA_SHORT[s.publicationEra] || s.publicationEra}
                              </span>
                            )}
                          </div>
                        </div>
                        {isCurrent && (
                          <span className="flex-shrink-0 text-[8px] px-1.5 py-0.5 rounded uppercase tracking-wider"
                            style={{ backgroundColor: `${eraColors.border}25`, color: eraColors.border, border: `1px solid ${eraColors.border}45` }}>
                            Viewing
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Row 2: Grade price table */}
                    <div className="rounded px-2.5 py-2" style={{ backgroundColor: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          { label: '9.8', val: s.fmv98Cents, anchor: true },
                          { label: '9.6', val: s.fmv96Cents, anchor: false },
                          { label: '9.4', val: s.fmv94Cents, anchor: false },
                          { label: 'RAW', val: s.fmvRawCents, anchor: false },
                        ].map(({ label, val, anchor }) => (
                          <div key={label} className="text-center">
                            <p style={{ fontSize: '8px', color: anchor ? eraColors.border : 'rgba(255,255,255,0.3)', textTransform: 'uppercase', letterSpacing: '0.4px', fontFamily: 'Hind, sans-serif' }}>
                              {label}
                            </p>
                            <p style={{ fontSize: '10px', fontFamily: 'monospace', color: anchor ? (isCurrent ? eraColors.border : '#fff') : (val ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.2)'), marginTop: '1px' }}>
                              {val ? fmtDollars(val / 100) : '—'}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Row 3: Grade lift + census */}
                    <div className="flex items-center gap-3">
                      {liftPct !== null && (
                        <div className="flex items-center gap-1">
                          <span style={{ fontSize: '8px', color: 'rgba(255,255,255,0.3)', fontFamily: 'Hind, sans-serif' }}>Raw→9.8</span>
                          <span style={{ fontSize: '10px', fontFamily: 'monospace', color: liftPct > 300 ? '#fbbf24' : '#4ade80' }}>+{liftPct}%</span>
                        </div>
                      )}
                      {s.censusTotal !== null && (
                        <div className="flex items-center gap-1">
                          <span style={{ fontSize: '8px', color: 'rgba(255,255,255,0.3)', fontFamily: 'Hind, sans-serif' }}>Graded</span>
                          <span style={{ fontSize: '10px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.6)' }}>{s.censusTotal.toLocaleString()}</span>
                          {s.census98 !== null && (
                            <span style={{ fontSize: '8px', color: 'rgba(255,255,255,0.76)', fontFamily: 'Hind, sans-serif' }}>· {s.census98} @9.8</span>
                          )}
                        </div>
                      )}
                      {s.censusTotal === null && (
                        <span style={{ fontSize: '8px', color: 'rgba(255,255,255,0.2)', fontFamily: 'Hind, sans-serif' }}>Census —</span>
                      )}
                    </div>

                    {/* Row 4: Derived signals */}
                    {signals.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {signals.map(sig => (
                          <span
                            key={sig.label}
                            style={{
                              fontSize: '8px', padding: '1px 5px', borderRadius: '3px',
                              backgroundColor: `${sig.color}14`,
                              border: `1px solid ${sig.color}40`,
                              color: sig.color,
                              fontFamily: 'Hind, sans-serif',
                              letterSpacing: '0.2px',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {sig.label}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Row 5: Relative value bar */}
                    <div>
                      <div className="flex items-center justify-between mb-0.5">
                        <span style={{ fontSize: '7px', color: 'rgba(255,255,255,0.2)', fontFamily: 'Hind, sans-serif', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                          Series Value Index
                        </span>
                        <span style={{ fontSize: '8px', color: isCurrent ? eraColors.border : rankColor, fontFamily: 'monospace' }}>
                          {barW}%
                        </span>
                      </div>
                      <div className="h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}>
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${barW}%`,
                            background: isCurrent
                              ? `linear-gradient(90deg, ${eraColors.border}80, ${eraColors.border})`
                              : `linear-gradient(90deg, ${rankColor}40, ${rankColor}80)`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {otherPrintings.length > 0 && (
        <div className="mt-4 pt-4" style={{ borderTop: `1px solid rgba(255,255,255,0.06)` }}>
          <p className="text-[9px] uppercase tracking-wider mb-2" style={{ color: 'rgba(255,255,255,0.3)' }}>
            Editions · Issue #{currentIssueNumber}
            {otherPrintings.length > 5 && <span className="ml-1 opacity-50">(top 5 of {otherPrintings.length})</span>}
          </p>
          <div className="space-y-1.5">
            {[...otherPrintings].sort((a, b) => (b.fmv98Cents || 0) - (a.fmv98Cents || 0)).slice(0, 5).map(p => (
              <Link
                key={p.id}
                href={`/asset/equity/${p.id}`}
                className="flex items-center gap-2 rounded px-2 py-1.5 group transition-all"
                style={{ border: `1px solid ${eraColors.border}18`, backgroundColor: 'rgba(255,255,255,0.015)' }}
                onMouseEnter={e => (e.currentTarget.style.backgroundColor = `${eraColors.border}07`)}
                onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.015)')}
              >
                <div className="rounded flex-shrink-0 overflow-hidden flex items-center justify-center"
                  style={{ width: '28px', height: '38px', backgroundColor: 'rgba(0,0,0,0.35)', border: `1px solid ${eraColors.border}25` }}>
                  {proxyCoverUrl(p.coverImageUrl) ? (
                    <img src={proxyCoverUrl(p.coverImageUrl)!} alt={p.productName} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
                  ) : (
                    <span className="text-[8px] font-medium" style={{ color: `${eraColors.border}55` }}>{(p.variantKey || 'V').charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] truncate" style={{ color: 'rgba(255,255,255,0.7)' }}>{(p.artifactType === 'base_issue' || p.variantKey === 'standard' || p.variantKey === 'direct') ? p.productName : (p.variantDescription || variantTypeLabel(p.variantKey) || p.variantKey)}</p>
                  {p.fmv98Cents && p.fmv98Cents > 0 && (
                    <p className="text-[9px] font-semibold" style={{ color: eraColors.border, fontFamily: 'monospace' }}>{fmt(p.fmv98Cents)}</p>
                  )}
                </div>
                <GitCompare className="w-3 h-3 opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0" style={{ color: eraColors.border }} />
              </Link>
            ))}
          </div>
        </div>
      )}
    </Panel>
  );
}

const VIDEO_MIN_SCORE = 0.60;

function IssueContextPanel({ variant, keyPrices, series, eraColors, anchorGradeRationale }: {
  variant: DetailResponse['variant'];
  keyPrices: DetailResponse['keyPrices'];
  series: DetailResponse['series'];
  eraColors: ReturnType<typeof getEraColors>;
  anchorGradeRationale?: string | null;
}) {
  const [videoPlaying, setVideoPlaying] = useState(false);

  const { data: issueMetaData } = useQuery<any>({
    queryKey: ['issue-metadata', variant.id],
    queryFn: async () => {
      const res = await fetch(`/api/hammer/issue-metadata/by-artifact/${variant.id}`);
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 600_000,
    retry: 1,
  });

  const { data: seriesMetaData } = useQuery<any>({
    queryKey: ['series-metadata', variant.workId],
    queryFn: async () => {
      const res = await fetch(`/api/hammer/series-metadata/${variant.workId}`);
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 600_000,
    retry: 1,
    enabled: !!variant.workId,
  });

  const { data: culturalData } = useQuery<any>({
    queryKey: ['cultural-intelligence', variant.id],
    queryFn: async () => {
      const res = await fetch(`/api/hammer/cultural-intelligence/${variant.id}`);
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 300_000,
    retry: 1,
  });

  const issueMeta = issueMetaData?.metadata ?? null;
  const seriesMeta = seriesMetaData?.metadata ?? null;
  const hasRichMeta = issueMeta && (
    issueMeta.story_synopsis || issueMeta.key_issue_reason ||
    (issueMeta.first_appearances?.length > 0) || (issueMeta.key_events?.length > 0)
  );

  const rawTo98Premium = keyPrices.fmvRawCents > 0 && keyPrices.fmv98Cents > 0
    ? Math.round(((keyPrices.fmv98Cents - keyPrices.fmvRawCents) / keyPrices.fmvRawCents) * 100)
    : null;

  const to10Premium = keyPrices.fmv10Cents > 0 && keyPrices.fmv98Cents > 0
    ? Math.round(((keyPrices.fmv10Cents - keyPrices.fmv98Cents) / keyPrices.fmv98Cents) * 100)
    : null;

  const eraText = ERA_CONTEXT[variant.era] || null;

  const issueVideo = (() => {
    const videos: any[] = culturalData?.relatedAnalysis?.videos ?? culturalData?.videos ?? [];
    const best = videos.find(v => (v.score ?? v.weightedScore ?? 0) >= VIDEO_MIN_SCORE);
    return best ?? null;
  })();

  return (
    <Panel title="Issue Context" icon={<BookOpen className="w-3.5 h-3.5" />} eraColors={eraColors}>
      <div className="space-y-4">

        {/* KEY ISSUE REASON */}
        {issueMeta?.key_issue_reason && (
          <div className="rounded-sm px-3 py-3"
            style={{
              backgroundColor: `${eraColors.border}16`,
              borderLeft: `3px solid ${eraColors.border}`,
              borderTop: `1px solid ${eraColors.border}28`,
              borderRight: `1px solid ${eraColors.border}14`,
              borderBottom: `1px solid ${eraColors.border}14`,
            }}>
            <p className="text-[8px] uppercase tracking-wider mb-1.5" style={{ color: `${eraColors.border}cc`, letterSpacing: '0.12em' }}>Key Issue</p>
            <p className="text-[13px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.92)', fontFamily: 'Hind, sans-serif' }}>
              {issueMeta.key_issue_reason}
            </p>
          </div>
        )}

        {/* STORY BLOCK */}
        {(issueMeta?.story_title || issueMeta?.story_arc || issueMeta?.story_synopsis) && (
          <div style={issueMeta?.key_issue_reason ? { borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.875rem' } : {}}>
            {(issueMeta.story_title || issueMeta.story_arc) && (
              <div className="mb-1.5">
                {issueMeta.story_title && (
                  <p className="text-[11px]" style={{ color: 'rgba(255,255,255,0.72)', fontStyle: 'italic', fontFamily: 'Hind, sans-serif' }}>
                    "{issueMeta.story_title}"
                  </p>
                )}
                {issueMeta.story_arc && (
                  <p className="text-[9px] mt-0.5" style={{ color: `${eraColors.border}80` }}>
                    Arc: {issueMeta.story_arc}
                  </p>
                )}
              </div>
            )}
            {issueMeta.story_synopsis && (
              <p className="text-[12px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.82)', fontFamily: 'Hind, sans-serif' }}>
                {issueMeta.story_synopsis}
              </p>
            )}
          </div>
        )}

        {/* FIRST APPEARANCES + KEY EVENTS + CROSSOVER */}
        {((issueMeta?.first_appearances?.length > 0) || (issueMeta?.key_events?.length > 0) || issueMeta?.crossover_event) && (
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.875rem' }}>
            {issueMeta.first_appearances?.length > 0 && (
              <div className="mb-3">
                <p className="text-[8px] uppercase tracking-wider mb-2" style={{ color: 'rgba(255,255,255,0.28)', letterSpacing: '0.12em' }}>First Appearances</p>
                <div className="flex flex-wrap gap-2">
                  {issueMeta.first_appearances.map((name: string, i: number) => (
                    <div key={i} className="rounded px-2.5 py-2"
                      style={{ backgroundColor: '#fbbf2410', border: '1px solid #fbbf2438', minWidth: '80px' }}>
                      <div className="text-[7px] uppercase tracking-wider mb-0.5" style={{ color: '#fbbf2499', letterSpacing: '0.12em' }}>1st Appearance</div>
                      <div className="text-[11px]" style={{ color: '#fbbf24', fontFamily: 'Hind, sans-serif' }}>{name}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {issueMeta.key_events?.length > 0 && (
              <div className="mb-2.5">
                <p className="text-[8px] uppercase tracking-wider mb-1.5" style={{ color: 'rgba(255,255,255,0.28)' }}>Key Events</p>
                <div className="flex flex-wrap gap-1.5">
                  {issueMeta.key_events.map((ev: string, i: number) => (
                    <span key={i} className="text-[9px] px-2 py-0.5 rounded-sm"
                      style={{ backgroundColor: '#38bdf815', color: '#38bdf8', border: '1px solid #38bdf830' }}>
                      {ev}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {issueMeta.crossover_event && (
              <div>
                <p className="text-[8px] uppercase tracking-wider mb-1" style={{ color: 'rgba(255,255,255,0.28)' }}>Crossover Event</p>
                <span className="text-[9px] px-2 py-0.5 rounded-sm"
                  style={{ backgroundColor: '#a78bfa15', color: '#a78bfa', border: '1px solid #a78bfa30' }}>
                  {issueMeta.crossover_event}
                </span>
              </div>
            )}
          </div>
        )}

        {/* COLLECTOR / PRINT RUN NOTES */}
        {(issueMeta?.collector_notes || issueMeta?.print_run_notes) && (
          <div className="rounded px-3 py-2"
            style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
            {issueMeta.collector_notes && (
              <p className="text-[10px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.45)', fontFamily: 'Hind, sans-serif' }}>
                {issueMeta.collector_notes}
              </p>
            )}
            {issueMeta.print_run_notes && (
              <p className="text-[10px] mt-1 leading-relaxed" style={{ color: 'rgba(255,255,255,0.32)', fontFamily: 'Hind, sans-serif', fontStyle: 'italic' }}>
                {issueMeta.print_run_notes}
              </p>
            )}
          </div>
        )}

        {/* SERIES CONTEXT */}
        {seriesMeta && (seriesMeta.series_overview || seriesMeta.key_storylines) && (
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.875rem' }}>
            <p className="text-[9px] uppercase tracking-wider mb-2" style={{ color: `${eraColors.border}90` }}>Series Context</p>
            {seriesMeta.series_overview && (
              <p className="text-[11px] leading-relaxed mb-2" style={{ color: 'rgba(255,255,255,0.48)', fontFamily: 'Hind, sans-serif' }}>
                {seriesMeta.series_overview}
              </p>
            )}
            {seriesMeta.key_storylines && (
              <p className="text-[10px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.36)', fontFamily: 'Hind, sans-serif', fontStyle: 'italic' }}>
                {seriesMeta.key_storylines}
              </p>
            )}
          </div>
        )}

        {/* ERA CONTEXT — shown only when no rich DB metadata */}
        {!hasRichMeta && eraText && (
          <div>
            <p className="text-[9px] uppercase tracking-wider mb-1.5" style={{ color: `${eraColors.border}90` }}>
              {ERA_LABELS[variant.era] || variant.era} — Era Context
            </p>
            <p className="text-[11px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.55)' }}>{eraText}</p>
          </div>
        )}

        {/* GRADE PREMIUM */}
        {(rawTo98Premium !== null || to10Premium !== null) && (
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1rem' }}>
            <p className="text-[9px] uppercase tracking-wider mb-2" style={{ color: `${eraColors.border}90` }}>Grade Premium</p>
            <div className="space-y-2">
              {rawTo98Premium !== null && (
                <div className="flex items-center justify-between rounded px-3 py-2"
                  style={{ backgroundColor: 'rgba(255,255,255,0.025)', border: `1px solid rgba(255,255,255,0.06)` }}>
                  <div>
                    <p className="text-[10px]" style={{ color: 'rgba(255,255,255,0.6)' }}>RAW → CGC 9.8</p>
                    <p className="text-[9px] mt-0.5" style={{ color: 'rgba(255,255,255,0.3)' }}>
                      {fmt(keyPrices.fmvRawCents)} → {fmt(keyPrices.fmv98Cents)}
                    </p>
                  </div>
                  <span className="text-lg" style={{ color: rawTo98Premium > 200 ? '#fbbf24' : '#4ade80', fontFamily: 'monospace' }}>
                    +{rawTo98Premium}%
                  </span>
                </div>
              )}
              {to10Premium !== null && (
                <div className="flex items-center justify-between rounded px-3 py-2"
                  style={{ backgroundColor: 'rgba(255,255,255,0.025)', border: `1px solid rgba(255,255,255,0.06)` }}>
                  <div>
                    <p className="text-[10px]" style={{ color: 'rgba(255,255,255,0.6)' }}>CGC 9.8 → CGC 10.0</p>
                    <p className="text-[9px] mt-0.5" style={{ color: 'rgba(255,255,255,0.3)' }}>
                      {fmt(keyPrices.fmv98Cents)} → {fmt(keyPrices.fmv10Cents)}
                    </p>
                  </div>
                  <span className="text-lg" style={{ color: to10Premium > 100 ? '#a78bfa' : '#4ade80', fontFamily: 'monospace' }}>
                    +{to10Premium}%
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MARKET POSITION */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1rem' }}>
          <p className="text-[9px] uppercase tracking-wider mb-2" style={{ color: `${eraColors.border}90` }}>Market Position</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Scarcity Tier', val: variant.scarcityTier.charAt(0).toUpperCase() + variant.scarcityTier.slice(1) },
              { label: 'Grades Priced', val: `${keyPrices.gradeCount} of ${GRADE_ORDER.length}` },
              { label: 'Run Coverage', val: series.totalPriced > 0 ? `${series.totalPriced} issues` : '—' },
              { label: 'Data Age', val: keyPrices.observedAt ? fmtDate(keyPrices.observedAt) : '—' },
            ].map(({ label, val }) => (
              <div key={label} className="rounded px-2.5 py-2"
                style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: `1px solid rgba(255,255,255,0.05)` }}>
                <p className="text-[8px] uppercase tracking-wider mb-0.5" style={{ color: 'rgba(255,255,255,0.3)' }}>{label}</p>
                <p className="text-[11px]" style={{ color: 'rgba(255,255,255,0.7)' }}>{val}</p>
              </div>
            ))}
          </div>
        </div>

        {issueVideo && (
          <div style={{ borderTop: `1px solid rgba(255,255,255,0.06)`, paddingTop: '1rem' }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[9px] uppercase tracking-wider" style={{ color: `${eraColors.border}90` }}>
                Issue Coverage
              </p>
              <span
                className="text-[8px] px-1.5 py-0.5 rounded"
                style={{
                  backgroundColor: `${eraColors.border}15`,
                  border: `1px solid ${eraColors.border}35`,
                  color: `${eraColors.border}cc`,
                  letterSpacing: '0.3px',
                }}
              >
                {issueVideo.matchReason || 'Relevant'}
              </span>
            </div>

            <div
              className="rounded overflow-hidden"
              style={{
                border: `1px solid ${eraColors.border}30`,
                backgroundColor: 'rgba(0,0,0,0.5)',
                position: 'relative',
              }}
            >
              {videoPlaying ? (
                <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0 }}>
                  <iframe
                    src={`https://www.youtube.com/embed/${issueVideo.videoId}?autoplay=1&rel=0&modestbranding=1`}
                    title={issueVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    style={{
                      position: 'absolute', top: 0, left: 0,
                      width: '100%', height: '100%',
                      border: 'none',
                    }}
                  />
                </div>
              ) : (
                <button
                  onClick={() => setVideoPlaying(true)}
                  className="w-full group"
                  style={{ display: 'block', position: 'relative', cursor: 'pointer', background: 'none', border: 'none', padding: 0 }}
                >
                  <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, overflow: 'hidden' }}>
                    <img
                      src={`https://img.youtube.com/vi/${issueVideo.videoId}/hqdefault.jpg`}
                      alt={issueVideo.title}
                      style={{
                        position: 'absolute', top: 0, left: 0,
                        width: '100%', height: '100%',
                        objectFit: 'cover',
                        filter: 'brightness(0.65)',
                        transition: 'filter 200ms ease',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.filter = 'brightness(0.80)')}
                      onMouseLeave={e => (e.currentTarget.style.filter = 'brightness(0.65)')}
                    />
                    <div style={{
                      position: 'absolute', inset: 0,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <div style={{
                        width: '48px', height: '48px', borderRadius: '50%',
                        backgroundColor: 'rgba(255,0,0,0.85)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 4px 20px rgba(0,0,0,0.6)',
                        transition: 'transform 150ms ease, background-color 150ms ease',

                      }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="white" style={{ marginLeft: '3px' }}>
                          <polygon points="5,3 19,12 5,21" />
                        </svg>
                      </div>
                    </div>
                    <div style={{
                      position: 'absolute', bottom: 0, left: 0, right: 0,
                      background: 'linear-gradient(0deg, rgba(0,0,0,0.75) 0%, transparent 100%)',
                      padding: '16px 10px 8px',
                    }}>
                      <p className="text-[10px] text-left" style={{ color: 'rgba(255,255,255,0.9)', lineHeight: 1.3, fontFamily: 'Hind, sans-serif' }}>
                        {issueVideo.title}
                      </p>
                    </div>
                  </div>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between mt-1.5">
              <span className="text-[9px]" style={{ color: 'rgba(255,255,255,0.62)', fontFamily: 'Hind, sans-serif' }}>
                {issueVideo.channel}
              </span>
              <span className="text-[8px]" style={{ color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>
                relevance {Math.round((issueVideo.score ?? issueVideo.weightedScore ?? 0) * 100)}%
              </span>
            </div>
          </div>
        )}
      </div>
      <AISectionBlock text={anchorGradeRationale} accentColor="#38bdf8" label="Anchor Grade Rationale" />
    </Panel>
  );
}


const EDITION_PALETTE = ['#60a5fa', '#a78bfa', '#34d399', '#fb923c', '#f472b6'];

function VariantMatrixPanel({ currentVariant, otherPrintings, gradeLattice, eraColors }: {
  currentVariant: DetailResponse['variant'];
  otherPrintings: OtherPrinting[];
  gradeLattice: GradePrice[];
  eraColors: ReturnType<typeof getEraColors>;
}) {
  if (otherPrintings.length === 0) return null;

  const base98 = gradeLattice.find(g => g.grade === '9.8')?.priceCents || 0;

  const isBaseIssue = (variantKey: string | null | undefined, artifactType?: string | null) =>
    artifactType === 'base_issue' || !variantKey || variantKey === 'standard' || variantKey === 'direct';

  const editions = useMemo(() => [
    {
      id: currentVariant.id,
      label: isBaseIssue((currentVariant as any).variantKey, (currentVariant as any).artifactType)
        ? `${currentVariant.workName} #${currentVariant.issueNumber}`
        : (currentVariant.variantDescription || variantTypeLabel(currentVariant.variantKey) || currentVariant.variantKey || currentVariant.workName),
      isCurrent: true,
      fmv98: base98,
      coverImageUrl: currentVariant.coverImageUrl,
    },
    ...otherPrintings.map(p => ({
      id: p.id,
      label: isBaseIssue(p.variantKey, p.artifactType)
        ? p.productName
        : (p.variantDescription || variantTypeLabel(p.variantKey, p.artifactType) || p.variantKey),
      isCurrent: false,
      fmv98: p.fmv98Cents || 0,
      coverImageUrl: p.coverImageUrl,
    })),
  ].slice(0, 5), [currentVariant, otherPrintings, base98]);

  const maxEditionPrice = Math.max(...editions.map(e => e.fmv98), 1);

  const gradeLadder = useMemo(() => {
    const priced = gradeLattice.filter(g => g.priceCents > 0);
    return [...priced].sort((a, b) => {
      const ai = GRADE_ORDER.indexOf(a.grade); const bi = GRADE_ORDER.indexOf(b.grade);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
  }, [gradeLattice]);

  const maxGradePrice = Math.max(...gradeLadder.map(g => g.priceCents), 1);

  const editionColor = (idx: number, isCurrent: boolean) =>
    isCurrent ? eraColors.border : EDITION_PALETTE[idx % EDITION_PALETTE.length];

  return (
    <Panel title="Edition Comparison" icon={<GitCompare className="w-3.5 h-3.5" />} eraColors={eraColors}>

      {/* ── Cover strip ─────────────────────────────────────── */}
      <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
        {editions.map((ed, i) => {
          const color = editionColor(i, ed.isCurrent);
          const premium = base98 > 0 && !ed.isCurrent && ed.fmv98 > 0
            ? ((ed.fmv98 - base98) / base98) * 100
            : null;
          const initials = ed.label.replace(/[^A-Za-z0-9 ]/g, '').trim().split(' ').map((w: string) => w[0] || '').join('').slice(0, 2).toUpperCase() || '??';
          return (
            <Link href={`/asset/equity/${ed.id}`} key={ed.id} style={{ textDecoration: 'none', flexShrink: 0 }}>
              <div style={{
                width: 76, borderRadius: 6, padding: '8px 6px 7px',
                border: `1px solid ${color}${ed.isCurrent ? '55' : '28'}`,
                backgroundColor: `${color}${ed.isCurrent ? '10' : '06'}`,
                transition: 'border-color 0.2s',
              }}>
                <div style={{
                  width: 64, height: 84, borderRadius: 3, overflow: 'hidden', margin: '0 auto 7px',
                  backgroundColor: `${color}14`, display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {ed.coverImageUrl ? (
                    <img src={ed.coverImageUrl} alt={ed.label} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span style={{ fontFamily: 'monospace', fontSize: 13, color: `${color}70` }}>{initials}</span>
                  )}
                </div>
                <p style={{ fontSize: 7.5, color: color, textTransform: 'uppercase', letterSpacing: '0.07em', lineHeight: 1.3, marginBottom: 3, textAlign: 'center' }}>
                  {ed.label}
                </p>
                <p style={{ fontSize: 11, fontFamily: 'monospace', color: ed.isCurrent ? '#fff' : 'rgba(255,255,255,0.75)', textAlign: 'center', lineHeight: 1 }}>
                  {ed.fmv98 > 0 ? fmtDollars(ed.fmv98 / 100) : '—'}
                </p>
                {premium !== null ? (
                  <p style={{ fontSize: 8, fontFamily: 'monospace', textAlign: 'center', marginTop: 2, color: premium > 0 ? '#4ade80' : '#f87171' }}>
                    {premium > 0 ? '+' : ''}{premium.toFixed(0)}%
                  </p>
                ) : ed.isCurrent ? (
                  <p style={{ fontSize: 7, textAlign: 'center', marginTop: 2, color: `${color}60` }}>◀ viewing</p>
                ) : null}
              </div>
            </Link>
          );
        })}
      </div>

      {/* ── Edition price bars ─────────────────────────────── */}
      <div style={{ marginTop: 14 }}>
        <p style={{ fontSize: 8, color: 'rgba(255,255,255,0.76)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>FMV · CGC 9.8 Comparison</p>
        {editions.filter(e => e.fmv98 > 0).map((ed, i) => {
          const color = editionColor(i, ed.isCurrent);
          const barW = (ed.fmv98 / maxEditionPrice) * 100;
          const premium = base98 > 0 && !ed.isCurrent
            ? ((ed.fmv98 - base98) / base98) * 100
            : null;
          return (
            <div key={ed.id} style={{ marginBottom: 9 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 3 }}>
                <span style={{ fontSize: 9, color: ed.isCurrent ? '#fff' : 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {ed.label}
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  {premium !== null && (
                    <span style={{ fontSize: 8, fontFamily: 'monospace', color: premium > 0 ? '#4ade80' : '#f87171' }}>
                      {premium > 0 ? '+' : ''}{premium.toFixed(0)}%
                    </span>
                  )}
                  <span style={{ fontSize: 10, fontFamily: 'monospace', color: ed.isCurrent ? '#fff' : 'rgba(255,255,255,0.7)' }}>
                    {fmtDollars(ed.fmv98 / 100)}
                  </span>
                </div>
              </div>
              <div style={{ height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.05)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${barW}%`, backgroundColor: color, borderRadius: 3, opacity: ed.isCurrent ? 1 : 0.75 }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Grade ladder — this edition ───────────────────── */}
      {gradeLadder.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <p style={{ fontSize: 8, color: 'rgba(255,255,255,0.76)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>Grade Ladder · This Edition</p>
          {gradeLadder.map(g => {
            const is98 = g.grade === '9.8';
            const barW = (g.priceCents / maxGradePrice) * 100;
            const color = is98 ? eraColors.border : `${eraColors.border}55`;
            return (
              <div key={g.grade} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                <span style={{ fontSize: 9, fontFamily: 'monospace', color: is98 ? eraColors.border : 'rgba(255,255,255,0.4)', width: 32, textAlign: 'right', flexShrink: 0 }}>
                  {g.grade === 'RAW' ? 'RAW' : g.grade}
                </span>
                <div style={{ flex: 1, height: is98 ? 5 : 3, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.04)', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${barW}%`, backgroundColor: color, borderRadius: 3 }} />
                </div>
                <span style={{ fontSize: 9, fontFamily: 'monospace', color: is98 ? '#fff' : 'rgba(255,255,255,0.6)', width: 56, textAlign: 'right', flexShrink: 0 }}>
                  {fmtDollars(g.priceCents / 100)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <p style={{ fontSize: 7.5, marginTop: 10, color: 'rgba(255,255,255,0.42)', letterSpacing: '0.04em' }}>
        % = premium or discount vs this edition at CGC 9.8
      </p>
    </Panel>
  );
}

export default function HammerEquityDetailPage() {
  const params = useParams<{ id: string }>();
  const variantId = params.id;
  const [showCoverLightbox, setShowCoverLightbox] = useState(false);
  const [execModal, setExecModal] = useState<{ open: boolean; action: 'buy' | 'sell' }>({ open: false, action: 'buy' });

  const { data: nightOwlData } = useQuery<any>({
    queryKey: ['nite-owl'],
    queryFn: async () => {
      const res = await fetch('/api/nite-owl');
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 60000,
  });

  const { data, isLoading, isError } = useQuery<DetailResponse>({
    queryKey: ['hammer-equity-detail-v2', variantId],
    queryFn: async () => {
      const res = await fetch(`/api/hammer/equity-detail/${variantId}`);
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
    enabled: !!variantId,
    staleTime: 60000,
  });

  const { data: culturalData } = useQuery<CulturalIntelligence>({
    queryKey: ['cultural-intelligence', variantId],
    queryFn: async () => {
      const res = await fetch(`/api/hammer/cultural-intelligence/${variantId}`);
      if (!res.ok) throw new Error('Cultural intelligence fetch failed');
      return res.json();
    },
    enabled: !!variantId,
    staleTime: 5 * 60 * 1000,
  });
  const { data: arcData } = useQuery<ArcData>({
    queryKey: ['arc-record', variantId],
    queryFn: async () => {
      const res = await fetch(`/api/hammer/arc/${variantId}`);
      if (!res.ok) throw new Error('Arc record fetch failed');
      return res.json();
    },
    enabled: !!variantId,
    staleTime: 10 * 60 * 1000,
  });

  const { data: heroCreatorsData } = useQuery<{ data: Creator[] }>({
    queryKey: ['creators', variantId],
    queryFn: async () => {
      const res = await fetch(`/api/creators/${variantId}`);
      if (!res.ok) return { data: [] };
      return res.json();
    },
    enabled: !!variantId,
    staleTime: 10 * 60 * 1000,
  });

  const { data: aiIntelData } = useQuery<{ success: boolean; blocks: AIIntelligenceBlocks | null }>({
    queryKey: ['ai-intelligence', variantId],
    queryFn: async () => {
      const res = await fetch(`/api/hammer/ai-intelligence/${variantId}`);
      if (!res.ok) return { success: false, blocks: null };
      return res.json();
    },
    enabled: !!variantId,
    staleTime: 15 * 60 * 1000,
  });
  const aiBlocks = aiIntelData?.blocks ?? null;



  // Structural break detection — must be declared before any early return to follow rules of hooks.
  // Uses optional chaining so it gracefully returns null during loading.
  const structuralBreak = useMemo(() => {
    const ph = data?.priceHistory;
    if (!ph || ph.length < 2) return null;
    type Entry = { observedAt: string; priceCents: number; grade: string };
    const byGrade: Record<string, Entry[]> = {};
    for (const row of ph as Entry[]) {
      if (!row.grade) continue;
      (byGrade[row.grade] ||= []).push(row);
    }
    for (const [, rows] of Object.entries(byGrade)) {
      const sorted = [...rows].sort((a, b) => a.observedAt.localeCompare(b.observedAt));
      for (let i = 1; i < sorted.length; i++) {
        const prev = sorted[i - 1].priceCents;
        const curr = sorted[i].priceCents;
        if (prev > 0 && Math.abs(curr - prev) / prev > 0.70) {
          return sorted[i].observedAt.slice(0, 10);
        }
      }
    }
    return null;
  }, [data]);
  const [breakDismissed, setBreakDismissed] = useState(false);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#0a0f1a' }}>
        <div className="animate-pulse flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }} />
          <span className="text-xs" style={{ color: 'rgba(255,255,255,0.3)', fontFamily: 'Hind, sans-serif' }}>Loading equity data…</span>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ backgroundColor: '#0a0f1a' }}>
        <span className="text-sm" style={{ color: 'rgba(255,255,255,0.4)', fontFamily: 'Hind, sans-serif' }}>Equity not found</span>
        <Link href="/" className="text-xs px-3 py-1.5 rounded" style={{ color: '#fff', backgroundColor: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
          ← Back to Dashboard
        </Link>
      </div>
    );
  }

  const { variant, series, keyPrices, gradeLattice = [], priceHistory, otherPrintings, seriesIssues, latestSaleImageUrl, recentSales, saleIntelligence, instrumentIntelligence, instrumentStates, censusSummary, temporalMemory, wikiSummary, issueReferencePoints } = data;

  // Extended grade lattice: comic_market_instrument_grade_prices is the authority, but most variants only
  // have a 9.8 row there. Fill in missing grades from the most-recent pf_price_history
  // observation per grade so widgets like Grade Arbitrage and Grade Spread have full coverage.
  const extendedGradeLattice: GradePrice[] = (() => {
    const existingGrades = new Set(gradeLattice.map((g: GradePrice) => g.grade));
    const latestByGrade: Record<string, GradePrice> = {};
    for (const h of (priceHistory || []) as HistoryEntry[]) {
      if (existingGrades.has(h.grade)) continue;
      const prev = latestByGrade[h.grade];
      if (!prev || (h.observedAt && (!prev.observedAt || h.observedAt > prev.observedAt))) {
        latestByGrade[h.grade] = {
          grade: h.grade,
          priceCents: h.priceCents,
          salesVolume: null,
          observedAt: h.observedAt,
        };
      }
    }
    return [...gradeLattice, ...Object.values(latestByGrade)];
  })();

  const heroImage = latestSaleImageUrl ?? variant.coverImageUrl;
  const heroImageLabel = latestSaleImageUrl ? 'Latest sale image' : 'Cover image';
  const eraColors = getEraColors(variant.era);
  const scarcityColors = getScarcityColors(variant.scarcityTier as ScarcityTier);
  const ScarcityIcon = SCARCITY_ICONS[variant.scarcityTier] || Clock;

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#0a0f1a', fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, height: '3px', zIndex: 50, background: `linear-gradient(90deg, ${eraColors.border}00, ${eraColors.border}, ${scarcityColors.border}, ${eraColors.border}00)` }} />

      <div className="max-w-6xl mx-auto px-6 py-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 mb-6 text-xs px-3 py-1.5 rounded transition-colors"
          style={{ color: eraColors.border, backgroundColor: `${eraColors.border}10`, border: `1px solid ${eraColors.border}30` }}
        >
          <ArrowLeft className="w-3 h-3" /> Back to Dashboard
        </Link>

        {/* HERO */}
        <div className="rounded-xl p-6 mb-6 relative overflow-hidden" style={{ background: scarcityColors.bgGradient, border: `2px solid ${scarcityColors.border}40` }}>
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: `linear-gradient(90deg, ${eraColors.border}00, ${eraColors.border}, ${eraColors.border}00)` }} />

          <div className="flex gap-6 flex-wrap">
            <div className="flex-shrink-0">
              {(() => {
                const mr = instrumentIntelligence?.marketRegime;
                const TIER_COLOR = ['#4ade80','#86efac','#fde68a','#f59e0b','#fb923c','#f87171','#dc2626'];
                const REGIME_RING: Record<string, string> = { CALM: 'transparent', NORMAL: 'transparent', ELEVATED: 'rgba(245,158,11,0.20)', PANIC: 'rgba(248,113,113,0.28)' };
                const tierColor  = mr ? (TIER_COLOR[mr.tectonicTier] ?? eraColors.border) : eraColors.border;
                const regimeRing = mr ? (REGIME_RING[mr.fourStateRegime] ?? 'transparent') : 'transparent';
                const stressBarW = mr?.stressIndex != null ? Math.min(100, mr.stressIndex * 100) : 0;
                const imgFilter  = mr?.fourStateRegime === 'PANIC' ? 'saturate(0.85) brightness(0.94)' : 'none';
                const heroBoxShadow = [
                  `0 8px 32px rgba(0,0,0,0.6)`,
                  `0 0 20px ${eraColors.border}20`,
                  regimeRing !== 'transparent' ? `0 0 0 1px ${regimeRing}` : null,
                ].filter(Boolean).join(', ');

                return (
                  <>
                    {proxyHeroCoverUrl(variant.coverImageUrl) ? (
                      <button
                        onClick={() => setShowCoverLightbox(true)}
                        title="Click to enlarge"
                        className="block group relative cursor-zoom-in"
                        style={{ width: '210px', background: 'none', border: 'none', padding: 0 }}
                      >
                        <div className="rounded-lg overflow-hidden flex items-center justify-center" style={{ width: '210px', height: '310px', backgroundColor: 'rgba(0,0,0,0.3)', border: `2px solid ${eraColors.border}60`, boxShadow: heroBoxShadow }}>
                          <img
                            src={proxyHeroCoverUrl(variant.coverImageUrl)!}
                            alt={`${variant.workName} #${variant.issueNumber}`}
                            width={210}
                            height={310}
                            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', filter: imgFilter, transition: 'filter 400ms ease' }}
                          />
                        </div>
                        <div
                          className="absolute inset-0 rounded-lg flex items-end justify-center pb-2 opacity-0 group-hover:opacity-100 transition-opacity"
                          style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, transparent 60%)' }}
                        >
                          <span className="flex items-center gap-1 text-[9px] uppercase tracking-widest" style={{ color: eraColors.border }}>
                            ⊕ Enlarge
                          </span>
                        </div>
                      </button>
                    ) : (
                      <div className="rounded-lg overflow-hidden flex items-center justify-center" style={{ width: '210px', height: '310px', backgroundColor: 'rgba(0,0,0,0.3)', border: `2px solid ${eraColors.border}60`, boxShadow: heroBoxShadow }}>
                        <span className="text-4xl font-medium" style={{ color: `${eraColors.border}40` }}>{variant.workName.charAt(0)}</span>
                      </div>
                    )}

                    {/* Tectonic pressure bar + overlay badge */}
                    {mr && (
                      <div className="mt-2" style={{ width: '210px' }}>
                        <div style={{ height: '3px', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '2px', overflow: 'hidden' }}>
                          <div style={{ width: `${stressBarW}%`, height: '100%', backgroundColor: tierColor, borderRadius: '2px', transition: 'width 0.6s ease' }} />
                        </div>
                        <div className="flex items-center justify-between mt-1">
                          <span style={{ color: tierColor, fontSize: '8px', fontFamily: 'monospace', opacity: 0.75, letterSpacing: '0.05em' }}>
                            T{mr.tectonicTier} · {(mr.stressIndex! * 100).toFixed(0)}/100
                          </span>
                          {mr.titanOverlayActive && (
                            <span style={{ color: '#fb923c', fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.05em' }}>
                              ⊙ {mr.titanOverlayRemaining}t
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {variant.coverSource && (
                      <p className="text-[9px] text-center mt-1" style={{ color: 'rgba(255,255,255,0.46)' }}>Source: {variant.coverSource}</p>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between">
              <div>
                {/* Asset Class badge — canonical SOV / STD / OTC identity */}
                {(() => {
                  const assetKey = (variant.assetClass || 'OTC').toUpperCase();
                  const ac = ASSET_CLASS_HERO_CONFIG[assetKey] ?? ASSET_CLASS_HERO_CONFIG.OTC;
                  return (
                    <div className="mb-2">
                      <div className="inline-flex items-center gap-3 mb-1">
                        <span
                          className="text-sm px-3.5 py-1 rounded uppercase tracking-widest font-semibold"
                          style={{
                            backgroundColor: `${ac.color}18`,
                            color: ac.color,
                            border: `1px solid ${ac.color}60`,
                            fontFamily: 'monospace',
                            letterSpacing: '0.18em',
                            boxShadow: `0 0 12px ${ac.glowColor}, inset 0 0 8px ${ac.color}08`,
                            transition: 'box-shadow 0.25s ease, background-color 0.25s ease',
                            cursor: 'default',
                          }}
                          onMouseEnter={e => {
                            (e.currentTarget as HTMLElement).style.boxShadow = `0 0 32px ${ac.color}cc, 0 0 60px ${ac.color}44, inset 0 0 14px ${ac.color}14`;
                            (e.currentTarget as HTMLElement).style.backgroundColor = `${ac.color}26`;
                          }}
                          onMouseLeave={e => {
                            (e.currentTarget as HTMLElement).style.boxShadow = `0 0 12px ${ac.glowColor}, inset 0 0 8px ${ac.color}08`;
                            (e.currentTarget as HTMLElement).style.backgroundColor = `${ac.color}18`;
                          }}
                        >
                          {ac.label}
                        </span>
                        {/* Supporting chips: publisher · scarcity */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] px-2 py-0.5 rounded uppercase tracking-wider font-semibold" style={{ backgroundColor: `${eraColors.border}28`, color: 'rgba(255,255,255,0.88)', border: `1px solid ${eraColors.border}cc` }}>
                            {variant.publisher}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <ScarcityIcon className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.9)', filter: `drop-shadow(0 0 5px ${scarcityColors.border}ff)` }} />
                            <span className="text-[10px] px-2 py-0.5 rounded uppercase tracking-wider font-semibold" style={{ backgroundColor: `${scarcityColors.border}50`, color: 'rgba(255,255,255,0.92)', border: `1px solid ${scarcityColors.border}ff` }}>
                              {scarcityColors.label}
                            </span>
                          </div>
                        </div>
                      </div>
                      <p className="text-xs" style={{ color: 'rgba(255,255,255,0.78)', fontFamily: 'monospace', letterSpacing: '0.02em' }}>
                        {ac.desc}
                      </p>
                    </div>
                  );
                })()}

                {/* Fallback badge row when instrumentIntelligence not yet loaded */}
                {!instrumentIntelligence && (
                  <div className="flex items-center gap-2 flex-wrap mb-3">
                    <span className="text-[10px] px-2 py-0.5 rounded uppercase tracking-wider font-semibold" style={{ backgroundColor: `${eraColors.border}28`, color: 'rgba(255,255,255,0.88)', border: `1px solid ${eraColors.border}cc` }}>
                      {variant.publisher}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <ScarcityIcon className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.9)', filter: `drop-shadow(0 0 5px ${scarcityColors.border}ff)` }} />
                      <span className="text-[10px] px-2 py-0.5 rounded uppercase tracking-wider font-semibold" style={{ backgroundColor: `${scarcityColors.border}50`, color: 'rgba(255,255,255,0.92)', border: `1px solid ${scarcityColors.border}ff` }}>
                        {scarcityColors.label}
                      </span>
                    </div>
                  </div>
                )}

                <h1 className="text-3xl text-white mb-0" style={{ fontWeight: 600, lineHeight: 1.1 }}>
                  {variant.workName} #{variant.issueNumber}
                  <span style={{ color: 'rgba(255,255,255,0.62)', fontWeight: 400, fontSize: '1.5rem', marginLeft: '0.4rem' }}>
                    ({variant.productYear ?? variant.year})
                  </span>
                </h1>
                {variant.variantDescription && (
                  <p className="text-sm mb-0.5" style={{ color: 'rgba(255,255,255,0.68)' }}>{variant.variantDescription}</p>
                )}
                {/* Year divergence warning — series identity collapse detected */}
                {variant.yearDivergence && (
                  <div className="flex items-start gap-2 mb-1 px-2 py-1.5 rounded" style={{ backgroundColor: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.3)' }}>
                    <span style={{ color: 'rgb(251,191,36)', fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>⚠ Data Integrity</span>
                    <span style={{ color: 'rgba(251,191,36,0.75)', fontSize: '10px', lineHeight: 1.4 }}>
                      This variant ({variant.productYear}) is linked to a {variant.year} issue record — a {variant.yearGap}-year gap. The series title was collapsed during ingestion. Cover image and creator credits are suppressed to prevent false attribution.
                    </span>
                  </div>
                )}
                {/* Canonical identity fingerprint */}
                <p className="text-[10px] mb-0.5 tracking-widest uppercase" style={{ fontFamily: 'monospace', color: eraColors.border, opacity: 0.88, letterSpacing: '0.14em' }}>
                  {variant.publisher}
                  {` · ${variant.workName}`}
                  {` · #${variant.issueNumber}`}
                  {variantTypeLabel(variant.variantKey) ? ` (${variantTypeLabel(variant.variantKey)})` : ''}
                  {variant.yearDivergence
                    ? ` · variant year ${variant.productYear} / issue record ${variant.year}`
                    : variant.era ? ` · ${ERA_LABELS[variant.era] || variant.era}` : ''}
                  {variant.pricechartingId ? ` · PC-${variant.pricechartingId}` : ''}
                </p>
                {/* Major creators — writers and primary artists only. Suppressed when year diverges. */}
                {!variant.yearDivergence && (() => {
                  const creators = heroCreatorsData?.data || [];
                  const PRIORITY = ['writer', 'penciler', 'artist', 'creator', 'inker'];
                  const primary = creators
                    .filter(c => PRIORITY.includes(c.role.toLowerCase()))
                    .sort((a, b) => PRIORITY.indexOf(a.role.toLowerCase()) - PRIORITY.indexOf(b.role.toLowerCase()))
                    .slice(0, 5);
                  if (primary.length === 0) return null;
                  return (
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      {primary.map((c, i) => (
                        <Link key={c.name} href={`/creator/${encodeURIComponent(c.name)}`}>
                          <span style={{
                            fontSize: '10px',
                            color: i === 0 ? eraColors.border : 'rgba(255,255,255,0.78)',
                            fontFamily: 'Hind, sans-serif',
                            cursor: 'pointer',
                            letterSpacing: '0.02em',
                          }}>
                            <span style={{ color: 'rgba(255,255,255,0.55)', textTransform: 'uppercase', fontSize: '9px', letterSpacing: '0.06em' }}>{c.role}</span>
                            {' '}{c.name}
                            {i < primary.length - 1 && <span style={{ color: 'rgba(255,255,255,0.64)', marginLeft: '6px' }}>·</span>}
                          </span>
                        </Link>
                      ))}
                    </div>
                  );
                })()}
                {/* Cultural synopsis — full summary text */}
                {wikiSummary && !variant.yearDivergence ? (
                  <p className="text-[10px] mb-2 leading-snug" style={{ color: 'rgba(255,255,255,0.75)', maxWidth: '560px' }}>
                    {wikiSummary}
                  </p>
                ) : !variant.yearDivergence ? (
                  <p className="text-[10px] mb-2 leading-snug" style={{ color: 'rgba(255,255,255,0.62)', maxWidth: '560px' }}>
                    {variant.workName} #{variant.issueNumber}, published in {variant.productYear ?? variant.year} by {variant.publisher}.{ERA_CONTEXT[variant.era] ? ` ${ERA_CONTEXT[variant.era]}` : ''}
                  </p>
                ) : null}

                {/* Sovereign / Anchor / Atomic — three independent states of the same artifact */}
                <div className="flex gap-4 flex-wrap">
                  {instrumentStates?.sovereign && (
                    <div>
                      <div className="text-[9px] uppercase tracking-widest mb-0.5" style={{ color: eraColors.border, letterSpacing: '0.12em' }}>
                        Sovereign · CGC {instrumentStates.sovereign.grade}
                        {instrumentStates.anchor?.grade === instrumentStates.sovereign.grade && instrumentStates.anchor.salesVolume > 0 && (
                          <span style={{ color: 'rgba(255,255,255,0.55)', marginLeft: '5px' }}>{instrumentStates.anchor.salesVolume} sales</span>
                        )}
                      </div>
                      <div className="text-2xl" style={{ color: '#fff', fontFamily: 'monospace', fontWeight: 500, textShadow: `0 0 20px ${eraColors.border}40` }}>{fmt(instrumentStates.sovereign.priceCents)}</div>
                    </div>
                  )}
                  {instrumentStates?.anchor && instrumentStates.anchor.grade !== instrumentStates.sovereign?.grade && (
                    <div>
                      <div className="text-[9px] uppercase tracking-widest mb-0.5" style={{ color: 'rgba(255,255,255,0.68)', letterSpacing: '0.12em' }}>
                        Anchor · CGC {instrumentStates.anchor.grade}
                        {instrumentStates.anchor.salesVolume > 0 && (
                          <span style={{ color: 'rgba(255,255,255,0.74)', marginLeft: '4px' }}>{instrumentStates.anchor.salesVolume} sales</span>
                        )}
                      </div>
                      <div className="text-2xl" style={{ color: '#e2e8f0', fontFamily: 'monospace', fontWeight: 500 }}>{fmt(instrumentStates.anchor.priceCents)}</div>
                    </div>
                  )}
                  {instrumentStates?.atomic && (
                    <div>
                      <div className="text-[9px] uppercase tracking-widest mb-0.5" style={{ color: 'rgba(255,255,255,0.58)', letterSpacing: '0.12em' }}>Atomic · Raw</div>
                      <div className="text-2xl" style={{ color: '#cbd5e1', fontFamily: 'monospace', fontWeight: 500 }}>{fmt(instrumentStates.atomic.priceCents)}</div>
                    </div>
                  )}
                  {instrumentStates?.sovereignToAtomicMultiple != null && (
                    <div>
                      <div className="text-[9px] uppercase tracking-widest mb-0.5" style={{ color: 'rgba(255,255,255,0.76)', letterSpacing: '0.12em' }}>Sov / Raw ×</div>
                      <div className="text-2xl" style={{ color: '#94a3b8', fontFamily: 'monospace', fontWeight: 500 }}>{instrumentStates.sovereignToAtomicMultiple}×</div>
                    </div>
                  )}
                </div>
              </div>

              {/* CGC Census Population Histogram — only renders when snapshot data exists */}
              {censusSummary && (() => {
                const sovereignGrade = instrumentStates?.sovereign?.grade;
                const anchorGrade    = instrumentStates?.anchor?.grade;
                const maxCount = Math.max(...censusSummary.histogram.map(g => g.count), 1);
                return (
                  <div className="mt-4 pt-4" style={{ borderTop: `1px solid ${eraColors.border}22` }}>
                    <div className="flex items-baseline justify-between mb-2">
                      <span className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.60)' }}>
                        CGC Census · {censusSummary.totalGraded.toLocaleString()}
                        {censusSummary.scope === 'issue' && !censusSummary.isBaseVariant
                          ? <span style={{ color: 'rgba(255,200,100,0.80)', fontStyle: 'italic', textTransform: 'none', letterSpacing: 0 }}> series total · all printings</span>
                          : <span> graded</span>
                        }
                      </span>
                      <span className="text-[8px]" style={{ color: 'rgba(255,255,255,0.70)', fontFamily: 'monospace' }}>
                        snapshot {censusSummary.snapshotDate}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {censusSummary.histogram.map(g => {
                        const isSovereign = g.grade === sovereignGrade;
                        const isAnchor    = g.grade === anchorGrade && !isSovereign;
                        const isPeak      = g.count === maxCount;
                        const barPct = Math.max(2, (g.count / maxCount) * 100);
                        const barColor = isSovereign ? eraColors.border : isPeak ? 'rgba(255,255,255,0.70)' : isAnchor ? 'rgba(255,255,255,0.50)' : 'rgba(255,255,255,0.20)';
                        const labelColor = isSovereign ? eraColors.border : isPeak ? 'rgba(255,255,255,0.90)' : isAnchor ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.55)';
                        return (
                          <div key={g.grade} className="flex items-center gap-2">
                            <span className="text-[9px] w-7 text-right shrink-0" style={{ fontFamily: 'monospace', color: labelColor }}>{g.grade}</span>
                            <div className="flex-1 h-1.5 rounded-sm overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}>
                              <div className="h-full rounded-sm" style={{ width: `${barPct}%`, backgroundColor: barColor, boxShadow: isSovereign ? `0 0 5px ${eraColors.border}50` : isPeak ? '0 0 4px rgba(255,255,255,0.3)' : 'none' }} />
                            </div>
                            <span className="text-[9px] w-10 shrink-0 text-right" style={{ fontFamily: 'monospace', color: isPeak ? '#fff' : labelColor }}>{g.count.toLocaleString()}</span>
                            {isSovereign && <span className="text-[8px] shrink-0" style={{ color: eraColors.border, fontFamily: 'monospace', opacity: 0.9 }}>SOV</span>}
                            {isAnchor && !isSovereign && <span className="text-[8px] shrink-0" style={{ color: 'rgba(255,255,255,0.58)', fontFamily: 'monospace' }}>ANC</span>}
                            {isPeak && !isSovereign && !isAnchor && <span className="text-[8px] shrink-0" style={{ color: 'rgba(255,255,255,0.65)', fontFamily: 'monospace' }}>PEAK</span>}
                          </div>
                        );
                      })}
                    </div>
                    {censusSummary.floatConcentration != null && censusSummary.scope === 'variant' && (
                      <div className="mt-2 text-[8px]" style={{ color: 'rgba(255,255,255,0.48)', fontFamily: 'monospace' }}>
                        High-grade float (9.4–9.8): {(censusSummary.floatConcentration * 100).toFixed(1)}% of total
                      </div>
                    )}
                    {censusSummary.scope === 'issue' && !censusSummary.isBaseVariant && (
                      <div className="mt-2 text-[8px]" style={{ color: 'rgba(255,200,100,0.65)', fontFamily: 'monospace' }}>
                        Variant-specific census not yet ingested. Population above covers all printings of this issue.
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Buy / Sell + census + last price */}
              <div className="mt-4 pt-3 flex items-center gap-3 flex-wrap" style={{ borderTop: `1px solid ${eraColors.border}15` }}>
                <button
                  className="px-5 py-2 rounded text-sm uppercase tracking-wider transition-all"
                  style={{ backgroundColor: '#16a34a', color: '#fff', border: '1px solid #22c55e40', letterSpacing: '0.08em' }}
                  onClick={() => setExecModal({ open: true, action: 'buy' })}
                >
                  Buy
                </button>
                <button
                  className="px-5 py-2 rounded text-sm uppercase tracking-wider transition-all"
                  style={{ backgroundColor: 'rgba(220,38,38,0.15)', color: '#f87171', border: '1px solid #f8717140', letterSpacing: '0.08em' }}
                  onClick={() => setExecModal({ open: true, action: 'sell' })}
                >
                  Sell
                </button>

                <div className="flex flex-col ml-2">
                  <span className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.76)' }}>Last Price Data</span>
                  <span className="text-[11px]" style={{ color: 'rgba(255,255,255,0.78)', fontFamily: 'monospace' }}>{fmtDate(keyPrices.observedAt)}</span>
                </div>


              </div>
            </div>
          </div>
        </div>

        {/* STRUCTURAL BREAK INTEGRITY NOTICE */}
        {structuralBreak && !breakDismissed && (
          <div
            className="mb-3 px-4 py-2.5 rounded flex items-start justify-between gap-4 cursor-pointer"
            style={{ backgroundColor: 'rgba(251,191,36,0.05)', border: '1px solid rgba(251,191,36,0.22)' }}
            onClick={() => setBreakDismissed(true)}
          >
            <p className="text-[10px] uppercase tracking-widest leading-relaxed" style={{ color: 'rgba(251,191,36,0.75)', fontFamily: 'monospace', letterSpacing: '0.11em' }}>
              INTEGRITY NOTICE — Price series shows a structural break on {structuralBreak}.
              Historical data may reflect a prior instrument identity.
              Treat pre-break readings as unverified.
            </p>
            <span className="text-[9px] mt-0.5 shrink-0" style={{ color: 'rgba(251,191,36,0.4)', fontFamily: 'monospace' }}>DISMISS</span>
          </div>
        )}

        {/* PRICE CHART (full width) */}
        <div className="mb-4">
          <PriceChart history={priceHistory} workName={variant.workName} eraColors={eraColors} gradeLattice={gradeLattice} aiInsight={aiBlocks?.priceStory} />
        </div>

        {/* RSI — full width indicator pane directly below chart */}
        <div className="mb-4">
          <RsiPanel workName={variant.workName} assetId={variant.id} eraColors={eraColors} />
        </div>

        {/* PRICE STATS + NIGHTOWL — side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <PriceStatsPanel history={priceHistory} eraColors={eraColors} issueReferencePoints={issueReferencePoints ?? null} />
          <NightOwlPanel eraColors={eraColors} gradeLattice={extendedGradeLattice} instrumentIntelligence={instrumentIntelligence} intelligenceSynthesis={aiBlocks?.intelligenceSynthesis} />
        </div>

        {/* TEMPORAL MEMORY — full width */}
        {temporalMemory && (
          <div className="mb-4">
            <TemporalMemoryPanel mem={temporalMemory} eraColors={eraColors} gradeLattice={extendedGradeLattice} priceHistory={priceHistory ?? []} />
          </div>
        )}
        {/* CONTINUITY RECORD — full width, structural canon */}
        {arcData && arcData.totalArcs > 0 && (
          <div className="mb-4">
            <ContinuityRecordPanel data={arcData} eraColors={eraColors} />
          </div>
        )}
                {/* NARRATIVE & CULTURAL ARCHIVE */}
        {culturalData?.success && (
          <div className="mb-4">
            <CulturalArchivePanel data={culturalData} eraColors={eraColors} />
          </div>
        )}


        {/* GRADE SPREAD + CREATORS */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <GradeSpreadPanel grades={extendedGradeLattice} eraColors={eraColors} priceHistory={priceHistory ?? []} censusNarrative={aiBlocks?.censusNarrative} survivorBias={aiBlocks?.survivorBias} />
          <CreatorsPanel assetId={variant.id} eraColors={eraColors} creatorSignature={aiBlocks?.creatorSignature} />
        </div>

        {/* VARIANT COMPARISON MATRIX (only when variants exist) */}
        {otherPrintings.length > 0 && (
          <div className="mb-4">
            <VariantMatrixPanel
              currentVariant={variant}
              otherPrintings={otherPrintings}
              gradeLattice={gradeLattice}
              eraColors={eraColors}
            />
          </div>
        )}

        {/* ISSUE INTELLIGENCE (full width) */}
        <div className="mb-4">
          <NewsPanel
            workName={variant.workName}
            publisher={variant.publisher}
            assetId={variant.id}
            eraColors={eraColors}
            priceHistory={priceHistory ?? []}
            censusSummary={censusSummary}
            seriesIssues={seriesIssues}
            saleIntelligence={saleIntelligence}
            coverImageUrl={variant.coverImageUrl}
          />
        </div>

        {/* SERIES RANK (full width) */}
        {seriesIssues.length > 0 && (
          <div className="mb-4">
            <SeriesRankPanel seriesIssues={seriesIssues} currentId={variant.id} eraColors={eraColors} seriesName={variant.workName} currentEra={variant.era || ''} />
          </div>
        )}

        {/* RECENT SALES (full width) */}
        <div className="mb-4">
          <RecentSalesPanel sales={recentSales} saleIntelligence={saleIntelligence ?? null} priceHistory={priceHistory ?? []} eraColors={eraColors} />
        </div>

        {/* KEY ISSUES + ISSUE CONTEXT */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <RunHighlightsPanel
            workName={variant.workName}
            seriesIssues={seriesIssues}
            otherPrintings={otherPrintings}
            currentId={variant.id}
            currentIssueNumber={variant.issueNumber}
            eraColors={eraColors}
          />
          <IssueContextPanel
            variant={variant}
            keyPrices={keyPrices}
            series={series}
            eraColors={eraColors}
            anchorGradeRationale={aiBlocks?.anchorGradeRationale}
          />
        </div>

        {/* SERIES INFO */}
        <Panel title="Series" icon={<BookOpen className="w-3.5 h-3.5" />} eraColors={eraColors}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[
              { label: 'Publisher', val: variant.publisher },
              { label: 'Category', val: series.category },
              { label: 'Total Issues (series)', val: series.totalIssues > 0 ? series.totalIssues.toLocaleString() : '—' },
              { label: 'Issues Priced', val: series.totalPriced > 0 ? series.totalPriced.toLocaleString() : '—' },
              { label: 'Era', val: ERA_LABELS[variant.era] || variant.era },
              { label: 'Last Crawled', val: fmtDate(series.lastCrawled) },
            ].map(({ label, val }) => (
              <div key={label}>
                <div className="text-[9px] uppercase tracking-wider mb-0.5" style={{ color: 'rgba(255,255,255,0.3)' }}>{label}</div>
                <div className="text-xs" style={{ color: 'rgba(255,255,255,0.75)' }}>{val}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4" style={{ borderTop: `1px solid ${eraColors.border}15` }}>
            <div className="text-[9px] uppercase tracking-wider mb-1" style={{ color: 'rgba(255,255,255,0.3)' }}>Data Source</div>
            <div className="text-[10px]" style={{ color: 'rgba(255,255,255,0.4)' }}>Panel Profits · WAV pricing · CGC census-derived scarcity</div>
          </div>
        </Panel>
      </div>

      {/* Execution Preview Modal */}
      {execModal.open && instrumentIntelligence && (
        <ExecutionPreviewModal
          variant={variant}
          keyPrices={keyPrices}
          intel={instrumentIntelligence}
          onClose={() => setExecModal({ open: false, action: 'buy' })}
          eraColors={eraColors}
          action={execModal.action}
        />
      )}

      {/* Cover lightbox */}
      {showCoverLightbox && heroImage && (
        <div
          className="fixed inset-0 flex items-center justify-center"
          style={{ zIndex: 200, backgroundColor: 'rgba(0,0,0,0.92)', cursor: 'zoom-out' }}
          onClick={() => setShowCoverLightbox(false)}
          onKeyDown={(e) => e.key === 'Escape' && setShowCoverLightbox(false)}
          tabIndex={0}
        >
          <div
            className="relative flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '90vw', maxHeight: '90vh' }}
          >
            <div className="flex items-center justify-between w-full px-1">
              <span className="text-sm" style={{ color: 'rgba(255,255,255,0.5)', fontFamily: 'Hind, sans-serif' }}>
                {variant.workName} #{variant.issueNumber} · {variant.year}
              </span>
              <button
                onClick={() => setShowCoverLightbox(false)}
                className="text-xs px-3 py-1 rounded transition-colors"
                style={{ color: eraColors.border, border: `1px solid ${eraColors.border}40`, backgroundColor: `${eraColors.border}10` }}
              >
                Close ✕
              </button>
            </div>
            <img
              src={proxyHeroCoverUrl(heroImage)!}
              alt={`${variant.workName} #${variant.issueNumber}`}
              style={{
                width: 'min(480px, 80vw)',
                height: 'auto',
                display: 'block',
                imageRendering: '-webkit-optimize-contrast',
                boxShadow: `0 0 80px rgba(0,0,0,0.9), 0 0 40px ${eraColors.border}25`,
                border: `1px solid ${eraColors.border}35`,
                borderRadius: '4px',
              }}
            />
            <p className="text-[10px]" style={{ color: latestSaleImageUrl ? eraColors.border : 'rgba(255,255,255,0.2)' }}>
              {heroImageLabel} · Click outside to close · Escape</p>
          </div>
        </div>
      )}
    </div>
  );
}
