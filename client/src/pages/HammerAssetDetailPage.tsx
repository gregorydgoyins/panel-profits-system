import { useQuery } from '@tanstack/react-query';
import { useParams, Link } from 'wouter';
import { ArrowLeft, BarChart3, Activity, Layers, Shield, ArrowRight } from 'lucide-react';

interface Constituent {
  id: string;
  productName: string;
  fmv98Cents: number | null;
}

interface AssetDetailResponse {
  instrument: {
    id: string;
    symbol: string;
    assetType: string;
    displayName: string;
    description: string;
    pricing: Record<string, any>;
    parameters: Record<string, any>;
    valueUnit: string;
  };
  constituents: Constituent[];
}

function formatCents(cents: number): string {
  return '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatNumber(n: number, decimals = 2): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

const SURFACE_META: Record<string, { color: string; label: string; icon: any; bgGradient: string }> = {
  index: { color: '#8A9AAC', label: 'INDEX', icon: BarChart3, bgGradient: 'linear-gradient(145deg, rgba(30,45,65,0.9) 0%, rgba(42,58,74,0.9) 100%)' },
  option: { color: '#4ade80', label: 'OPTION', icon: Activity, bgGradient: 'linear-gradient(145deg, rgba(10,35,25,0.9) 0%, rgba(15,50,35,0.9) 100%)' },
  bond: { color: '#E0B840', label: 'BOND', icon: Shield, bgGradient: 'linear-gradient(145deg, rgba(70,48,15,0.9) 0%, rgba(90,63,20,0.9) 100%)' },
  volatility: { color: '#A78BFA', label: 'VOLATILITY', icon: Activity, bgGradient: 'linear-gradient(145deg, rgba(45,28,72,0.9) 0%, rgba(58,38,90,0.9) 100%)' },
  swap: { color: '#2DD4BF', label: 'SWAP', icon: Layers, bgGradient: 'linear-gradient(145deg, rgba(10,42,40,0.9) 0%, rgba(15,55,52,0.9) 100%)' },
};

function getSurfaceMeta(assetType: string) {
  const key = assetType.toLowerCase();
  return SURFACE_META[key] || SURFACE_META.index;
}

function getExplanation(assetType: string, instrument: AssetDetailResponse['instrument']): string {
  const key = assetType.toLowerCase();
  switch (key) {
    case 'index':
      return `This index measures the composite value of ${instrument.parameters?.constituents ?? 'multiple'} comic equities. It does not represent a tradable asset — it is a measurement. Index levels are expressed as points, not dollars. Changes in the index reflect changes in the underlying equities' canonical values.`;
    case 'option':
      return `This option gives the holder the right — but not the obligation — to buy or sell exposure to the underlying asset at a predetermined price (strike) before a specific tick (expiry). The premium is what you pay for this right. Greeks measure sensitivity to different market factors.`;
    case 'bond':
      return `This is a debt instrument that pays a fixed coupon rate and returns principal at maturity. The yield reflects the effective return based on the current market price. A price above 100% means the bond trades at a premium; below 100% is a discount.`;
    case 'volatility':
      return `This measures the implied volatility — the market's expectation of future price movement — for a set of comic equities. Higher levels indicate more uncertainty. It is a measurement, not a price. Stress regimes affect execution conditions across the platform.`;
    case 'swap':
      return `This total return swap exchanges the economic performance of one exposure for another. The notional amount defines the scale. Net exposure shows the current mark-to-market position. Margin is required to maintain the position.`;
    default:
      return 'This is a structured market instrument within the Panel Profits ecosystem.';
  }
}

function PricingSection({ pricing, assetType, color }: { pricing: Record<string, any>; assetType: string; color: string }) {
  const key = assetType.toLowerCase();

  const sections: { label: string; value: string; highlight?: boolean }[] = [];

  switch (key) {
    case 'index':
      sections.push({ label: 'Level', value: formatNumber(pricing.level ?? 0), highlight: true });
      if (pricing.delta_pct !== undefined) {
        const d = pricing.delta_pct;
        sections.push({ label: 'Change', value: `${d > 0 ? '+' : ''}${d.toFixed(2)}%` });
      }
      break;
    case 'option':
      sections.push({ label: 'Premium', value: formatCents(pricing.premium_cents ?? 0), highlight: true });
      sections.push({ label: 'Strike', value: `$${formatNumber(pricing.strike ?? 0)}` });
      if (pricing.iv !== undefined) sections.push({ label: 'Implied Vol', value: `${(pricing.iv * 100).toFixed(1)}%` });
      if (pricing.expiry_tick !== undefined) sections.push({ label: 'Expiry Tick', value: String(pricing.expiry_tick) });
      break;
    case 'bond':
      sections.push({ label: 'Yield', value: `${(pricing.yield ?? 0).toFixed(2)}%`, highlight: true });
      sections.push({ label: 'Price', value: `${formatNumber((pricing.price_pct ?? 0) / 100)}%` });
      sections.push({ label: 'Coupon', value: `${(pricing.coupon ?? 0).toFixed(2)}%` });
      if (pricing.maturity_tick !== undefined) sections.push({ label: 'Maturity Tick', value: String(pricing.maturity_tick) });
      if (pricing.credit_rating) sections.push({ label: 'Rating', value: pricing.credit_rating });
      break;
    case 'volatility':
      sections.push({ label: 'Level', value: formatNumber((pricing.level ?? 0) / 100), highlight: true });
      if (pricing.delta !== undefined) {
        const d = pricing.delta;
        sections.push({ label: 'Change', value: `${d > 0 ? '+' : ''}${d.toFixed(2)}` });
      }
      if (pricing.lookback_ticks !== undefined) sections.push({ label: 'Lookback', value: `${pricing.lookback_ticks} ticks` });
      break;
    case 'swap':
      sections.push({ label: 'Notional', value: formatCents(pricing.notional_cents ?? 0), highlight: true });
      sections.push({ label: 'Net Exposure', value: formatCents(pricing.net_exposure_cents ?? 0) });
      sections.push({ label: 'Margin Required', value: formatCents(pricing.margin_required_cents ?? 0) });
      break;
    default: {
      const entries = Object.entries(pricing).filter(([k]) => k !== 'delta_pct' && k !== 'delta');
      entries.forEach(([k, v]) => {
        let val = String(v);
        if (typeof v === 'number') {
          if (k.includes('cents')) val = formatCents(v);
          else if (k.includes('pct') || k === 'iv' || k === 'yield' || k === 'coupon') val = `${(v * 100).toFixed(2)}%`;
          else val = formatNumber(v);
        }
        sections.push({ label: k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()), value: val });
      });
    }
  }

  return (
    <div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${color}30` }}>
      <div className="px-4 py-2.5" style={{ backgroundColor: `${color}12`, borderBottom: `1px solid ${color}20` }}>
        <span className="text-xs uppercase tracking-wider font-semibold" style={{ color }}>
          Pricing
        </span>
      </div>
      <div>
        {sections.map((s, i) => (
          <div
            key={s.label}
            className="flex items-center justify-between px-4 py-3"
            style={{
              borderBottom: i < sections.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
              backgroundColor: s.highlight ? `${color}08` : 'transparent',
            }}
          >
            <span className="text-xs" style={{ color: s.highlight ? color : 'rgba(255,255,255,0.55)', fontWeight: s.highlight ? 600 : 400 }}>
              {s.label}
            </span>
            <span
              className="text-sm"
              style={{
                fontFamily: 'monospace',
                color: s.highlight ? '#fff' : 'rgba(255,255,255,0.85)',
                fontWeight: s.highlight ? 700 : 500,
                textShadow: s.highlight ? '0 1px 2px rgba(0,0,0,0.3)' : 'none',
              }}
            >
              {s.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ParametersSection({ parameters, color }: { parameters: Record<string, any>; color: string }) {
  const entries = Object.entries(parameters);
  if (entries.length === 0) return null;

  return (
    <div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${color}25` }}>
      <div className="px-4 py-2.5" style={{ backgroundColor: `${color}10`, borderBottom: `1px solid ${color}18` }}>
        <span className="text-xs uppercase tracking-wider font-semibold" style={{ color }}>
          Parameters
        </span>
      </div>
      <div>
        {entries.map(([key, value], i) => {
          const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
          let displayValue = String(value);
          if (typeof value === 'number') displayValue = formatNumber(value);

          return (
            <div
              key={key}
              className="flex items-center justify-between px-4 py-2.5"
              style={{ borderBottom: i < entries.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none' }}
            >
              <span className="text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>{label}</span>
              <span className="text-xs" style={{ fontFamily: 'monospace', color: 'rgba(255,255,255,0.8)' }}>{displayValue}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RiskSection({ risk, color }: { risk: Record<string, any> | undefined; color: string }) {
  if (!risk) return null;
  const entries = Object.entries(risk);
  if (entries.length === 0) return null;

  return (
    <div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${color}25` }}>
      <div className="px-4 py-2.5" style={{ backgroundColor: `${color}10`, borderBottom: `1px solid ${color}18` }}>
        <span className="text-xs uppercase tracking-wider font-semibold" style={{ color }}>
          Risk Metrics
        </span>
      </div>
      <div>
        {entries.map(([key, value], i) => {
          const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
          let displayValue = String(value);
          if (typeof value === 'number') {
            if (key === 'delta' || key === 'theta' || key === 'gamma' || key === 'vega') {
              displayValue = value.toFixed(4);
            } else {
              displayValue = formatNumber(value);
            }
          }

          return (
            <div
              key={key}
              className="flex items-center justify-between px-4 py-2.5"
              style={{ borderBottom: i < entries.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none' }}
            >
              <span className="text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>{label}</span>
              <span className="text-xs font-bold" style={{ fontFamily: 'monospace', color: 'rgba(255,255,255,0.85)' }}>{displayValue}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ConstituentsList({ constituents, color }: { constituents: Constituent[]; color: string }) {
  if (constituents.length === 0) return null;

  return (
    <div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${color}25` }}>
      <div className="px-4 py-2.5" style={{ backgroundColor: `${color}10`, borderBottom: `1px solid ${color}18` }}>
        <span className="text-xs uppercase tracking-wider font-semibold" style={{ color }}>
          Constituents ({constituents.length})
        </span>
      </div>
      <div>
        {constituents.map((c, i) => (
          <Link
            key={c.id}
            href={`/asset/equity/${c.id}`}
            className="flex items-center justify-between px-4 py-2.5 cursor-pointer group"
            style={{
              borderBottom: i < constituents.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
              transition: 'background-color 150ms',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = `${color}08`; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            <span className="text-xs text-white font-medium">{c.productName}</span>
            <div className="flex items-center gap-2">
              {c.fmv98Cents && (
                <span className="text-xs font-bold" style={{ fontFamily: 'monospace', color: '#fff' }}>
                  {formatCents(c.fmv98Cents)}
                </span>
              )}
              <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color }} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function getPrimaryValue(instrument: AssetDetailResponse['instrument']): { label: string; value: string } {
  const p = instrument.pricing;
  if (p?.level !== undefined) {
    const isVol = instrument.assetType.toLowerCase() === 'volatility';
    return { label: isVol ? 'Volatility Level' : 'Index Level', value: isVol ? formatNumber(p.level / 100) : formatNumber(p.level) };
  }
  if (p?.premium_cents !== undefined) return { label: 'Premium', value: formatCents(p.premium_cents) };
  if (p?.price_pct !== undefined) return { label: 'Price', value: `${formatNumber(p.price_pct / 100)}%` };
  if (p?.notional_cents !== undefined) return { label: 'Notional', value: formatCents(p.notional_cents) };
  return { label: 'Value', value: '—' };
}

export default function HammerAssetDetailPage() {
  const params = useParams<{ symbol: string }>();
  const symbol = params.symbol;

  const { data, isLoading, isError } = useQuery<AssetDetailResponse>({
    queryKey: ['hammer-asset-detail', symbol],
    queryFn: async () => {
      const res = await fetch(`/api/hammer/asset-detail/${symbol}`);
      if (!res.ok) throw new Error('Failed to fetch asset detail');
      return res.json();
    },
    enabled: !!symbol,
    staleTime: 60000,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#0a0f1a' }}>
        <div className="animate-pulse flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.1)' }} />
          <span className="text-xs" style={{ color: 'rgba(255,255,255,0.3)', fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Loading instrument...</span>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ backgroundColor: '#0a0f1a' }}>
        <span className="text-sm" style={{ color: 'rgba(255,255,255,0.5)', fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
          Instrument not found
        </span>
        <Link href="/" className="text-xs px-3 py-1.5 rounded" style={{ color: '#fff', backgroundColor: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
          ← Back to Dashboard
        </Link>
      </div>
    );
  }

  const { instrument, constituents } = data;
  const meta = getSurfaceMeta(instrument.assetType);
  const Icon = meta.icon;
  const explanation = getExplanation(instrument.assetType, instrument);
  const primary = getPrimaryValue(instrument);

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#0a0f1a', fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: '4px',
        background: `linear-gradient(90deg, ${meta.color}00, ${meta.color}, ${meta.color}00)`,
      }} />

      <div className="max-w-5xl mx-auto px-6 py-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 mb-6 text-xs px-3 py-1.5 rounded transition-colors"
          style={{
            color: meta.color,
            backgroundColor: `${meta.color}10`,
            border: `1px solid ${meta.color}30`,
          }}
        >
          <ArrowLeft className="w-3 h-3" />
          Back to Dashboard
        </Link>

        <div
          className="rounded-lg p-6 mb-6 relative overflow-hidden"
          style={{
            background: meta.bgGradient,
            border: `2px solid ${meta.color}40`,
            borderLeft: `4px solid ${meta.color}`,
          }}
        >
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Icon className="w-4 h-4" style={{ color: meta.color, filter: `drop-shadow(0 0 5px ${meta.color}60)` }} />
                <span
                  className="text-[10px] px-2 py-0.5 rounded uppercase tracking-wider font-bold"
                  style={{
                    backgroundColor: `${meta.color}25`,
                    color: meta.color,
                    border: `1px solid ${meta.color}50`,
                  }}
                >
                  {meta.label}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded uppercase tracking-wider"
                  style={{ backgroundColor: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.6)', border: '1px solid rgba(255,255,255,0.12)' }}
                >
                  {instrument.valueUnit}
                </span>
              </div>

              <h1
                className="text-2xl text-white mb-1"
                style={{ fontFamily: 'monospace', fontWeight: 700, textShadow: '0 2px 4px rgba(0,0,0,0.4)' }}
              >
                {instrument.symbol}
              </h1>
              <p className="text-sm" style={{ color: 'rgba(255,255,255,0.6)' }}>
                {instrument.displayName}
              </p>
              {instrument.description && (
                <p className="text-xs mt-2" style={{ color: 'rgba(255,255,255,0.4)', maxWidth: '500px', lineHeight: '1.5' }}>
                  {instrument.description}
                </p>
              )}
            </div>

            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider mb-1 font-semibold" style={{ color: meta.color }}>
                {primary.label}
              </div>
              <div
                className="text-4xl"
                style={{
                  fontFamily: 'Hind, sans-serif',
                  color: '#fff',
                  fontWeight: 700,
                  textShadow: `0 2px 8px rgba(0,0,0,0.5), 0 0 20px ${meta.color}25`,
                  letterSpacing: '-0.5px',
                }}
              >
                {primary.value}
              </div>
            </div>
          </div>
        </div>

        <div
          className="rounded-lg p-4 mb-6"
          style={{
            backgroundColor: `${meta.color}08`,
            border: `1px solid ${meta.color}20`,
          }}
        >
          <div className="text-[10px] uppercase tracking-wider font-semibold mb-2" style={{ color: meta.color }}>
            What is this?
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'rgba(255,255,255,0.65)', lineHeight: '1.6' }}>
            {explanation}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <PricingSection pricing={instrument.pricing || {}} assetType={instrument.assetType} color={meta.color} />
          <ParametersSection parameters={instrument.parameters || {}} color={meta.color} />
        </div>

        {data.instrument.pricing && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
            <RiskSection risk={(instrument as any).risk} color={meta.color} />
          </div>
        )}

        <ConstituentsList constituents={constituents} color={meta.color} />
      </div>
    </div>
  );
}
