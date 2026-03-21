import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { useState, useEffect, useRef, useMemo } from 'react';
import { TrendingUp, TrendingDown, Minus, Crown, Gem, Shield, Zap, Flame, Clock, Info } from 'lucide-react';
import styles from './AssetTicker.module.css';
import { formatByTicker } from '@/lib/utils';

// Asset type labels - NO 'default' fallback per Zero-Placeholder Invariant
const ASSET_TYPE_LABELS: Record<string, string> = {
  comic: 'Key Comic',
  franchise: 'Franchise Superhero',
  character: 'Character',
  location: 'Location',
  gadget: 'Gadget',
  weapon: 'Weapon',
  team: 'Team',
  sidekick: 'Sidekick',
  etf: 'ETF',
  bond: 'Bond',
  option: 'Option',
  creator_stock: 'Creator Stock'
};

// Returns null if assetType is missing - NO FALLBACK per Zero-Placeholder Invariant
function getAssetTypeLabel(assetType: string | undefined): string | null {
  if (!assetType) return null; // NO FALLBACK
  const normalized = assetType.toLowerCase().replace(/[-_\s]/g, '');
  
  if (normalized.includes('comic') || normalized.includes('issue')) return ASSET_TYPE_LABELS.comic;
  if (normalized.includes('franchise') || normalized.includes('superhero')) return ASSET_TYPE_LABELS.franchise;
  if (normalized.includes('character')) return ASSET_TYPE_LABELS.character;
  if (normalized.includes('location') || normalized.includes('city')) return ASSET_TYPE_LABELS.location;
  if (normalized.includes('gadget')) return ASSET_TYPE_LABELS.gadget;
  if (normalized.includes('weapon')) return ASSET_TYPE_LABELS.weapon;
  if (normalized.includes('team')) return ASSET_TYPE_LABELS.team;
  if (normalized.includes('sidekick')) return ASSET_TYPE_LABELS.sidekick;
  if (normalized.includes('etf')) return ASSET_TYPE_LABELS.etf;
  if (normalized.includes('bond')) return ASSET_TYPE_LABELS.bond;
  if (normalized.includes('option')) return ASSET_TYPE_LABELS.option;
  if (normalized.includes('creator')) return ASSET_TYPE_LABELS.creator_stock;
  
  return ASSET_TYPE_LABELS[assetType] || null; // NO FALLBACK
}

const SCARCITY_LEGEND = [
  { tier: 'mythic', label: 'Mythic', icon: Crown, colorClass: styles.legendMythic },
  { tier: 'legendary', label: 'Legend', icon: Gem, colorClass: styles.legendLegendary },
  { tier: 'epic', label: 'Epic', icon: Shield, colorClass: styles.legendEpic },
  { tier: 'rare', label: 'Rare', icon: Zap, colorClass: styles.legendRare },
  { tier: 'uncommon', label: 'Uncomm', icon: Flame, colorClass: styles.legendUncommon },
  { tier: 'common', label: 'Common', icon: Clock, colorClass: styles.legendCommon },
];

interface TickerAsset {
  id: string;
  symbol: string;
  displayName: string;
  currentPrice: number;
  priceDelta: number;
  priceDeltaPercent: number;
  scarcityTier: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
  isKey: boolean;
  keyReason: string | null;
  volume24h: number;
  volatility30d: number;
  coverImageUrl: string | null;
  ageEra: string;
  publisher: string;
  assetType?: string;
}

const SCARCITY_ICONS = {
  mythic: Crown,
  legendary: Gem,
  epic: Shield,
  rare: Zap,
  uncommon: Flame,
  common: Clock
};

const PIXELS_PER_SECOND = 40;

export function AssetTicker() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [highlightedTier, setHighlightedTier] = useState<string | null>(null);
  const positionRef = useRef(0);
  const animationFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  
  const initialOffset = useMemo(() => Math.random() * 300, []);
  
  const { data: queryAssets, isLoading } = useQuery<TickerAsset[]>({
    queryKey: ['/api/assets/streaming'],
    queryFn: async () => {
      const response = await fetch('/api/assets/streaming');
      if (!response.ok) throw new Error('Failed to fetch assets');
      const result = await response.json();
      const items = Array.isArray(result.data) ? result.data : Array.isArray(result) ? result : [];
      return items.map((item: any) => ({
        id: item.id,
        symbol: item.symbol,
        displayName: item.display_name || item.displayName,
        currentPrice: item.value || item.currentPrice,
        priceDelta: item.delta_value || item.priceDelta,
        priceDeltaPercent: item.delta_percent || item.priceDeltaPercent,
        scarcityTier: item.scarcity_tier || item.scarcityTier || null, // NO FALLBACK
        isKey: item.is_key || item.isKey || false,
        keyReason: item.key_reason || item.keyReason,
        gradeLabel: item.grade_label || item.gradeLabel || null,
        ageEra: item.era || item.ageEra || null,
        publisher: item.publisher || null, // NO FALLBACK - truth only
        assetType: item.asset_type || item.assetType || null, // NO FALLBACK
        detailPageUrl: item.detail_page_url || `/asset/${item.symbol}`,
      }));
    },
    refetchInterval: 15000,
    refetchIntervalInBackground: true,
    staleTime: 5000,
    retry: 3,
  });

  // Ensure assets is always an array to prevent iteration errors
  const assets = Array.isArray(queryAssets) ? queryAssets : [];

  useEffect(() => {
    const track = trackRef.current;
    if (!track || assets.length === 0) return;

    positionRef.current = -initialOffset;
    lastTimeRef.current = performance.now();
    
    const animate = (currentTime: number) => {
      if (track && !isPaused) {
        const deltaTime = currentTime - lastTimeRef.current;
        lastTimeRef.current = currentTime;
        
        const pixelsToMove = (PIXELS_PER_SECOND * deltaTime) / 1000;
        positionRef.current -= pixelsToMove;
        
        const trackWidth = track.scrollWidth / 2;
        if (Math.abs(positionRef.current) >= trackWidth) {
          positionRef.current = 0;
        }
        
        track.style.transform = `translateX(${positionRef.current}px)`;
      } else {
        lastTimeRef.current = currentTime;
      }
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [isPaused, initialOffset, assets.length]);

  const getScarcityClass = (tier: string) => {
    switch (tier) {
      case 'mythic': return styles.mythic;
      case 'legendary': return styles.legendary;
      case 'epic': return styles.epic;
      case 'rare': return styles.rare;
      case 'uncommon': return styles.uncommon;
      default: return styles.common;
    }
  };

  if (isLoading || assets.length === 0) {
    return (
      <section 
        className={styles.ticker}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className={styles.label}>ASSETS</div>
        <div className={styles.track}>
          <div className={styles.content}>
            <span className={styles.loading}>Loading live market data...</span>
          </div>
        </div>
      </section>
    );
  }

  const duplicatedAssets = [...assets, ...assets];

  return (
    <section className={styles.tickerWrapper}>
      {/* Legend Row */}
      <div className={styles.legendRow}>
        <div className={styles.legendLeft}>
          <div className={styles.liveDot} />
          <span className={styles.liveText}>LIVE</span>
          <span className={styles.assetCount}>{assets.length} assets</span>
        </div>
        <div className={styles.legendCenter}>
          <span className={styles.legendLabel}>Scarcity Tiers:</span>
          {SCARCITY_LEGEND.map(({ tier, label, icon: Icon, colorClass }) => (
            <div 
              key={tier} 
              className={`${styles.legendItem} ${colorClass} ${highlightedTier === tier ? styles.legendHighlighted : ''}`}
            >
              <Icon className={styles.legendIcon} />
              <span className={styles.legendText}>{label}</span>
            </div>
          ))}
        </div>
        <div className={styles.legendRight}>
          <TrendingUp className={styles.legendTrendUp} />
          <span className={styles.legendGainText}>Gain</span>
          <TrendingDown className={styles.legendTrendDown} />
          <span className={styles.legendLossText}>Loss</span>
          <div className={styles.legendFlatDot} />
          <span className={styles.legendFlatText}>Flat</span>
        </div>
      </div>
      
      {/* Ticker Row */}
      <div 
        className={styles.ticker}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className={styles.label}>ASSETS</div>
        <div className={styles.track}>
          <div ref={trackRef} className={styles.content}>
            {duplicatedAssets.map((asset, index) => {
              const ScarcityIcon = SCARCITY_ICONS[asset.scarcityTier] || Clock;
              const isUp = (asset.priceDeltaPercent ?? 0) > 0;
              const isDown = (asset.priceDeltaPercent ?? 0) < 0;
              const typeLabel = getAssetTypeLabel(asset.assetType);
              
              return (
                <Link
                  key={`${asset.id}-${index}`}
                  href={`/asset/${asset.symbol}?name=${encodeURIComponent(asset.displayName)}`}
                  className={`${styles.block} ${getScarcityClass(asset.scarcityTier)} ${styles[`glow${asset.scarcityTier.charAt(0).toUpperCase() + asset.scarcityTier.slice(1)}`]}`}
                  onMouseEnter={() => setHighlightedTier(asset.scarcityTier)}
                  onMouseLeave={() => setHighlightedTier(null)}
                >
                  <div className={styles.typeLabel}>{typeLabel}:</div>
                  <div className={styles.displayName}>{asset.displayName}</div>
                  <div className={styles.priceRow}>
                    <span className={styles.priceLabel}>Last Trade:</span>
                    <span className={styles.priceValue}>{formatByTicker(asset.currentPrice, asset.symbol)}</span>
                    <span className={`${styles.priceChange} ${isUp ? styles.up : isDown ? styles.down : styles.flat}`}>
                      {isUp ? <TrendingUp className={styles.trendArrow} /> : 
                       isDown ? <TrendingDown className={styles.trendArrow} /> : 
                       <Minus className={styles.trendArrow} />}
                      {asset.priceDeltaPercent !== null && asset.priceDeltaPercent !== undefined
                        ? `${isUp ? '+' : ''}${asset.priceDeltaPercent.toFixed(1)}%`
                        : '--'}
                    </span>
                  </div>
                  <div className={styles.blockFooter}>
                    <ScarcityIcon className={styles.scarcityIcon} />
                    <span className={styles.symbol}>{asset.symbol}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
