import React from 'react';
import type { LiquidityState, StateReason, DepthLevel } from '../../../../shared/orderbook/liquidityState';
import { DEPTH_VISIBILITY } from '../../../../shared/orderbook/liquidityState';

interface EquitySnapshotPanelProps {
  tsp: number | null;
  wav: number | null;
  bidPrice: number | null;
  askPrice: number | null;
  bidSize: number | null;
  askSize: number | null;
  liquidityState: LiquidityState;
  stateReason: StateReason;
  lastUpdated: Date | null;
  depthLevels?: { level: DepthLevel; bidPrice: number; askPrice: number; size: number }[];
}

const LIQUIDITY_BADGE_STYLES: Record<LiquidityState, { 
  bg: string; 
  border: string; 
  text: string; 
  label: string;
  panelBorder: string;
  panelGlow: string;
  animation: string;
}> = {
  OPEN: { 
    bg: 'rgba(34, 197, 94, 0.15)', 
    border: '#22c55e', 
    text: '#4ade80', 
    label: 'OPEN',
    panelBorder: 'rgba(255, 255, 255, 0.1)',
    panelGlow: 'none',
    animation: 'pulse',
  },
  THIN: { 
    bg: 'rgba(234, 179, 8, 0.15)', 
    border: '#eab308', 
    text: '#facc15', 
    label: 'THIN',
    panelBorder: 'rgba(234, 179, 8, 0.2)',
    panelGlow: '0 0 10px rgba(234, 179, 8, 0.1)',
    animation: 'slowPulse',
  },
  STRESSED: { 
    bg: 'rgba(249, 115, 22, 0.15)', 
    border: '#f97316', 
    text: '#fb923c', 
    label: 'STRESSED',
    panelBorder: 'rgba(249, 115, 22, 0.3)',
    panelGlow: '0 0 15px rgba(249, 115, 22, 0.15)',
    animation: 'stressPulse',
  },
  LOCKED: { 
    bg: 'rgba(239, 68, 68, 0.15)', 
    border: '#ef4444', 
    text: '#f87171', 
    label: 'LOCKED',
    panelBorder: 'rgba(239, 68, 68, 0.4)',
    panelGlow: '0 0 20px rgba(239, 68, 68, 0.2)',
    animation: 'lockedFlash',
  },
};

const DEPTH_LEVEL_OPACITY: Record<DepthLevel, number> = {
  BEST: 1.0,
  DEPTH: 0.6,
  FAR: 0.35,
};

const REASON_LABELS: Record<StateReason, string> = {
  NORMAL: '',
  PROBE: 'Probe detected',
  VOLATILITY: 'High volatility',
  NEWS: 'News event',
  REGULATORY: 'Regulatory action',
};

function formatPrice(price: number | null): string {
  if (price === null) return '—';
  return `$${price.toFixed(2)}`;
}

function formatSize(size: number | null): string {
  if (size === null) return '—';
  if (size >= 1000) return `${(size / 1000).toFixed(1)}K`;
  return size.toString();
}

function formatTime(date: Date | null): string {
  if (!date) return '—';
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function EquitySnapshotPanel({
  tsp,
  wav,
  bidPrice,
  askPrice,
  bidSize,
  askSize,
  liquidityState,
  stateReason,
  lastUpdated,
  depthLevels,
}: EquitySnapshotPanelProps) {
  const badgeStyle = LIQUIDITY_BADGE_STYLES[liquidityState];
  const reasonLabel = REASON_LABELS[stateReason];
  const visibleDepth = DEPTH_VISIBILITY[liquidityState];
  
  const spread = bidPrice !== null && askPrice !== null 
    ? askPrice - bidPrice 
    : null;
  
  const spreadPercent = spread !== null && bidPrice !== null && bidPrice > 0
    ? (spread / bidPrice) * 100
    : null;

  const isLocked = liquidityState === 'LOCKED';
  const isThin = liquidityState === 'THIN';
  const isStressed = liquidityState === 'STRESSED';

  const dataOpacity = isLocked ? 0.3 : isStressed ? 0.7 : isThin ? 0.85 : 1.0;

  return (
    <div style={{
      background: 'rgba(20, 20, 20, 0.8)',
      border: `1px solid ${badgeStyle.panelBorder}`,
      borderRadius: '8px',
      padding: '16px',
      boxShadow: badgeStyle.panelGlow,
      transition: 'border-color 0.3s ease, box-shadow 0.3s ease',
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '16px',
      }}>
        <span style={{
          fontSize: '11px',
          fontWeight: 600,
          letterSpacing: '0.1em',
          color: 'rgba(255, 255, 255, 0.5)',
          textTransform: 'uppercase',
        }}>
          Equity Snapshot
        </span>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{
            fontSize: '10px',
            color: 'rgba(255, 255, 255, 0.4)',
          }}>
            {formatTime(lastUpdated)}
          </span>
          
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 8px',
            borderRadius: '4px',
            background: badgeStyle.bg,
            border: `1px solid ${badgeStyle.border}`,
          }}>
            <div style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: badgeStyle.text,
              animation: `${badgeStyle.animation} 2s infinite`,
            }} />
            <span style={{
              fontSize: '10px',
              fontWeight: 600,
              letterSpacing: '0.05em',
              color: badgeStyle.text,
            }}>
              {badgeStyle.label}
            </span>
          </div>
        </div>
      </div>

      {reasonLabel && (
        <div style={{
          fontSize: '10px',
          color: badgeStyle.text,
          marginBottom: '12px',
          fontStyle: 'italic',
        }}>
          {reasonLabel}
        </div>
      )}

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '12px',
        marginBottom: '16px',
      }}>
        <div>
          <div style={{
            fontSize: '10px',
            color: 'rgba(255, 255, 255, 0.5)',
            marginBottom: '2px',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}>
            TSP
          </div>
          <div style={{
            fontSize: '18px',
            fontWeight: 600,
            color: '#fff',
            fontFamily: 'monospace',
          }}>
            {formatPrice(tsp)}
          </div>
        </div>
        
        <div>
          <div style={{
            fontSize: '10px',
            color: 'rgba(255, 255, 255, 0.5)',
            marginBottom: '2px',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}>
            WAV
          </div>
          <div style={{
            fontSize: '18px',
            fontWeight: 600,
            color: 'rgba(255, 255, 255, 0.7)',
            fontFamily: 'monospace',
          }}>
            {formatPrice(wav)}
          </div>
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr auto 1fr',
        gap: '8px',
        alignItems: 'center',
        padding: '12px',
        background: isLocked ? 'rgba(239, 68, 68, 0.1)' : isStressed ? 'rgba(249, 115, 22, 0.05)' : isThin ? 'rgba(234, 179, 8, 0.03)' : 'rgba(0, 0, 0, 0.3)',
        borderRadius: '6px',
        border: isLocked ? '1px solid rgba(239, 68, 68, 0.3)' : isStressed ? '1px solid rgba(249, 115, 22, 0.15)' : isThin ? '1px solid rgba(234, 179, 8, 0.1)' : '1px solid rgba(255, 255, 255, 0.05)',
        opacity: dataOpacity,
        transition: 'opacity 0.3s ease, background 0.3s ease, border-color 0.3s ease',
      }}>
        <div style={{ textAlign: 'left' }}>
          <div style={{
            fontSize: '9px',
            color: 'rgba(255, 255, 255, 0.4)',
            marginBottom: '2px',
            textTransform: 'uppercase',
          }}>
            Bid
          </div>
          <div style={{
            fontSize: '16px',
            fontWeight: 600,
            color: isLocked ? 'rgba(255, 255, 255, 0.3)' : '#22c55e',
            fontFamily: 'monospace',
          }}>
            {isLocked ? '—' : formatPrice(bidPrice)}
          </div>
          <div style={{
            fontSize: '10px',
            color: 'rgba(255, 255, 255, 0.4)',
            fontFamily: 'monospace',
          }}>
            {isLocked ? '' : `× ${formatSize(bidSize)}`}
          </div>
        </div>

        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '0 8px',
        }}>
          {!isLocked && spread !== null && (
            <>
              <div style={{
                fontSize: '10px',
                color: 'rgba(255, 255, 255, 0.5)',
                marginBottom: '2px',
              }}>
                Spread
              </div>
              <div style={{
                fontSize: '12px',
                fontWeight: 500,
                color: spreadPercent !== null && spreadPercent > 2 
                  ? '#f97316' 
                  : 'rgba(255, 255, 255, 0.7)',
                fontFamily: 'monospace',
              }}>
                {spreadPercent !== null ? `${spreadPercent.toFixed(2)}%` : '—'}
              </div>
            </>
          )}
          {isLocked && (
            <div style={{
              fontSize: '10px',
              color: '#ef4444',
              fontWeight: 500,
            }}>
              NO QUOTES
            </div>
          )}
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{
            fontSize: '9px',
            color: 'rgba(255, 255, 255, 0.4)',
            marginBottom: '2px',
            textTransform: 'uppercase',
          }}>
            Ask
          </div>
          <div style={{
            fontSize: '16px',
            fontWeight: 600,
            color: isLocked ? 'rgba(255, 255, 255, 0.3)' : '#ef4444',
            fontFamily: 'monospace',
          }}>
            {isLocked ? '—' : formatPrice(askPrice)}
          </div>
          <div style={{
            fontSize: '10px',
            color: 'rgba(255, 255, 255, 0.4)',
            fontFamily: 'monospace',
          }}>
            {isLocked ? '' : `× ${formatSize(askSize)}`}
          </div>
        </div>
      </div>

      {visibleDepth.length > 0 && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          marginTop: '12px',
          paddingTop: '12px',
          borderTop: '1px solid rgba(255, 255, 255, 0.05)',
        }}>
          <span style={{
            fontSize: '9px',
            color: 'rgba(255, 255, 255, 0.4)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}>
            Visible Depth:
          </span>
          <div style={{ display: 'flex', gap: '4px' }}>
            {(['BEST', 'DEPTH', 'FAR'] as DepthLevel[]).map((level) => {
              const isVisible = visibleDepth.includes(level);
              return (
                <span
                  key={level}
                  style={{
                    fontSize: '9px',
                    fontWeight: 500,
                    padding: '2px 6px',
                    borderRadius: '3px',
                    background: isVisible 
                      ? `rgba(${level === 'BEST' ? '34, 197, 94' : level === 'DEPTH' ? '234, 179, 8' : '249, 115, 22'}, 0.15)`
                      : 'rgba(255, 255, 255, 0.05)',
                    color: isVisible
                      ? level === 'BEST' ? '#4ade80' : level === 'DEPTH' ? '#facc15' : '#fb923c'
                      : 'rgba(255, 255, 255, 0.2)',
                    opacity: isVisible ? DEPTH_LEVEL_OPACITY[level] : 0.3,
                    textDecoration: isVisible ? 'none' : 'line-through',
                    transition: 'all 0.3s ease',
                  }}
                >
                  {level}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {isLocked && (
        <div style={{
          marginTop: '12px',
          padding: '8px 12px',
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
          borderRadius: '4px',
          fontSize: '10px',
          color: '#f87171',
          textAlign: 'center',
          animation: 'lockedFlash 1s infinite',
        }}>
          MARKET LOCKED — No depth available
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        @keyframes slowPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
        @keyframes stressPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(1.1); }
        }
        @keyframes lockedFlash {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  );
}

export default EquitySnapshotPanel;
