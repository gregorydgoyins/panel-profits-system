import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { useEffect, useRef, useState, useMemo, useId } from 'react';
import { Star, TrendingUp, TrendingDown, Gem, Crown, Zap, Shield, Flame, Clock } from 'lucide-react';
import { 
  SCARCITY_COLORS,
  ERA_COLORS,
  MOTION_CONFIG,
  getEraColors, 
  getScarcityColors,
  getCardStyles,
  getRarityTypography,
  type ScarcityTier 
} from '@/lib/design-system/colors';
import { formatByTicker } from '@/lib/utils';

interface TickerAsset {
  id: string;
  symbol: string;
  displayName: string;
  contextualSubtitle: string | null; // RICH second line - era range, delivery, maturity, etc.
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
  assetClass?: string;
  assetSubclass?: string;
  instrumentType?: string;
  creatorDisplay?: string;
}

const SCARCITY_ICONS = {
  mythic: Crown,
  legendary: Gem,
  epic: Shield,
  rare: Zap,
  uncommon: Flame,
  common: Clock
};

// ERA Legend - derived from canonical design system
const ERA_LEGEND = [
  { key: 'golden', label: 'Golden', color: ERA_COLORS.golden.border },
  { key: 'silver', label: 'Silver', color: ERA_COLORS.silver.border },
  { key: 'bronze', label: 'Bronze', color: ERA_COLORS.bronze.border },
  { key: 'copper', label: 'Copper', color: ERA_COLORS.copper.border },
  { key: 'modern', label: 'Modern', color: ERA_COLORS.modern.border },
  { key: 'independent', label: 'Independent', color: ERA_COLORS.independent.border },
  { key: 'postmodern', label: 'Postmodern', color: ERA_COLORS.postmodern.border },
];

// SCARCITY Legend - derived from canonical design system
const SCARCITY_LEGEND = [
  { tier: 'mythic', label: 'Mythic', icon: Crown, color: SCARCITY_COLORS.mythic.border },
  { tier: 'legendary', label: 'Legendary', icon: Gem, color: SCARCITY_COLORS.legendary.border },
  { tier: 'epic', label: 'Epic', icon: Shield, color: SCARCITY_COLORS.epic.border },
  { tier: 'rare', label: 'Rare', icon: Zap, color: SCARCITY_COLORS.rare.border },
  { tier: 'uncommon', label: 'Uncommon', icon: Flame, color: SCARCITY_COLORS.uncommon.border },
  { tier: 'common', label: 'Common', icon: Clock, color: SCARCITY_COLORS.common.border },
];

function TickerLegend({ assetCount }: { assetCount: number }) {
  return (
    <div 
      className="w-full flex flex-col px-4 py-2"
      style={{ backgroundColor: '#0f172a', minHeight: '36px' }}
    >
      {/* Top Row: Live Market + Gain/Loss/Flat + Scarcity Legend */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse" />
          <span className="text-sm text-green-400 uppercase tracking-wider" style={{ fontFamily: 'Hind, sans-serif' }}>
            Live Market
          </span>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-green-400" />
              <span className="text-xs text-green-400" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Gain</span>
            </div>
            <div className="flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-red-400" />
              <span className="text-xs text-red-400" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Loss</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
              <span className="text-xs text-yellow-400" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Flat</span>
            </div>
            <div className="h-4 w-px bg-gray-700 ml-2" />
            <span className="text-xs text-white uppercase tracking-wider" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Scarcity</span>
          </div>

          <div className="h-4 w-px bg-gray-700" />

          <div className="flex items-center gap-2">
            {SCARCITY_LEGEND.map(({ tier, label, icon: Icon, color }) => (
              <div 
                key={tier}
                className="flex items-center gap-1 px-2 py-0.5 rounded"
                style={{ 
                  height: '24px',
                  backgroundColor: 'rgba(10, 15, 30, 0.9)',
                  border: `1px solid ${color}`,
                }}
              >
                <Icon className="w-3 h-3" style={{ color, filter: `drop-shadow(0 0 3px ${color})` }} />
                <span 
                  className="text-[11px] font-medium"
                  style={{ fontFamily: 'Space Grotesk, sans-serif', color, textShadow: `0 0 6px ${color}` }}
                >
                  {label}
                </span>
              </div>
            ))}
            <span className="text-cyan-400 font-medium text-xs ml-1" style={{ fontFamily: 'Hind, sans-serif' }}>{assetCount.toLocaleString()} assets streaming</span>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
          <span className="text-gray-500">Hover to pause</span>
        </div>
      </div>
      
      {/* Bottom Row: Era Legend - centered, matching scarcity legend style */}
      <div className="flex items-center justify-center gap-2 mt-1.5">
        <span className="text-sm text-white uppercase tracking-wider mr-2 font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>ERA:</span>
        {ERA_LEGEND.map(({ key, label, color }) => (
          <div 
            key={key}
            className="flex items-center gap-1 px-2 py-0.5 rounded"
            style={{ 
              height: '24px',
              backgroundColor: `${color}25`,
              border: `1px solid ${color}`,
            }}
          >
            <div 
              className="w-2.5 h-2.5 rounded-sm"
              style={{ 
                backgroundColor: `${color}60`,
                border: `1px solid ${color}`,
              }}
            />
            <span 
              className="text-[11px] font-medium"
              style={{ fontFamily: 'Space Grotesk, sans-serif', color }}
            >
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// CANON MODE: Returns instrument type label for ALL 46+ asset types
// RULE: Entity types (character/creator/franchise) use display_name, not class labels
function getAssetTypeLabel(assetType?: string, symbol?: string): string | null {
  if (!assetType) return null;
  switch (assetType) {
    // CORE COMICS
    case 'comic': return 'Comic Equity';
    case 'comic_issue': return 'Comic Issue';
    case 'key_issue': return 'Key Issue';
    case 'graded': return 'Graded Comic';
    case 'raw': return 'Raw Comic';
    // DERIVATIVES
    case 'option': {
      if (symbol?.includes('-C')) return 'Call Option';
      if (symbol?.includes('-P')) return 'Put Option';
      return 'Option';
    }
    case 'call': return 'Call Option';
    case 'put': return 'Put Option';
    case 'future': return 'Future';
    case 'swap': return 'Variance Swap';
    case 'forward': return 'Forward';
    // FUNDS & INDICES
    case 'etf': return 'Comic ETF';
    case 'index': return 'Market Index';
    case 'fund': return 'Grail Fund';
    case 'mutual': return 'Mutual Fund';
    // FIXED INCOME
    case 'bond': {
      const yearMatch = symbol?.match(/(\d{4})/);
      return yearMatch ? `${yearMatch[1]} Bond` : 'Publisher Bond';
    }
    case 'reit': return 'Vault REIT';
    case 'note': return 'Secured Note';
    // IP-LINKED (display_name has resolved entity)
    case 'character': return 'Character Index';
    case 'franchise': return 'Franchise Basket';
    case 'creator': return 'Creator Royalty';
    case 'team': return 'Team Composite';
    // LONG-TAIL ASSET TYPES
    case 'gadget': return 'Gadget Collection';
    case 'location': return 'Location Index';
    case 'event': return 'Event Series';
    case 'art': return 'Original Art';
    case 'artifact': return 'Artifact';
    case 'weapon': return 'Weapon Index';
    case 'vehicle': return 'Vehicle Index';
    case 'costume': return 'Costume Index';
    case 'memorabilia': return 'Memorabilia';
    // CRYPTO/DIGITAL
    case 'nft': return 'Comic NFT';
    case 'crypto': return 'Crypto Token';
    case 'digital': return 'Digital Asset';
    // REAL ASSETS
    case 'collectible': return 'Collectible';
    case 'variant': return 'Variant Edition';
    case 'cgc': return 'CGC Graded';
    case 'cbcs': return 'CBCS Graded';
    case 'pgx': return 'PGX Graded';
    default: return assetType.charAt(0).toUpperCase() + assetType.slice(1).replace(/_/g, ' ');
  }
}

function TickerItem({ asset }: { asset: TickerAsset }) {
  const ScarcityIcon = SCARCITY_ICONS[asset.scarcityTier] || Clock;
  const scarcityTier = (asset.scarcityTier || 'common') as ScarcityTier;
  const scarcityColors = getScarcityColors(scarcityTier);
  const eraColors = getEraColors(asset.ageEra);
  const cardStyles = getCardStyles(asset.ageEra || 'modern', scarcityTier);
  const assetTypeLabel = getAssetTypeLabel(asset.assetType, asset.symbol);
  const typography = getRarityTypography(scarcityTier);
  
  // Asset class display (comic/key_issue vs standard_issue)
  const assetClassLabel = asset.assetSubclass === 'key_issue' 
    ? 'KEY' 
    : asset.assetClass?.toUpperCase() || null;
  
  // Determine gain/loss/flat state
  const deltaPercent = asset.priceDeltaPercent ?? 0;
  const isGain = deltaPercent > 0.1;
  const isLoss = deltaPercent < -0.1;
  const stateColor = isGain ? 'text-green-400' : isLoss ? 'text-red-400' : 'text-yellow-400';
  const stateBorderColor = isGain ? 'border-l-green-500' : isLoss ? 'border-l-red-500' : 'border-l-yellow-500';

  // ERA rim is always visible, glows on hover
  const defaultBorder = `2px solid ${eraColors.border}60`; // ERA rim always shown (60% opacity)
  const hoverBorder = `2px solid ${eraColors.border}`; // Full opacity on hover
  const hoverGlow = eraColors.glow;
  
  return (
    <Link href={`/asset/${asset.id}`}>
      <div 
        className="flex-shrink-0 flex flex-col rounded-lg cursor-pointer group"
        style={{ 
          width: '200px', 
          minWidth: '200px', 
          height: '140px',
          marginTop: '2px',
          backgroundColor: cardStyles.default.backgroundColor,
          border: defaultBorder,
          padding: cardStyles.default.padding,
          transition: `all ${MOTION_CONFIG.hover.rimFadeIn} ${MOTION_CONFIG.hover.easing}`,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.border = hoverBorder;
          e.currentTarget.style.boxShadow = hoverGlow;
          e.currentTarget.style.transform = `translateY(${MOTION_CONFIG.hover.translateY})`;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.border = defaultBorder;
          e.currentTarget.style.boxShadow = 'none';
          e.currentTarget.style.transform = 'translateY(0)';
        }}
      >
        {/* Row 1: Asset Type (far left) + Gain/Loss State (right) */}
        <div className="flex items-center justify-between flex-shrink-0" style={{ height: '18px' }}>
          <div className="flex items-center gap-1.5 overflow-hidden">
            <ScarcityIcon className="w-3.5 h-3.5 flex-shrink-0" style={{ color: scarcityColors.border }} />
            <span className="text-[9px] uppercase tracking-wide text-white/70 truncate font-medium" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              {assetTypeLabel}
            </span>
          </div>
          <div className={`flex items-center gap-0.5 ${stateColor}`}>
            {isGain ? (
              <TrendingUp className="w-3.5 h-3.5" />
            ) : isLoss ? (
              <TrendingDown className="w-3.5 h-3.5" />
            ) : (
              <div className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
            )}
            <span className="text-[10px] font-semibold">
              {deltaPercent !== 0
                ? `${deltaPercent > 0 ? '+' : ''}${deltaPercent.toFixed(1)}%`
                : 'FLAT'}
            </span>
          </div>
        </div>
        
        {/* Row 2: Asset Name (rarity-scaled typography) */}
        <div 
          className="text-white overflow-hidden flex-shrink-0 mt-1.5" 
          style={{ 
            fontFamily: 'Hind, sans-serif',
            fontWeight: cardStyles.typography.nameWeight,
            fontSize: cardStyles.typography.nameSize,
            letterSpacing: cardStyles.typography.tracking,
            lineHeight: cardStyles.typography.lineHeight,
            display: '-webkit-box',
            WebkitLineClamp: 1,
            WebkitBoxOrient: 'vertical',
            height: '20px'
          }}
        >
          {asset.displayName || 'Awaiting'}
        </div>
        
        {/* Row 3: Contextual Subtitle - era range, delivery, maturity, etc. */}
        <div 
          className="text-[10px] text-gray-300/70 truncate flex-shrink-0" 
          style={{ fontFamily: 'Space Grotesk, sans-serif', height: '14px' }}
        >
          {asset.contextualSubtitle || asset.keyReason || eraColors.fullLabel}
        </div>
        
        {/* Row 4: Price (rarity-scaled typography) - SEMANTIC FORMATTING */}
        <div className="flex-shrink-0" style={{ height: '26px' }}>
          <span 
            className="text-white" 
            style={{ 
              fontFamily: 'Space Grotesk, sans-serif',
              fontWeight: cardStyles.typography.nameWeight,
              fontSize: cardStyles.typography.priceSize,
              letterSpacing: cardStyles.typography.tracking,
            }}
          >
            {asset.currentPrice !== null && asset.currentPrice !== undefined
              ? formatByTicker(asset.currentPrice, asset.symbol)
              : 'Awaiting'}
          </span>
        </div>
        
        {/* Row 5: Ticker Symbol (smaller, secondary) */}
        <div className="text-[10px] text-gray-300 truncate flex-shrink-0 font-medium" style={{ fontFamily: 'Space Grotesk, sans-serif', height: '14px' }}>
          {asset.symbol}
        </div>
        
        {/* Row 6: Volume + Publisher/IP Property */}
        <div className="flex items-center justify-between mt-auto text-[9px] text-gray-400 flex-shrink-0" style={{ height: '16px' }}>
          <span className="font-medium">Vol: {(asset.volume24h ?? 0).toLocaleString()}</span>
          <span className="truncate max-w-[80px] text-cyan-400/80 font-medium">{asset.publisher}</span>
        </div>
      </div>
    </Link>
  );
}

export function StreamingTickerWidget() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollPosRef = useRef<number>(0);
  const [isPaused, setIsPaused] = useState(false);
  const instanceId = useId();
  const assetsLengthRef = useRef<number>(0);
  
  const animationConfig = useMemo(() => ({
    baseSpeed: 0.55, // Medium pace - steady market flow
  }), []);
  
  const { data: response, isLoading } = useQuery<{ data: any[] }>({
    queryKey: ['/api/ticker/live-market'],
    queryFn: async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 45000);
      
      try {
        const res = await fetch('/api/ticker/live-market?limit=100', { 
          signal: controller.signal 
        });
        clearTimeout(timeoutId);
        
        if (!res.ok) throw new Error('Failed to fetch live market data');
        return res.json();
      } catch (err) {
        clearTimeout(timeoutId);
        throw err;
      }
    },
    refetchInterval: 180000,
    staleTime: 120000,
    retry: 2,
    placeholderData: (previousData: any) => previousData,
  });

  // Transform API response to match TickerAsset interface
  const assets: TickerAsset[] = useMemo(() => {
    if (!response?.data) return [];
    return response.data.map((asset: any) => ({
      id: asset.id || '',
      symbol: asset.symbol || '',
      displayName: asset.display_name || asset.displayName || 'Awaiting',
      contextualSubtitle: asset.contextual_subtitle || asset.contextualSubtitle || null,
      currentPrice: asset.value ?? asset.currentPrice ?? null,
      priceDelta: asset.delta_value ?? asset.priceDelta ?? null,
      priceDeltaPercent: asset.delta_percent ?? asset.priceDeltaPercent ?? null,
      scarcityTier: asset.scarcity_tier || asset.scarcityTier || null,
      isKey: asset.is_key ?? asset.isKey ?? false,
      keyReason: asset.key_reason || asset.keyReason || null,
      volume24h: asset.volume_24h ?? asset.volume24h ?? null,
      volatility30d: asset.volatility_30d ?? asset.volatility30d ?? null,
      coverImageUrl: asset.cover_image_url || asset.coverImageUrl || null,
      ageEra: asset.era || asset.ageEra || null,
      publisher: asset.publisher || null,
      assetType: asset.asset_type || asset.assetType || null,
      assetTypeLabel: asset.asset_type_label || null, // Use backend-provided label
      assetClass: asset.asset_class || null,
      assetSubclass: asset.asset_subclass || null,
      instrumentType: asset.instrument_type || null,
      creatorDisplay: asset.creator_display || null,
    }));
  }, [response]);
  const duplicatedAssets = useMemo(() => [...assets, ...assets, ...assets], [assets]);

  const isPausedAnimRef = useRef(false);
  isPausedAnimRef.current = isPaused;
  const hasAssetsRef = useRef(false);
  hasAssetsRef.current = assets.length > 0;

  useEffect(() => {
    const scrollContainer = scrollRef.current;
    if (!scrollContainer || assets.length === 0) return;

    let animationId: number;
    const speed = animationConfig.baseSpeed;
    let lastTime = performance.now();
    scrollPosRef.current = 0;

    const animate = (currentTime: number) => {
      const sc = scrollRef.current;
      if (sc && !isPausedAnimRef.current) {
        const maxScroll = sc.scrollWidth / 3;
        const deltaTime = Math.min(currentTime - lastTime, 50);
        lastTime = currentTime;
        
        scrollPosRef.current += speed * (deltaTime / 16.67);
        
        if (maxScroll > 0 && scrollPosRef.current >= maxScroll) {
          scrollPosRef.current = scrollPosRef.current - maxScroll;
        }
        
        sc.scrollLeft = scrollPosRef.current;
      } else {
        lastTime = currentTime;
      }
      animationId = requestAnimationFrame(animate);
    };

    animationId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationId);
  }, [animationConfig, assets.length > 0]);

  if (assets.length === 0) {
    return (
      <div className="w-full bg-black/70 border-y-2 border-green-900/50 py-4">
        <div className="flex items-center justify-center text-gray-500">
          <div className="animate-pulse">Loading market data...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-black/70 border-y-2 border-green-900/50">
      <TickerLegend assetCount={assets.length} />
      
      <div 
        className="py-4 px-4"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        style={{ overflow: 'visible' }}
      >
        <div 
          ref={scrollRef}
          className="flex gap-3 overflow-x-hidden"
          style={{ scrollBehavior: 'auto', overflow: 'visible', overflowX: 'hidden' }}
        >
          {duplicatedAssets.map((asset, idx) => (
            <div key={`${asset.id}-${idx}`}>
              <TickerItem asset={asset} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
