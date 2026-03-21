import { TrendingUp, TrendingDown, Activity, Shield, Info } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { formatVolume, getVolumeStyle } from '@/lib/canonicalPricing';
import { PriceConfidenceBadge, LiquidityMeter, VolatilityCauseTag, PriceExplanationPanel } from '@/components/pricing/PriceConfidenceBadge';
import { usePriceExplanation } from '@/hooks/usePriceExplanation';

interface HeroIdentityStripProps {
  symbol: string;
  displayName: string;
  assetClass: string;
  coverUrl?: string | null;
  currentPrice: number | null;
  deltaValue: number | null;
  deltaPercent: number | null;
  volume: number;
  dominantHouse?: {
    name: string;
    code: string;
    tier: 'I' | 'II' | 'III';
    pressure: 'BUY' | 'SELL' | 'NEUTRAL';
  } | null;
}

const TIER_COLORS = {
  'I': { bg: 'bg-amber-500/20', border: 'border-amber-500/50', text: 'text-amber-400' },
  'II': { bg: 'bg-blue-500/20', border: 'border-blue-500/50', text: 'text-blue-400' },
  'III': { bg: 'bg-red-500/20', border: 'border-red-500/50', text: 'text-red-400' }
};

export function HeroIdentityStrip({
  symbol,
  displayName,
  assetClass,
  coverUrl,
  currentPrice,
  deltaValue,
  deltaPercent,
  volume,
  dominantHouse
}: HeroIdentityStripProps) {
  const [showExplanation, setShowExplanation] = useState(false);
  const { data: explanation } = usePriceExplanation(symbol);
  
  const isPositive = (deltaValue ?? 0) >= 0;
  const tierColors = dominantHouse ? TIER_COLORS[dominantHouse.tier] : null;
  
  const formatPrice = (price: number | null): string => {
    if (price === null) return '—';
    return `$${price.toFixed(2)}`;
  };
  
  const formatDelta = (delta: number | null): string => {
    if (delta === null) return '—';
    const sign = delta >= 0 ? '+' : '';
    return `${sign}${delta.toFixed(2)}`;
  };
  
  const formatDeltaPercent = (pct: number | null): string => {
    if (pct === null) return '—';
    const sign = pct >= 0 ? '+' : '';
    return `(${sign}${pct.toFixed(2)}%)`;
  };

  return (
    <div 
      style={{ 
        backgroundColor: '#0A0C10', 
        border: '1px solid #1f2937',
        borderRadius: '8px',
        padding: '24px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '24px' }}>
        {coverUrl ? (
          <div style={{ width: '96px', height: '128px', borderRadius: '4px', overflow: 'hidden', backgroundColor: '#111827', flexShrink: 0 }}>
            <img src={coverUrl} alt={displayName} style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '2px' }} />
          </div>
        ) : (
          <div style={{ 
            width: '96px', 
            height: '128px', 
            borderRadius: '4px', 
            background: 'linear-gradient(135deg, #1f2937, #111827)', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            flexShrink: 0 
          }}>
            <span style={{ fontSize: '24px', color: '#4b5563' }}>{symbol.slice(0, 2)}</span>
          </div>
        )}

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ marginBottom: '8px' }}>
            <h1 style={{ fontSize: '30px', color: 'white', margin: 0 }}>
              {displayName}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px' }}>
              <span style={{ fontSize: '18px', color: '#9ca3af', fontFamily: 'monospace' }}>{symbol}</span>
              <Badge variant="outline" className="text-xs">{assetClass}</Badge>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '32px', marginTop: '16px' }}>
            <div style={{ position: 'relative' }}>
              <p style={{ fontSize: '12px', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>Price</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <p style={{ fontSize: '36px', color: 'white', fontFamily: 'Space Grotesk, monospace', margin: 0 }}>
                  {formatPrice(currentPrice)}
                </p>
                {explanation && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <PriceConfidenceBadge 
                      state={explanation.confidence.state} 
                      stateLabel={explanation.confidence.stateLabel}
                    />
                    <button
                      onClick={() => setShowExplanation(!showExplanation)}
                      style={{
                        padding: '4px',
                        borderRadius: '4px',
                        backgroundColor: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#9ca3af',
                      }}
                      title="Why this price?"
                    >
                      <Info className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
              {explanation && (
                <div style={{ marginTop: '8px' }}>
                  <LiquidityMeter 
                    liquidity={explanation.confidence.liquidity} 
                    liquidityLabel={explanation.confidence.liquidityLabel}
                  />
                </div>
              )}
              {explanation && explanation.causes.length > 0 && (
                <div style={{ marginTop: '8px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {explanation.causes.slice(0, 2).map((cause, i) => (
                    <span key={i}>
                      <VolatilityCauseTag cause={cause} />
                    </span>
                  ))}
                </div>
              )}
              {showExplanation && explanation && (
                <PriceExplanationPanel 
                  explanation={explanation} 
                  onClose={() => setShowExplanation(false)} 
                />
              )}
            </div>

            <div style={{ color: currentPrice === null ? '#6b7280' : isPositive ? '#4ade80' : '#f87171' }}>
              <p style={{ fontSize: '12px', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>Change</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {deltaValue !== null && (isPositive ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />)}
                <span style={{ fontSize: '24px', fontFamily: 'Space Grotesk, monospace' }}>
                  {formatDelta(deltaValue)} {formatDeltaPercent(deltaPercent)}
                </span>
              </div>
            </div>

            <div>
              <p style={{ fontSize: '12px', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>Volume</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Activity className="w-4 h-4 text-gray-400" />
                <span style={{ fontSize: '20px', ...getVolumeStyle(formatVolume(volume).isZero) }}>
                  {formatVolume(volume).text}
                </span>
              </div>
            </div>
          </div>
        </div>

        {dominantHouse && tierColors && (
          <div 
            className={`${tierColors.bg} ${tierColors.border}`}
            style={{ 
              flexShrink: 0, 
              border: '1px solid',
              borderRadius: '8px', 
              padding: '16px', 
              minWidth: '140px' 
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Shield className={`w-4 h-4 ${tierColors.text}`} />
              <span style={{ fontSize: '12px', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Dominant</span>
            </div>
            <p className={tierColors.text} style={{ fontSize: '18px', margin: 0 }}>{dominantHouse.code}</p>
            <p style={{ fontSize: '12px', color: '#9ca3af', margin: '4px 0 0 0' }}>{dominantHouse.name}</p>
            <div style={{ 
              marginTop: '8px', 
              fontSize: '14px', 
              color: dominantHouse.pressure === 'BUY' ? '#4ade80' : dominantHouse.pressure === 'SELL' ? '#f87171' : '#9ca3af'
            }}>
              {dominantHouse.pressure}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
