import React, { useState, useMemo } from 'react';
import { ChevronDown, ChevronUp, Link as LinkIcon } from 'lucide-react';
import {
  RelationshipType,
  RelationshipScore,
  calculateRelationshipWeight,
  getDisplayTier,
  getDisplayRule,
  sortRelationshipsByWeight,
  getMaxDisplayCount,
  RELATIONSHIP_WEIGHTS,
} from '../../../../shared/config/relationshipWeighting';

interface RelatedAsset {
  id: string;
  symbol: string;
  displayName: string;
  coverUrl: string | null;
  price: number | null;
  priceChange: number | null;
  volume: number | null;
  relationshipType: RelationshipType;
  significance: number;
  proximityDistance: number;
  daysSinceInteraction: number;
}

interface RelationshipPanelProps {
  title: string;
  relatedAssets: RelatedAsset[];
  playerBiasMultiplier?: number;
  maxDisplay?: number;
  defaultExpanded?: boolean;
  onAssetClick?: (symbol: string) => void;
}

const RELATIONSHIP_LABELS: Record<RelationshipType, string> = {
  same_series: 'Same Series',
  same_publisher: 'Same Publisher',
  same_era: 'Same Era',
  same_creator: 'Same Creator',
  same_character: 'Same Character',
  crossover: 'Crossover',
  first_appearance: 'First Appearance',
  key_issue: 'Key Issue',
  variant_sibling: 'Variant',
  reprint: 'Reprint',
  spin_off: 'Spin-Off',
  sequel: 'Sequel',
  prequel: 'Prequel',
  adaptation: 'Adaptation',
  collected_in: 'Collected In',
};

const TIER_COLORS = {
  enhanced: { bg: 'rgba(147, 51, 234, 0.15)', border: '#9333ea', badge: '#a855f7' },
  standard: { bg: 'rgba(59, 130, 246, 0.1)', border: '#3b82f6', badge: '#60a5fa' },
  compact: { bg: 'rgba(255, 255, 255, 0.05)', border: 'rgba(255, 255, 255, 0.1)', badge: '#6b7280' },
};

function formatPrice(price: number | null): string {
  if (price === null) return '—';
  return `$${price.toFixed(2)}`;
}

function formatDelta(delta: number | null): { text: string; color: string } {
  if (delta === null) return { text: '—', color: 'rgba(255, 255, 255, 0.4)' };
  const sign = delta >= 0 ? '+' : '';
  const color = delta > 0 ? '#22c55e' : delta < 0 ? '#ef4444' : 'rgba(255, 255, 255, 0.5)';
  return { text: `${sign}${delta.toFixed(2)}%`, color };
}

export function RelationshipPanel({
  title,
  relatedAssets,
  playerBiasMultiplier = 1.0,
  maxDisplay = 6,
  defaultExpanded = true,
  onAssetClick,
}: RelationshipPanelProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [showAll, setShowAll] = useState(false);

  const scoredRelationships = useMemo(() => {
    return relatedAssets.map(asset => {
      const { score, components } = calculateRelationshipWeight(
        asset.relationshipType,
        asset.significance,
        asset.proximityDistance,
        asset.daysSinceInteraction,
        playerBiasMultiplier
      );
      
      const displayTier = getDisplayTier(score, asset.relationshipType);
      
      return {
        relationship_type: asset.relationshipType,
        target_asset_id: asset.id,
        raw_score: components.base * components.significance,
        weighted_score: score,
        components,
        display_tier: displayTier,
        asset,
      } as RelationshipScore & { asset: RelatedAsset };
    });
  }, [relatedAssets, playerBiasMultiplier]);

  const allVisibleRelationships = useMemo(() => {
    return sortRelationshipsByWeight(scoredRelationships);
  }, [scoredRelationships]);

  const visibleRelationships = useMemo(() => {
    const maxCount = showAll ? allVisibleRelationships.length : Math.min(maxDisplay, allVisibleRelationships.length);
    return allVisibleRelationships.slice(0, maxCount);
  }, [allVisibleRelationships, showAll, maxDisplay]);

  const hasMore = allVisibleRelationships.length > maxDisplay;
  const hiddenCount = showAll ? 0 : Math.max(0, allVisibleRelationships.length - maxDisplay);
  const collapsedCount = scoredRelationships.filter(r => r.display_tier === 'hidden').length;

  if (scoredRelationships.filter(r => r.display_tier !== 'hidden').length === 0) {
    return null;
  }

  return (
    <div style={{
      background: 'rgba(20, 20, 20, 0.8)',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      borderRadius: '8px',
      overflow: 'hidden',
    }}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <LinkIcon style={{ width: '14px', height: '14px', color: 'rgba(255, 255, 255, 0.5)' }} />
          <span style={{
            fontSize: '11px',
            fontWeight: 600,
            letterSpacing: '0.1em',
            color: 'rgba(255, 255, 255, 0.7)',
            textTransform: 'uppercase',
          }}>
            {title}
          </span>
          <span style={{
            fontSize: '10px',
            color: 'rgba(255, 255, 255, 0.4)',
            marginLeft: '4px',
          }}>
            ({scoredRelationships.filter(r => r.display_tier !== 'hidden').length})
          </span>
        </div>
        {isExpanded ? (
          <ChevronUp style={{ width: '16px', height: '16px', color: 'rgba(255, 255, 255, 0.4)' }} />
        ) : (
          <ChevronDown style={{ width: '16px', height: '16px', color: 'rgba(255, 255, 255, 0.4)' }} />
        )}
      </button>

      {isExpanded && (
        <div style={{ padding: '0 12px 12px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {visibleRelationships.map((rel) => {
              const tier = rel.display_tier as 'enhanced' | 'standard' | 'compact';
              const colors = TIER_COLORS[tier] || TIER_COLORS.compact;
              const rules = getDisplayRule(tier);
              const asset = (rel as RelationshipScore & { asset: RelatedAsset }).asset;
              const delta = formatDelta(asset.priceChange);

              return (
                <div
                  key={rel.target_asset_id}
                  onClick={() => onAssetClick?.(asset.symbol)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: rules.compact_mode ? '6px 8px' : '8px 10px',
                    background: colors.bg,
                    border: `1px solid ${colors.border}`,
                    borderRadius: '6px',
                    cursor: onAssetClick ? 'pointer' : 'default',
                    transition: 'background 0.15s ease',
                  }}
                >
                  {rules.show_cover && asset.coverUrl && (
                    <img
                      src={asset.coverUrl}
                      alt={asset.displayName}
                      style={{
                        width: '32px',
                        height: '48px',
                        objectFit: 'cover',
                        borderRadius: '3px',
                        flexShrink: 0,
                      }}
                    />
                  )}
                  
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      fontSize: rules.compact_mode ? '11px' : '12px',
                      fontWeight: 500,
                      color: '#fff',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}>
                      {asset.displayName}
                    </div>
                    
                    {rules.show_relationship_badge && (
                      <span style={{
                        fontSize: '9px',
                        color: colors.badge,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                      }}>
                        {RELATIONSHIP_LABELS[asset.relationshipType]}
                      </span>
                    )}
                  </div>

                  {rules.show_volume && asset.volume !== null && (
                    <div style={{
                      fontSize: '10px',
                      color: 'rgba(255, 255, 255, 0.5)',
                      fontFamily: 'monospace',
                      flexShrink: 0,
                    }}>
                      {asset.volume >= 1000 ? `${(asset.volume / 1000).toFixed(1)}K` : asset.volume}
                    </div>
                  )}

                  {rules.show_price && (
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{
                        fontSize: '12px',
                        fontWeight: 500,
                        color: '#fff',
                        fontFamily: 'monospace',
                      }}>
                        {formatPrice(asset.price)}
                      </div>
                      {rules.show_delta && (
                        <div style={{
                          fontSize: '10px',
                          color: delta.color,
                          fontFamily: 'monospace',
                        }}>
                          {delta.text}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {hasMore && (
            <button
              onClick={() => setShowAll(!showAll)}
              style={{
                width: '100%',
                padding: '8px',
                marginTop: '8px',
                background: 'transparent',
                border: '1px dashed rgba(255, 255, 255, 0.2)',
                borderRadius: '4px',
                color: 'rgba(255, 255, 255, 0.5)',
                fontSize: '11px',
                cursor: 'pointer',
                transition: 'color 0.15s ease',
              }}
            >
              {showAll ? 'Show Less' : `Show ${hiddenCount} More`}
            </button>
          )}

          {collapsedCount > 0 && !showAll && (
            <div style={{
              fontSize: '10px',
              color: 'rgba(255, 255, 255, 0.3)',
              textAlign: 'center',
              marginTop: '8px',
              fontStyle: 'italic',
            }}>
              {collapsedCount} low-relevance relationships hidden
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default RelationshipPanel;
