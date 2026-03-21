import { useQuery } from '@tanstack/react-query';
import { useState, useMemo } from 'react';
import { Link } from 'wouter';
import { Crown, Gem, Shield, Zap, Flame, Clock } from 'lucide-react';
import {
  ERA_COLORS,
  SCARCITY_COLORS,
  getEraColors,
  getScarcityColors,
  type ScarcityTier
} from '@/lib/design-system/colors';
import { proxyHeroCoverUrl } from '@/lib/coverProxy';

// ── Scarcity icon map ──────────────────────────────────────────────────────────
const SCARCITY_ICONS = {
  mythic:    Crown,
  legendary: Gem,
  epic:      Shield,
  rare:      Zap,
  uncommon:  Flame,
  common:    Clock,
} as const;

// ── Scarcity neon palette — vivid, readable on dark backgrounds ────────────────
const SCARCITY_NEON: Record<string, string> = {
  mythic:    '#c084fc',  // vivid violet
  legendary: '#f59e0b',  // bright amber
  epic:      '#f43f5e',  // vivid crimson
  rare:      '#60a5fa',  // bright sapphire
  uncommon:  '#4ade80',  // bright emerald
  common:    '#94a3b8',  // cool silver
};

// ── Scarcity legend (header) ───────────────────────────────────────────────────
const SCARCITY_LEGEND = [
  { key: 'mythic',    label: 'Mythic',    color: SCARCITY_NEON.mythic,    Icon: Crown  },
  { key: 'legendary', label: 'Legendary', color: SCARCITY_NEON.legendary, Icon: Gem    },
  { key: 'epic',      label: 'Epic',      color: SCARCITY_NEON.epic,      Icon: Shield },
  { key: 'rare',      label: 'Rare',      color: SCARCITY_NEON.rare,      Icon: Zap    },
  { key: 'uncommon',  label: 'Uncommon',  color: SCARCITY_NEON.uncommon,  Icon: Flame  },
  { key: 'common',    label: 'Common',    color: SCARCITY_NEON.common,    Icon: Clock  },
];

// ── Era legend (header) ────────────────────────────────────────────────────────
const ERA_LEGEND = [
  { key: 'platinum',    label: 'Platinum',  color: '#e5c06d' },
  { key: 'golden',      label: 'Golden',    color: ERA_COLORS.golden.border },
  { key: 'atomic',      label: 'Atomic',    color: '#a78bfa' },
  { key: 'silver',      label: 'Silver',    color: ERA_COLORS.silver.border },
  { key: 'bronze',      label: 'Bronze',    color: ERA_COLORS.bronze.border },
  { key: 'copper',      label: 'Copper',    color: ERA_COLORS.copper.border },
  { key: 'modern',      label: 'Modern',    color: ERA_COLORS.modern.border },
  { key: 'independent', label: 'Indie',     color: ERA_COLORS.independent.border },
  { key: 'postmodern',  label: 'Post-Mod',  color: ERA_COLORS.postmodern.border },
];

// ── Ontology helpers ───────────────────────────────────────────────────────────
function resolveProductionAge(year: number | null | undefined): string {
  if (!year) return 'unknown';
  if (year < 1938)  return 'platinum';
  if (year <= 1945) return 'golden';
  if (year <= 1955) return 'atomic';
  if (year <= 1969) return 'silver';
  if (year <= 1983) return 'bronze';
  if (year <= 1991) return 'copper';
  if (year <= 2003) return 'modern';
  if (year <= 2016) return 'independent';
  return 'postmodern';
}

function formatEraLabel(era: string): string {
  const map: Record<string, string> = {
    platinum: 'Platinum', golden: 'Golden', atomic: 'Atomic', silver: 'Silver',
    bronze: 'Bronze', copper: 'Copper', modern: 'Modern', independent: 'Indie',
    postmodern: 'Post-Mod', unknown: '—',
  };
  return map[era.toLowerCase()] ?? era;
}

function resolveLane(gradeStr: string | null | undefined): { label: string; color: string } {
  if (!gradeStr || ['NG','RAW',''].includes(gradeStr.toUpperCase())) {
    return { label: 'Lane 4 · Raw', color: '#6b7280' };
  }
  const g = parseFloat(gradeStr);
  if (isNaN(g))          return { label: 'Lane 4 · Raw',          color: '#6b7280' };
  if (g >= 9.8)          return { label: 'Lane 1 · Sovereign',    color: '#3b82f6' };
  if (g >= 9.4)          return { label: 'Lane 3 · Trophy',        color: '#f59e0b' };
  if (g >= 4.0)          return { label: 'Lane 2 · Graded Spine',  color: '#14b8a6' };
  return                        { label: 'Lane 2.5 · Transitional', color: '#d97706' };
}

// ── Asset class badge config ────────────────────────────────────────────────────
const ASSET_CLASS_CONFIG: Record<string, { color: string; label: string }> = {
  SOV:          { color: '#f59e0b', label: 'SOV'    },  // amber/gold
  VARIANT:      { color: '#a78bfa', label: 'VAR'    },  // violet
  STD:          { color: '#38bdf8', label: 'STD'    },  // sky blue
  OTC:          { color: '#fb923c', label: 'OTC'    },  // vivid orange
  UNICORN_CALL: { color: '#f472b6', label: 'UC'     },  // pink
};

function parseSeriesIssue(productName: string): { series: string; issueNum: string } {
  const match = productName.match(/^(.+?)\s+#(\d+[\w-]*)/);
  if (match) return { series: match[1].trim(), issueNum: match[2] };
  return { series: productName.replace(/\s*#[\d\w-]+.*$/, '').trim(), issueNum: '' };
}

// ── Regime → card filter ───────────────────────────────────────────────────────
const REGIME_IMG_FILTER: Record<string, string> = {
  CALM:     'none',
  NORMAL:   'none',
  ELEVATED: 'none',
  PANIC:    'saturate(0.65) brightness(0.85)',
};

// ── Interfaces ─────────────────────────────────────────────────────────────────
interface TickerMarketRegime {
  fourStateRegime: 'CALM' | 'NORMAL' | 'ELEVATED' | 'PANIC';
  tectonicTier: number;
  stressIndex: number | null;
  titanOverlayActive: boolean;
  titanOverlayTier: number;
  titanOverlayRemaining: number;
}

interface HammerEquityItem {
  entryId: string;
  assetId: string;
  assetType: string;
  displayRank: number;
  diversityBucket: string;
  coverImageUrl: string | null;
  pricing: {
    fmv_cents: number;
    grade: string;
    delta_30: number;
    delta_90: number;
  };
  risk: {
    liquidity_score: number;
    grade_uncertainty: number;
    census_volatility: number;
  };
  liquidity: {
    score: number;
    volume_24h: number;
    bid_ask_spread: number;
  };
  identity: {
    title: string;
    year: number;
    publisher: string;
    variant: string | null;
    productName: string;
    era: string;
    publicationEra: string;
    originEra: string;
    symbol: string;
    scarcityTier: string;
    detailUrl: string;
    assetClass: 'SOV' | 'VARIANT' | 'STD' | 'OTC' | 'UNICORN_CALL' | null;
    marketLane: '1' | '2' | '2.5' | '3' | '4' | null;
    priceConfirmed: boolean;
    anchorGrade: number | null;
    anchorPriceCents: number | null;
    sovereignGrade: number | null;
  };
}

interface HammerEquityResponse {
  surface: string;
  tickId: number;
  marketRegime: TickerMarketRegime | null;
  showing: number;
  totalEligible: number;
  totalInQueue: number;
  items: HammerEquityItem[];
}

// ── Formatters ─────────────────────────────────────────────────────────────────
function fmtUSD(cents: number): string {
  return '$' + (cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getDelta(delta: number): { arrow: string; color: string; text: string } {
  const sign = delta > 0 ? '+' : '';
  if (delta > 0) return { arrow: '▲', color: '#4ade80', text: `${sign}${delta.toFixed(2)}%` };
  if (delta < 0) return { arrow: '▼', color: '#f87171', text: `${delta.toFixed(2)}%` };
  return { arrow: '▬', color: '#94a3b8', text: '0.00%' };
}

// ── Card component ─────────────────────────────────────────────────────────────
function EquityCard({ item, regime }: { item: HammerEquityItem; regime?: string | null }) {
  const [hovered,   setHovered]   = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError,  setImgError]  = useState(false);

  const scarcityTier   = (item.identity.scarcityTier || 'common') as ScarcityTier;
  const scarcityColors = getScarcityColors(scarcityTier);

  const pubEra     = item.identity.publicationEra || resolveProductionAge(item.identity.year);
  const eraColors  = getEraColors(pubEra);

  const delta     = getDelta(item.pricing.delta_30);
  const { series, issueNum } = parseSeriesIssue(item.identity.productName);

  const hasVariant = item.identity.variant && item.identity.variant !== 'standard';
  const proxyUrl   = proxyHeroCoverUrl(item.coverImageUrl);
  const hasImage   = !!proxyUrl && !imgError;

  const imgFilter = REGIME_IMG_FILTER[regime ?? 'CALM'] ?? 'none';

  // Scarcity drives the glow — rarity speaks visually
  const glowColor   = scarcityColors.border;
  const borderColor = eraColors.border;

  const cardStyle: React.CSSProperties = {
    width: '188px',
    minWidth: '188px',
    height: '312px',
    borderRadius: '6px',
    border: hovered
      ? `2px solid ${glowColor}ff`
      : `1.5px solid ${glowColor}bb`,
    boxShadow: hovered
      ? `0 24px 52px rgba(0,0,0,0.85), 0 0 4px ${glowColor}ff, 0 0 12px ${glowColor}ff, 0 0 30px ${glowColor}ff, 0 0 60px ${glowColor}cc, 0 0 100px ${glowColor}88, inset 0 0 25px ${glowColor}44`
      : `0 4px 14px rgba(0,0,0,0.55), 0 0 6px ${glowColor}dd, 0 0 14px ${glowColor}55, inset 0 0 8px ${glowColor}18`,
    transform: hovered
      ? 'translateY(-10px) perspective(700px) rotateX(2deg) rotateY(-1deg)'
      : 'translateY(0) perspective(700px) rotateX(0) rotateY(0)',
    transition: 'all 280ms cubic-bezier(0.22, 1, 0.36, 1)',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    position: 'relative',
    cursor: 'pointer',
    backgroundColor: '#060a12',
    flexShrink: 0,
    outline: 'none',
  };

  return (
    <Link
      href={item.identity.detailUrl}
      style={cardStyle}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* ── Cover — fully unobstructed ────────────────────────────────────── */}
      <div style={{ position: 'relative', width: '188px', height: '210px', flexShrink: 0, overflow: 'hidden', paddingTop: '7px', backgroundColor: '#060a12' }}>

        {/* Cover image or era-tinted placeholder */}
        {hasImage ? (
          <img
            src={proxyUrl!}
            alt={series}
            width={188}
            height={240}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              objectPosition: 'center top',
              display: 'block',
              opacity: imgLoaded ? 1 : 0,
              transition: 'opacity 350ms ease, filter 280ms ease',
              filter: `${imgFilter}${hovered ? ' brightness(1.06) saturate(1.04)' : ' brightness(0.95)'}`,
            }}
          />
        ) : (
          // Placeholder — editorial, not apologetic
          <div style={{
            width: '100%',
            height: '100%',
            background: `linear-gradient(160deg, ${borderColor}22 0%, #060a12 55%, ${borderColor}0a 100%)`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
          }}>
            <span style={{
              fontSize: '60px',
              lineHeight: 1,
              color: `${borderColor}18`,
              fontFamily: 'Hind, sans-serif',
              fontWeight: 600,
              letterSpacing: '-2px',
            }}>
              {issueNum || '?'}
            </span>
            <span style={{
              fontSize: '9px',
              color: `${borderColor}50`,
              fontFamily: 'Hind, sans-serif',
              fontWeight: 500,
              textTransform: 'uppercase',
              letterSpacing: '1.5px',
              textAlign: 'center',
              maxWidth: '150px',
              lineHeight: 1.3,
            }}>
              {series.slice(0, 24)}
            </span>
          </div>
        )}

        {/* Loading shimmer while image resolves */}
        {hasImage && !imgLoaded && !imgError && (
          <div style={{
            position: 'absolute', inset: 0,
            background: `linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.07) 50%, rgba(255,255,255,0.03) 100%)`,
            animation: 'pulse 2s ease-in-out infinite',
          }} />
        )}

        {/* Depth vignette at base — no text, just shadow */}
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0, height: '18px',
          background: 'linear-gradient(0deg, rgba(6,10,18,0.55) 0%, transparent 100%)',
          pointerEvents: 'none',
        }} />
      </div>

      {/* ── Info strip — 3 rows, everything below the image ───────────────── */}
      <div style={{
        flex: 1,
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        padding: '7px 10px 8px',
        backgroundColor: '#060a12',
        borderTop: `1px solid ${glowColor}22`,
        position: 'relative', overflow: 'hidden',
      }}>
        {/* Era accent line at top of strip */}
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: '1px',
          background: `linear-gradient(90deg, transparent, ${borderColor}${hovered ? '55' : '22'}, transparent)`,
          transition: 'all 280ms ease',
        }} />

        {/* Row 1: title #issue (year) — single line, same for all cards */}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '3px', overflow: 'hidden' }}>
          <span style={{
            fontSize: '12px', fontWeight: 500,
            color: '#f1f5f9',
            fontFamily: 'Hind, sans-serif',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            flexShrink: 1, lineHeight: 1.2, minWidth: 0,
          }}>
            {series}
          </span>
          {issueNum && (
            <span style={{
              fontSize: '12px', fontWeight: 500,
              color: '#f1f5f9',
              fontFamily: 'ui-monospace, monospace',
              whiteSpace: 'nowrap', flexShrink: 0, letterSpacing: '-0.3px',
            }}>
              #{issueNum}
            </span>
          )}
          {hasVariant && (
            <span style={{
              fontSize: '12px', fontWeight: 500,
              color: '#cbd5e1',
              fontFamily: 'ui-monospace, monospace',
              whiteSpace: 'nowrap', flexShrink: 0, letterSpacing: '-0.3px',
            }}>
              {item.identity.variant}
            </span>
          )}
          {item.identity.year && (
            <span style={{
              fontSize: '12px', fontWeight: 500,
              color: '#cbd5e1',
              fontFamily: 'ui-monospace, monospace',
              whiteSpace: 'nowrap', flexShrink: 0, letterSpacing: '-0.3px',
              marginLeft: 'auto',
            }}>
              ({item.identity.year})
            </span>
          )}
        </div>


        {/* Row 2: FMV price (left) · session delta (right) — always shown, order book wired later */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', marginTop: '4px' }}>
          <span style={{
            fontSize: '14px', fontWeight: 600,
            color: '#fff',
            fontFamily: 'ui-monospace, monospace',
            letterSpacing: '-0.3px', lineHeight: 1.2,
          }}>
            {fmtUSD(item.pricing.fmv_cents)}
          </span>
          <span style={{
            fontSize: '11px',
            color: delta.color,
            fontFamily: 'ui-monospace, monospace',
            fontWeight: 500, flexShrink: 0,
          }}>
            {delta.arrow} {delta.text}
          </span>
        </div>

        {/* Row 3: pills — scarcity · grade · asset class */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
          {(() => {
            const neon = SCARCITY_NEON[scarcityTier] ?? '#94a3b8';
            return (
              <span style={{
                fontSize: '7.5px', fontFamily: 'ui-monospace, monospace', fontWeight: 500,
                color: neon,
                backgroundColor: `${neon}33`,
                border: `1px solid ${neon}cc`,
                borderRadius: '2px', padding: '0px 3px', lineHeight: '14px',
                flexShrink: 0, letterSpacing: '0.3px',
              }}>
                {scarcityColors.label}
              </span>
            );
          })()}
          <span style={{
            fontSize: '7.5px', fontFamily: 'ui-monospace, monospace', fontWeight: 500,
            color: 'rgba(255,255,255,0.90)', border: '1px solid rgba(255,255,255,0.45)',
            borderRadius: '2px', padding: '0px 3px', lineHeight: '14px',
            flexShrink: 0, letterSpacing: '0.3px',
          }}>
            {item.pricing.grade || 'RAW'}
          </span>
          {item.identity.assetClass && ASSET_CLASS_CONFIG[item.identity.assetClass] && (
            <span style={{
              fontSize: '7.5px', fontFamily: 'ui-monospace, monospace', fontWeight: 500,
              color: ASSET_CLASS_CONFIG[item.identity.assetClass].color,
              border: `1px solid ${ASSET_CLASS_CONFIG[item.identity.assetClass].color}88`,
              borderRadius: '2px', padding: '0px 3px', lineHeight: '14px',
              flexShrink: 0, letterSpacing: '0.3px',
            }}>
              {ASSET_CLASS_CONFIG[item.identity.assetClass].label}
            </span>
          )}
        </div>

        {/* Row 4: publisher (left) · era (right) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{
            fontSize: '9px', color: 'rgba(255,255,255,0.85)',
            fontFamily: 'Hind, sans-serif',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {/^unknown$/i.test(item.identity.publisher || '') ? '' : (item.identity.publisher || '').replace(/\s+Comics$/i, '')}
          </span>
          <span style={{
            fontSize: '9px', color: 'rgba(255,255,255,0.80)',
            fontFamily: 'Hind, sans-serif', fontWeight: 400,
            flexShrink: 0, letterSpacing: '0.2px',
          }}>
            {formatEraLabel(pubEra)}
          </span>
        </div>
      </div>
    </Link>
  );
}

// ── Skeleton card ──────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div
      className="flex-shrink-0 animate-pulse"
      style={{
        width: '188px', minWidth: '188px', height: '312px',
        borderRadius: '6px',
        backgroundColor: 'rgba(15,20,35,0.8)',
        border: '1.5px solid rgba(255,255,255,0.05)',
        display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Cover area shimmer — clean, no overlaid pills */}
      <div style={{
        width: '188px', height: '240px', flexShrink: 0,
        background: 'linear-gradient(160deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.02) 100%)',
      }} />
      {/* Info strip shimmer — 3 rows */}
      <div style={{
        flex: 1, padding: '7px 10px 8px',
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        borderTop: '1px solid rgba(255,255,255,0.04)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <div style={{ height: '11px', width: '90px', borderRadius: '2px', backgroundColor: 'rgba(255,255,255,0.07)' }} />
          <div style={{ height: '13px', width: '50px', borderRadius: '2px', backgroundColor: 'rgba(255,255,255,0.06)' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ height: '10px', width: '65px', borderRadius: '2px', backgroundColor: 'rgba(255,255,255,0.05)' }} />
          <div style={{ height: '10px', width: '45px', borderRadius: '2px', backgroundColor: 'rgba(255,255,255,0.05)' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ height: '9px', width: '110px', borderRadius: '2px', backgroundColor: 'rgba(255,255,255,0.04)' }} />
          <div style={{ height: '9px', width: '30px', borderRadius: '2px', backgroundColor: 'rgba(255,255,255,0.04)' }} />
        </div>
      </div>
    </div>
  );
}

// ── Scroll keyframes ───────────────────────────────────────────────────────────
const scrollKeyframes = `
@keyframes hammerEquityScroll {
  0%   { transform: translateX(0); }
  100% { transform: translateX(-50%); }
}
`;

// ── Main component ─────────────────────────────────────────────────────────────
export function HammerEquityTicker() {
  const [isPaused, setIsPaused] = useState(false);

  const { data: response, isLoading, isError } = useQuery<HammerEquityResponse>({
    queryKey: ['hammer-equity-ticker'],
    queryFn: async () => {
      const res = await fetch('/api/hammer/equity-ticker?tier=free');
      if (!res.ok) throw new Error('Failed to fetch hammer equity ticker');
      return res.json();
    },
    refetchInterval: 30000,
    staleTime:       25000,
    retry:           2,
    retryDelay:      5000,
  });

  const items         = useMemo(() => response?.items || [], [response]);
  const showing       = response?.showing ?? 0;
  const totalEligible = response?.totalEligible ?? 0;
  const tickId        = response?.tickId ?? 0;
  const marketRegime  = response?.marketRegime ?? null;

  const regimeColor = marketRegime?.fourStateRegime === 'PANIC'    ? '#f87171' :
                      marketRegime?.fourStateRegime === 'ELEVATED' ? '#fbbf24' : '#4ade80';

  const regimeBg = marketRegime?.fourStateRegime === 'PANIC'    ? 'rgba(248,113,113,0.12)' :
                   marketRegime?.fourStateRegime === 'ELEVATED' ? 'rgba(245,158,11,0.12)'  : 'rgba(74,222,128,0.10)';

  if (isLoading) {
    return (
      <div style={{ backgroundColor: '#070b15' }}>
        <TickerHeader showing={0} total={0} tick={0} regime={null} />
        <div className="overflow-hidden" style={{ padding: '10px 0' }}>
          <div className="flex gap-3 px-4">
            {Array.from({ length: 7 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        </div>
      </div>
    );
  }

  if (isError || items.length === 0) {
    return (
      <div style={{ backgroundColor: '#070b15' }}>
        <div className="w-full flex items-center gap-2 px-4 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: '#475569' }} />
          <span style={{ fontSize: '11px', color: '#475569', fontFamily: 'Hind, sans-serif', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            Equity Market — Awaiting Feed
          </span>
        </div>
      </div>
    );
  }

  const duplicatedItems = [...items, ...items];

  return (
    <div style={{ backgroundColor: '#070b15' }}>
      <style>{scrollKeyframes}</style>

      <TickerHeader
        showing={showing}
        total={totalEligible}
        tick={tickId}
        regime={marketRegime}
        regimeColor={regimeColor}
        regimeBg={regimeBg}
      />

      {/* Scroll rail */}
      <div
        className="overflow-hidden"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        style={{ padding: '12px 0 14px' }}
      >
        <div
          className="flex gap-3"
          style={{
            animation: 'hammerEquityScroll 600s linear infinite',
            animationPlayState: isPaused ? 'paused' : 'running',
            width: 'max-content',
            paddingLeft: '16px',
          }}
        >
          {duplicatedItems.map((item, i) => (
            <EquityCard key={`${item.entryId}-${i}`} item={item} regime={marketRegime?.fourStateRegime} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Header bar (extracted for reuse) ──────────────────────────────────────────
function TickerHeader({
  showing, total, tick, regime,
  regimeColor = '#4ade80',
  regimeBg    = 'rgba(74,222,128,0.10)',
}: {
  showing: number; total: number; tick: number;
  regime: TickerMarketRegime | null;
  regimeColor?: string; regimeBg?: string;
}) {
  return (
    <div
      style={{
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        backgroundColor: '#0a0f1c',
      }}
    >
      {/* Top row: status | scarcity legend | era legend */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          paddingTop: '8px', paddingBottom: '6px',
          paddingLeft: '16px', paddingRight: '16px',
          borderBottom: '1px solid rgba(255,255,255,0.04)',
          gap: '12px',
        }}
      >
        {/* Left: era color key */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', justifyContent: 'flex-start' }}>
          {ERA_LEGEND.map(({ key, label, color }) => (
            <div key={key} className="flex items-center gap-1">
              <div style={{
                width: '6px', height: '6px', borderRadius: '50%',
                backgroundColor: color,
                boxShadow: `0 0 5px ${color}80`,
                flexShrink: 0,
              }} />
              <span style={{ fontSize: '9px', color, fontFamily: 'Hind, sans-serif', fontWeight: 500 }}>
                {label}
              </span>
            </div>
          ))}
        </div>

        {/* Center: scarcity legend */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px' }}>
          {SCARCITY_LEGEND.map(({ key, label, color, Icon }) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Icon size={9} style={{ color, flexShrink: 0, filter: `drop-shadow(0 0 3px ${color}aa)` }} />
              <span style={{ fontSize: '9px', color, fontFamily: 'ui-monospace, monospace', fontWeight: 500, letterSpacing: '0.04em' }}>
                {label}
              </span>
            </div>
          ))}
        </div>

        {/* Right: status */}
        <div className="flex items-center gap-3" style={{ justifyContent: 'flex-end' }}>
          {regime && (
            <span style={{
              fontSize: '9px', fontWeight: 500,
              padding: '1px 7px', borderRadius: '3px',
              backgroundColor: regimeBg,
              color: regimeColor,
              border: `1px solid ${regimeColor}55`,
              fontFamily: 'Hind, sans-serif',
              letterSpacing: '0.05em',
            }}>
              {regime.fourStateRegime}
            </span>
          )}
          <span style={{ fontSize: '10px', color: '#334155', fontFamily: 'Hind, sans-serif' }}>
            {showing.toLocaleString()} / {total.toLocaleString()} · Tick {tick}
          </span>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: '#4ade80' }} />
            <span style={{ fontSize: '10px', color: '#4ade80', fontFamily: 'Hind, sans-serif', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              Equity Market
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
