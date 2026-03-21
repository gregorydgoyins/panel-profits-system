import { TrendingUp, TrendingDown, Crown, Gem, Shield, Zap, Flame, Clock, Star, Award } from 'lucide-react';
import { CanonStatusBadge, CanonStatus, determineCanonStatus } from '@/components/ui/CanonStatusBadge';

interface CanonStatusData {
  tier?: string;
  componentCount?: number;
  confidenceScore?: number;
  isValid?: boolean;
}

interface TickerHeroProps {
  symbol: string;
  displayName: string;
  assetType: string;
  currentPrice: number | null;
  deltaPercent: number | null;
  scarcityTier: string | null;
  publisher: string | null;
  era: string | null;
  keyReason: string | null;
  volume: number | null;
  coverUrl?: string | null;
  gradeLabel?: string | null;
  gradingCompany?: string | null;
  canonStatus?: CanonStatusData;
}

const SCARCITY_CONFIG: Record<string, { icon: typeof Crown; color: string; glow: string; label: string }> = {
  mythic: { icon: Crown, color: '#fbbf24', glow: '0 0 60px rgba(251, 191, 36, 0.6), 0 0 120px rgba(251, 191, 36, 0.3)', label: 'MYTHIC' },
  legendary: { icon: Gem, color: '#c026d3', glow: '0 0 50px rgba(192, 38, 211, 0.5), 0 0 100px rgba(192, 38, 211, 0.25)', label: 'LEGENDARY' },
  epic: { icon: Shield, color: '#0ea5e9', glow: '0 0 40px rgba(14, 165, 233, 0.45), 0 0 80px rgba(14, 165, 233, 0.2)', label: 'EPIC' },
  rare: { icon: Zap, color: '#22c55e', glow: '0 0 35px rgba(34, 197, 94, 0.4), 0 0 70px rgba(34, 197, 94, 0.15)', label: 'RARE' },
  uncommon: { icon: Flame, color: '#f97316', glow: '0 0 25px rgba(249, 115, 22, 0.35), 0 0 50px rgba(249, 115, 22, 0.1)', label: 'UNCOMMON' },
  common: { icon: Clock, color: '#71717a', glow: '0 0 15px rgba(113, 113, 122, 0.2)', label: 'COMMON' }
};

function getAssetTypeLabel(assetType?: string): string {
  const normalized = assetType?.toLowerCase();
  switch (normalized) {
    case 'comic': return 'Comic Book';
    case 'gadget': return 'Equipment/Gadget';
    case 'location': return 'Location';
    case 'bond': return 'Publisher Bond';
    case 'option': return 'Options Contract';
    case 'etf': return 'Comic ETF';
    case 'character': return 'Character';
    case 'franchise': return 'Franchise';
    case 'creator': return 'Creator';
    case 'index': return 'Index';
    case 'fund': return 'Fund';
    case 'future': return 'Future';
    case 'reit': return 'REIT';
    case 'art': return 'Original Art';
    case 'team': return 'Team';
    case 'event': return 'Event';
    case 'unknown': 
    case undefined:
    case null:
      return 'Comic Book';
    default: return assetType ? assetType.charAt(0).toUpperCase() + assetType.slice(1) : 'Comic Book';
  }
}

export function TickerHero({
  symbol,
  displayName,
  assetType,
  currentPrice,
  deltaPercent,
  scarcityTier,
  publisher,
  era,
  keyReason,
  volume,
  coverUrl,
  gradeLabel,
  gradingCompany,
  canonStatus
}: TickerHeroProps) {
  const tier = scarcityTier?.toLowerCase() || 'common';
  const scarcityConfig = SCARCITY_CONFIG[tier] || SCARCITY_CONFIG.common;
  const ScarcityIcon = scarcityConfig.icon;
  const assetTypeLabel = getAssetTypeLabel(assetType);
  
  const hasDelta = deltaPercent !== null && deltaPercent !== undefined && Number.isFinite(deltaPercent);
  const isGain = hasDelta && deltaPercent > 0.1;
  const isLoss = hasDelta && deltaPercent < -0.1;
  
  const isMajorVariant = tier === 'mythic' || tier === 'legendary' || tier === 'epic';
  const isKeyIssue = keyReason !== null && keyReason !== undefined;
  
  const showCover = true;

  return (
    <div 
      style={{ 
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: showCover ? '220px 1fr' : '1fr',
        gap: '32px',
        padding: '24px',
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        border: `1px solid ${scarcityConfig.color}30`,
        borderRadius: '12px',
        overflow: 'hidden',
      }}
    >
      <div 
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '4px',
          background: `linear-gradient(90deg, transparent, ${scarcityConfig.color}, transparent)`,
          opacity: isMajorVariant ? 0.8 : 0.4,
        }}
      />

      {showCover && (
        <div 
          style={{ 
            position: 'relative',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: '-20px',
              background: `radial-gradient(ellipse at center, ${scarcityConfig.color}15 0%, transparent 70%)`,
              filter: 'blur(20px)',
              opacity: isMajorVariant ? 1 : 0.5,
            }}
          />
          
          <div
            style={{
              position: 'relative',
              padding: '8px',
              borderRadius: '8px',
              background: `linear-gradient(145deg, ${scarcityConfig.color}20, transparent 60%)`,
              boxShadow: isMajorVariant ? scarcityConfig.glow : 'none',
            }}
          >
            {coverUrl ? (
              <img 
                src={coverUrl} 
                alt={displayName}
                style={{
                  width: '180px',
                  height: 'auto',
                  maxHeight: '280px',
                  objectFit: 'cover',
                  borderRadius: '6px',
                  border: `2px solid ${scarcityConfig.color}40`,
                }}
              />
            ) : (
              <div
                style={{
                  width: '180px',
                  height: '260px',
                  borderRadius: '6px',
                  border: `2px solid ${scarcityConfig.color}40`,
                  background: `linear-gradient(135deg, 
                    rgba(20, 20, 20, 1) 0%, 
                    rgba(30, 30, 30, 1) 50%,
                    rgba(15, 15, 15, 1) 100%)`,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: '120px',
                    height: '120px',
                    borderRadius: '50%',
                    background: `radial-gradient(circle, ${scarcityConfig.color}20 0%, transparent 70%)`,
                  }}
                />
                <svg 
                  viewBox="0 0 24 24" 
                  width="60" 
                  height="60"
                  style={{ 
                    color: scarcityConfig.color,
                    opacity: 0.6,
                    marginBottom: '12px',
                  }}
                >
                  <path 
                    fill="currentColor" 
                    d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"
                  />
                </svg>
                <span 
                  style={{ 
                    color: scarcityConfig.color, 
                    fontSize: '11px', 
                    textTransform: 'uppercase',
                    letterSpacing: '2px',
                    opacity: 0.7,
                    fontWeight: 600,
                  }}
                >
                  No Cover
                </span>
                <span 
                  style={{ 
                    color: '#666', 
                    fontSize: '9px', 
                    marginTop: '4px',
                    textTransform: 'uppercase',
                    letterSpacing: '1px',
                  }}
                >
                  Panel Profits
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: showCover ? '260px' : 'auto' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ScarcityIcon style={{ width: '16px', height: '16px', color: scarcityConfig.color }} />
              <span style={{ 
                fontSize: '11px', 
                textTransform: 'uppercase', 
                letterSpacing: '0.08em',
                color: 'rgba(255, 255, 255, 0.6)',
                fontFamily: 'Space Grotesk, sans-serif',
              }}>
                {assetTypeLabel}
              </span>
              {isKeyIssue && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '2px 8px',
                  backgroundColor: 'rgba(234, 179, 8, 0.15)',
                  border: '1px solid rgba(234, 179, 8, 0.3)',
                  borderRadius: '4px',
                }}>
                  <Star style={{ width: '10px', height: '10px', color: '#eab308', fill: '#eab308' }} />
                  <span style={{ fontSize: '9px', color: '#eab308', fontWeight: 600, letterSpacing: '0.05em' }}>KEY</span>
                </div>
              )}
              {canonStatus && (
                <CanonStatusBadge
                  status={determineCanonStatus(
                    canonStatus.isValid !== false,
                    canonStatus.tier,
                    canonStatus.componentCount,
                    canonStatus.confidenceScore
                  )}
                  tier={canonStatus.tier}
                  componentCount={canonStatus.componentCount}
                  confidenceScore={canonStatus.confidenceScore}
                  size="sm"
                  showLabel={true}
                />
              )}
            </div>
            
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px',
              color: !hasDelta ? '#71717a' : isGain ? '#22c55e' : isLoss ? '#ef4444' : '#eab308',
            }}>
              {hasDelta ? (
                <>
                  {isGain ? <TrendingUp style={{ width: '18px', height: '18px' }} /> : 
                   isLoss ? <TrendingDown style={{ width: '18px', height: '18px' }} /> : 
                   <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#eab308' }} />}
                  <span style={{ fontSize: '14px', fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>
                    {deltaPercent! >= 0 ? '+' : ''}{deltaPercent!.toFixed(2)}%
                  </span>
                </>
              ) : (
                <span style={{ fontSize: '14px', fontWeight: 500 }}>—</span>
              )}
            </div>
          </div>

          <h1 style={{ 
            fontSize: '28px', 
            fontWeight: 700, 
            color: '#fff',
            lineHeight: 1.2,
            margin: '12px 0 8px',
            fontFamily: 'Hind, sans-serif',
          }}>
            {displayName || symbol}
          </h1>

          {keyReason && (
            <p style={{ 
              fontSize: '13px', 
              color: '#eab308',
              margin: '0 0 8px',
              fontFamily: 'Hind, sans-serif',
              fontWeight: 400,
            }}>
              {keyReason}
            </p>
          )}

          <div style={{ 
            fontSize: '13px', 
            color: 'rgba(255, 255, 255, 0.5)',
            fontFamily: 'Space Grotesk, sans-serif',
          }}>
            {symbol} {era && `• ${era.charAt(0).toUpperCase() + era.slice(1)} Era`}
          </div>
        </div>

        <div style={{ marginTop: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
            <span style={{ 
              fontSize: '36px', 
              fontWeight: 700, 
              color: '#fff',
              fontFamily: 'Space Grotesk, sans-serif',
            }}>
              {currentPrice !== null && currentPrice !== undefined
                ? `$${currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                : '—'}
            </span>
            {currentPrice !== null && (
              <span style={{ fontSize: '13px', color: 'rgba(255, 255, 255, 0.4)' }}>per share</span>
            )}
          </div>
          
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '16px', 
            marginTop: '12px',
            paddingTop: '12px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.4)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Vol</span>
              <span style={{ fontSize: '13px', color: 'rgba(255, 255, 255, 0.7)', fontWeight: 500, fontFamily: 'Space Grotesk, sans-serif' }}>
                {volume !== null ? volume.toLocaleString() : '—'}
              </span>
            </div>
            
            {publisher && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11px', color: 'rgba(255, 255, 255, 0.4)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Pub</span>
                <span style={{ fontSize: '13px', color: '#22d3ee', fontWeight: 500, fontFamily: 'Space Grotesk, sans-serif' }}>
                  {publisher}
                </span>
              </div>
            )}
            
            {gradingCompany && gradeLabel && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Award style={{ width: '12px', height: '12px', color: '#f5c518' }} />
                <span style={{ fontSize: '13px', color: '#f5c518', fontWeight: 600, fontFamily: 'Space Grotesk, sans-serif' }}>
                  {gradingCompany} {gradeLabel}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
