import { useQuery } from '@tanstack/react-query';
import { useState, useMemo } from 'react';
import { Link } from 'wouter';
import { BarChart3, Shield, Activity, Layers, ArrowRight } from 'lucide-react';

const SURFACE_ORDER = ['INDEX', 'OPTIONS', 'CREDIT', 'VOLATILITY', 'SWAPS'] as const;
type SurfaceKey = typeof SURFACE_ORDER[number];

const SURFACE_LABELS: Record<SurfaceKey, string> = {
  INDEX: 'INDEX',
  OPTIONS: 'OPTIONS',
  CREDIT: 'CREDIT',
  VOLATILITY: 'VOL',
  SWAPS: 'SWAPS',
};

const SURFACE_COLORS: Record<SurfaceKey, { primary: string; bg: string; bgHover: string; border: string; glow: string }> = {
  INDEX: {
    primary: '#8A9AAC',
    bg: 'rgba(42, 58, 74, 0.70)',
    bgHover: 'rgba(52, 72, 92, 0.85)',
    border: '#8A9AAC',
    glow: '0 0 14px rgba(138, 154, 172, 0.50)',
  },
  OPTIONS: {
    primary: '#4ade80',
    bg: 'rgba(15, 42, 30, 0.70)',
    bgHover: 'rgba(20, 55, 40, 0.85)',
    border: '#4ade80',
    glow: '0 0 14px rgba(74, 222, 128, 0.40)',
  },
  CREDIT: {
    primary: '#E0B840',
    bg: 'rgba(90, 63, 20, 0.70)',
    bgHover: 'rgba(110, 78, 28, 0.85)',
    border: '#E0B840',
    glow: '0 0 14px rgba(224, 184, 64, 0.45)',
  },
  VOLATILITY: {
    primary: '#A78BFA',
    bg: 'rgba(58, 38, 90, 0.70)',
    bgHover: 'rgba(72, 48, 110, 0.85)',
    border: '#A78BFA',
    glow: '0 0 14px rgba(167, 139, 250, 0.45)',
  },
  SWAPS: {
    primary: '#2DD4BF',
    bg: 'rgba(15, 55, 52, 0.70)',
    bgHover: 'rgba(20, 72, 68, 0.85)',
    border: '#2DD4BF',
    glow: '0 0 14px rgba(45, 212, 191, 0.45)',
  },
};

const SURFACE_ICONS: Record<SurfaceKey, any> = {
  INDEX: BarChart3,
  OPTIONS: Activity,
  CREDIT: Shield,
  VOLATILITY: Activity,
  SWAPS: Layers,
};

interface AssetItem {
  entryId: string;
  assetId?: string;
  assetType: string;
  displayRank?: number;
  diversityBucket?: string;
  symbol: string;
  displayName: string;
  pricing: Record<string, any>;
  risk?: Record<string, any>;
  liquidity?: Record<string, any>;
  parameters?: Record<string, any>;
  valueUnit?: string;
  detailUrl?: string;
}

interface SurfaceData {
  showing: number;
  totalInQueue: number;
  items: AssetItem[];
}

interface HammerAssetResponse {
  tickId: number;
  totalShowing: number;
  totalEligible: number;
  surfaces: Partial<Record<SurfaceKey, SurfaceData>>;
}

function formatNumber(n: number, decimals = 2): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function formatUSD(cents: number): string {
  const val = cents / 100;
  const sign = val < 0 ? '-' : '';
  return `${sign}$${formatNumber(Math.abs(val))}`;
}

function getExposureStatement(item: AssetItem, assetType: string): string {
  switch (assetType) {
    case 'INDEX': {
      const count = item.parameters?.constituents ?? 0;
      const franchise = item.parameters?.franchise || '';
      const method = item.parameters?.method || 'weighted';
      if (franchise) {
        return `Tracks ${count} comic equities across ${franchise} IP, ${method}-weighted`;
      }
      return `Composite index tracking ${count} comic equities`;
    }
    case 'OPTIONS': {
      const isCall = item.diversityBucket === 'call' || item.symbol?.includes('-C-');
      const strike = item.pricing?.strike ?? 0;
      const expiry = item.pricing?.expiry_tick ?? 0;
      const underlying = item.parameters?.underlying ?? 'unknown';
      const action = isCall ? 'buy' : 'sell';
      return `Right to ${action} ${underlying} exposure at $${formatNumber(strike)} by Tick ${expiry}`;
    }
    case 'CREDIT': {
      const coupon = item.pricing?.coupon ?? 0;
      const maturity = item.pricing?.maturity_tick ?? 0;
      const rating = item.pricing?.credit_rating ?? '—';
      return `${rating}-rated debt paying ${coupon.toFixed(2)}% coupon, matures Tick ${maturity}`;
    }
    case 'VOLATILITY': {
      const rawLevel = item.pricing?.level ?? 0;
      const level = rawLevel / 100;
      const lookback = item.pricing?.lookback_ticks ?? 0;
      let regime = 'low';
      if (level >= 40) regime = 'high';
      else if (level >= 20) regime = 'moderate';
      return `Implied volatility at ${formatNumber(level)} (${regime} stress), ${lookback}-tick lookback`;
    }
    case 'SWAPS': {
      const notional = item.pricing?.notional_cents ?? 0;
      return `Total return swap with ${formatUSD(notional)} notional exposure`;
    }
    default:
      return 'Structured market instrument';
  }
}

function getAnchorMetric(item: AssetItem, assetType: string): { label: string; value: string; color: string } {
  const colors = SURFACE_COLORS[assetType as SurfaceKey] || SURFACE_COLORS.INDEX;
  switch (assetType) {
    case 'INDEX':
      return { label: 'Level', value: formatNumber(item.pricing?.level ?? 0), color: '#fff' };
    case 'OPTIONS':
      return { label: 'Premium', value: formatUSD(item.pricing?.premium_cents ?? 0), color: colors.primary };
    case 'CREDIT':
      return { label: 'Yield', value: `${(item.pricing?.yield ?? 0).toFixed(2)}%`, color: colors.primary };
    case 'VOLATILITY': {
      const rawLevel = item.pricing?.level ?? 0;
      return { label: 'Level', value: formatNumber(rawLevel / 100), color: '#fff' };
    }
    case 'SWAPS':
      return { label: 'Notional', value: formatUSD(item.pricing?.notional_cents ?? 0), color: '#fff' };
    default:
      return { label: 'Value', value: '—', color: '#fff' };
  }
}

function getSecondaryMetric(item: AssetItem, assetType: string): { label: string; value: string; color: string } | null {
  switch (assetType) {
    case 'INDEX': {
      const deltaPct = item.pricing?.delta_pct ?? 0;
      const sign = deltaPct > 0 ? '+' : '';
      const color = deltaPct > 0 ? '#4ade80' : deltaPct < 0 ? '#f87171' : '#9ca3af';
      return { label: 'Change', value: `${sign}${deltaPct.toFixed(2)}%`, color };
    }
    case 'OPTIONS': {
      const strike = item.pricing?.strike ?? 0;
      return { label: 'Strike', value: `$${formatNumber(strike)}`, color: '#fff' };
    }
    case 'CREDIT': {
      const pricePct = (item.pricing?.price_pct ?? 0) / 100;
      return { label: 'Price', value: `${formatNumber(pricePct)}%`, color: '#fff' };
    }
    case 'VOLATILITY': {
      const delta = item.pricing?.delta ?? 0;
      const sign = delta > 0 ? '+' : '';
      const color = delta > 0 ? '#4ade80' : delta < 0 ? '#f87171' : '#9ca3af';
      return { label: 'Change', value: `${sign}${delta.toFixed(2)}`, color };
    }
    case 'SWAPS': {
      const net = item.pricing?.net_exposure_cents ?? 0;
      const color = net >= 0 ? '#4ade80' : '#f87171';
      return { label: 'Net Exposure', value: formatUSD(net), color };
    }
    default:
      return null;
  }
}

function AssetCard({ item, assetType }: { item: AssetItem; assetType: string }) {
  const surfaceKey = assetType as SurfaceKey;
  const colors = SURFACE_COLORS[surfaceKey] || SURFACE_COLORS.INDEX;
  const Icon = SURFACE_ICONS[surfaceKey] || BarChart3;
  const exposure = getExposureStatement(item, assetType);
  const anchor = getAnchorMetric(item, assetType);
  const secondary = getSecondaryMetric(item, assetType);

  const isCall = assetType === 'OPTIONS' && (item.diversityBucket === 'call' || item.symbol?.includes('-C-'));
  const isPut = assetType === 'OPTIONS' && !isCall;

  let optionColors = colors;
  if (isPut) {
    optionColors = {
      ...colors,
      primary: '#f87171',
      border: '#f87171',
      bg: 'rgba(42, 15, 20, 0.70)',
      bgHover: 'rgba(55, 20, 28, 0.85)',
      glow: '0 0 14px rgba(248, 113, 113, 0.40)',
    };
  }
  const c = assetType === 'OPTIONS' ? optionColors : colors;

  const typeBadge = assetType === 'OPTIONS'
    ? (isCall ? 'CALL' : 'PUT')
    : SURFACE_LABELS[surfaceKey] || assetType;

  const defaultBorder = `1px solid ${c.border}50`;
  const hoverBorder = `1px solid ${c.border}`;

  return (
    <Link
      href={item.detailUrl || '#'}
      className="flex-shrink-0 flex flex-col rounded cursor-pointer group outline-none focus-visible:ring-2"
      style={{
        width: '230px',
        minWidth: '230px',
        fontFamily: 'Hind, sans-serif',
        fontWeight: 300,
        backgroundColor: c.bg,
        border: defaultBorder,
        borderLeft: `3px solid ${c.border}`,
        padding: '10px 12px 8px',
        transition: 'all 200ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        position: 'relative',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.border = hoverBorder;
        e.currentTarget.style.borderLeft = `3px solid ${c.border}`;
        e.currentTarget.style.boxShadow = c.glow;
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.backgroundColor = c.bgHover;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.border = defaultBorder;
        e.currentTarget.style.borderLeft = `3px solid ${c.border}`;
        e.currentTarget.style.boxShadow = 'none';
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.backgroundColor = c.bg;
      }}
    >
      <div className="flex items-center justify-between mb-1">
        <span
          className="text-[9px] px-1.5 py-0.5 rounded uppercase font-bold tracking-wider"
          style={{
            backgroundColor: `${c.primary}25`,
            color: c.primary,
            border: `1px solid ${c.primary}50`,
          }}
        >
          {typeBadge}
        </span>
        <Icon className="w-3.5 h-3.5" style={{ color: c.primary, filter: `drop-shadow(0 0 4px ${c.primary}60)` }} />
      </div>

      <div
        className="text-[12px] font-bold truncate"
        style={{ fontFamily: 'Hind, sans-serif', fontWeight: 700, color: '#fff', letterSpacing: '0.2px' }}
      >
        {item.displayName}
      </div>
      <div className="text-[11px] truncate mt-0.5" style={{ color: c.primary, fontWeight: 500 }}>
        {item.symbol}
      </div>

      <div
        className="text-[9px] mt-1.5 leading-snug"
        style={{
          color: 'rgba(255,255,255,0.75)',
          lineHeight: '1.4',
          minHeight: '28px',
        }}
      >
        {exposure}
      </div>

      <div
        className="flex items-baseline justify-between mt-2 pt-2"
        style={{ borderTop: `1px solid ${c.border}40` }}
      >
        <div>
          <div className="text-[9px] uppercase tracking-wider" style={{ color: c.primary, fontWeight: 600 }}>{anchor.label}</div>
          <div
            className="text-[15px] font-bold"
            style={{
              fontFamily: 'Hind, sans-serif',
              color: anchor.color,
              fontWeight: 700,
              textShadow: '0 1px 3px rgba(0,0,0,0.4)',
            }}
          >
            {anchor.value}
          </div>
        </div>
        {secondary && (
          <div className="text-right">
            <div className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.6)', fontWeight: 500 }}>{secondary.label}</div>
            <div
              className="text-[13px] font-bold"
              style={{ fontFamily: 'Hind, sans-serif', color: secondary.color, fontWeight: 700 }}
            >
              {secondary.value}
            </div>
          </div>
        )}
      </div>

      <div
        className="flex items-center justify-center mt-2 pt-1.5 group-hover:opacity-100 opacity-60 transition-opacity"
        style={{ borderTop: `1px solid ${c.border}25` }}
      >
        <span
          className="text-[10px] flex items-center gap-1"
          style={{
            color: c.primary,
            fontWeight: 600,
            letterSpacing: '0.3px',
            textShadow: `0 0 6px ${c.primary}40`,
          }}
        >
          Open Instrument
          <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
        </span>
      </div>
    </Link>
  );
}

function renderCard(item: AssetItem) {
  return <AssetCard item={item} assetType={item.assetType} />;
}

function SkeletonCard() {
  return (
    <div
      className="flex-shrink-0 flex flex-col rounded animate-pulse"
      style={{
        width: '230px',
        minWidth: '230px',
        backgroundColor: 'rgba(58, 63, 69, 0.5)',
        border: '1px solid rgba(255,255,255,0.05)',
        padding: '10px 12px',
      }}
    >
      <div className="h-3 w-12 rounded mb-1.5" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }} />
      <div className="h-3 w-3/4 rounded" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }} />
      <div className="h-2 w-1/2 rounded mt-1" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }} />
      <div className="h-6 w-full rounded mt-1.5" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }} />
      <div className="h-4 w-1/3 rounded mt-1.5" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }} />
      <div className="h-3 w-1/3 rounded mt-2 mx-auto" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }} />
    </div>
  );
}

const scrollKeyframes = `
@keyframes hammerAssetScroll {
  0% { transform: translateX(0); }
  100% { transform: translateX(-50%); }
}
`;

export function HammerAssetTicker() {
  const [isPaused, setIsPaused] = useState(false);

  const { data: response, isLoading, isError } = useQuery<HammerAssetResponse>({
    queryKey: ['hammer-asset-ticker'],
    queryFn: async () => {
      const res = await fetch('/api/hammer/asset-ticker?tier=free');
      if (!res.ok) throw new Error('Failed to fetch hammer asset ticker');
      return res.json();
    },
    refetchInterval: 30000,
    staleTime: 25000,
    retry: 2,
    retryDelay: 5000,
  });

  const { interleavedItems, surfaceCounts } = useMemo(() => {
    if (!response?.surfaces) return { interleavedItems: [], surfaceCounts: {} as Partial<Record<SurfaceKey, number>> };

    const surfaceArrays: AssetItem[][] = [];
    const counts: Partial<Record<SurfaceKey, number>> = {};

    for (const key of SURFACE_ORDER) {
      const surface = response.surfaces[key];
      if (surface?.items?.length) {
        surfaceArrays.push(surface.items.map(it => ({ ...it, assetType: key })));
        counts[key] = surface.showing;
      } else {
        counts[key] = 0;
      }
    }

    if (surfaceArrays.length === 0) return { interleavedItems: [], surfaceCounts: counts };

    const maxLen = Math.max(...surfaceArrays.map(a => a.length));
    const result: AssetItem[] = [];
    for (let i = 0; i < maxLen; i++) {
      for (const arr of surfaceArrays) {
        if (i < arr.length) result.push(arr[i]);
      }
    }

    return { interleavedItems: result, surfaceCounts: counts };
  }, [response]);

  const totalShowing = response?.totalShowing ?? 0;
  const totalEligible = response?.totalEligible ?? 0;
  const tickId = response?.tickId ?? 0;

  if (isLoading) {
    return (
      <div style={{ backgroundColor: '#0a0f1a' }}>
        <div
          className="w-full flex items-center px-4 py-1.5"
          style={{ backgroundColor: '#0f172a', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
        >
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ backgroundColor: '#F59E0B' }} />
            <span className="text-xs uppercase tracking-wider" style={{ fontFamily: 'Hind, sans-serif', color: '#F59E0B' }}>
              ASSET MARKET
            </span>
            <span className="text-xs text-gray-500" style={{ fontFamily: 'Hind, sans-serif' }}>
              Loading instruments...
            </span>
          </div>
        </div>
        <div className="overflow-hidden" style={{ padding: '8px 0' }}>
          <div className="flex gap-2 px-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isError || interleavedItems.length === 0) {
    return (
      <div style={{ backgroundColor: '#0a0f1a' }}>
        <div
          className="w-full flex items-center px-4 py-1.5"
          style={{ backgroundColor: '#0f172a', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
        >
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#6B7280' }} />
            <span className="text-xs uppercase tracking-wider" style={{ fontFamily: 'Hind, sans-serif', color: '#9CA3AF' }}>
              ASSET MARKET
            </span>
            <span className="text-xs text-gray-500" style={{ fontFamily: 'Hind, sans-serif' }}>
              {isError ? 'Awaiting asset feed...' : 'No instruments available'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const duplicatedItems = [...interleavedItems, ...interleavedItems];

  return (
    <div style={{ backgroundColor: '#0a0f1a' }}>
      <style>{scrollKeyframes}</style>

      <div
        className="w-full px-4 py-2"
        style={{ backgroundColor: '#0f172a', borderBottom: '1px solid rgba(255,255,255,0.08)' }}
      >
        <div className="flex items-center justify-center gap-3 mb-2">
          <div className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ backgroundColor: '#F59E0B' }} />
          <span className="text-sm uppercase tracking-wider" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 600, color: '#F59E0B' }}>
            ASSET MARKET
          </span>
          <span className="text-[11px] text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
            {totalShowing.toLocaleString()} instruments across {(Object.values(surfaceCounts) as number[]).filter(c => c > 0).length} surfaces
          </span>
          <span className="text-[11px] text-gray-500">·</span>
          <span className="text-[11px] text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
            Tick {tickId}
          </span>
        </div>

        <div className="flex items-center justify-center">
          <div
            className="flex items-center gap-4 px-3 py-1.5 rounded"
            style={{ backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}
          >
            {SURFACE_ORDER.map(key => {
              const count = surfaceCounts[key] ?? 0;
              const c = SURFACE_COLORS[key];
              return (
                <div key={key} className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: c.primary, boxShadow: `0 0 6px ${c.primary}80` }} />
                  <span className="text-[11px]" style={{ color: c.primary, fontFamily: 'Hind, sans-serif', fontWeight: 600, textShadow: `0 0 6px ${c.primary}60` }}>
                    {SURFACE_LABELS[key]} ({count})
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div
        className="overflow-hidden"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        style={{ padding: '8px 0' }}
      >
        <div
          className="flex gap-2"
          style={{
            animation: `hammerAssetScroll 50s linear infinite`,
            animationPlayState: isPaused ? 'paused' : 'running',
            width: 'max-content',
          }}
        >
          {duplicatedItems.map((item, index) => (
            <div key={`${item.entryId}-${index}`} className="flex-shrink-0 flex">
              {renderCard(item)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
