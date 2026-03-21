/**
 * STOCK UPDATES TICKER — CANONICAL BINDING
 * 
 * Consumes: /api/ticker/equities (64,086 comics with covers as STK-* equities)
 * Assets: common_stock, preferred_stock ONLY
 * 
 * UI RULES:
 * - Shows TSP pricing (WAV / 100)
 * - Renders API values as-is
 * - NO client-side calculation of deltas, trends, or prices
 * - NO placeholders or mock data
 */

import { useQuery } from '@tanstack/react-query';
import { useState, useEffect, useRef, useMemo, useId } from 'react';
import { Link } from 'wouter';
import { Hexagon, Diamond, Shield, Zap, Flame, Circle } from 'lucide-react';
import { 
  SCARCITY_COLORS, 
  MOTION_CONFIG,
  getEraColors, 
  getScarcityColors,
  getCardStyles,
  getRarityTypography,
  type ScarcityTier 
} from '@/lib/design-system/colors';

const SCARCITY_ICONS = {
  mythic: Hexagon,
  legendary: Diamond,
  epic: Shield,
  rare: Zap,
  uncommon: Flame,
  common: Circle
};

interface StockTickerItem {
  id: string;
  symbol: string;
  display_name: string;
  
  // 5-LINE TICKER FORMAT
  line1_title: string;           // Title #Issue (Year)
  line2_modifiers: string | null; // Variant · SS · Qualified
  line3_grade: string;           // CGC 9.8 or Raw
  line4_price: string;           // $125.00 ↑
  
  title_display: string;
  grading_display: string;
  issue_volume: string;
  variant_label: string | null;
  variant_display: string | null;
  instrument_type: 'common_stock' | 'preferred_stock';
  share_price: number | null;
  wav: number | null;
  delta: number | null;
  delta_percent: number | null;
  trend: 'up' | 'down' | 'flat' | 'neutral' | null;
  trend_icon: string | null;
  grade_label: string | null;
  grade_value: number | null;
  grading_company?: string | null;
  label_type?: string | null;
  cover_image_url: string | null;
  detail_url: string;
  publisher: string | null;
  era: string | null;
  cover_year: number | null;
  is_key?: boolean;
  key_reason?: string | null;
  variant_type?: string | null;
  scarcity_tier?: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
  significance?: string | null;
}


interface StocksResponse {
  success: boolean;
  data: StockTickerItem[];
  count: number;
  totalAvailable: number;
  surface: string;
  pricing_engine: string;
  dataSource: string;
}

const PIXELS_PER_SECOND = 45;

export function StockOnlyTicker() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const positionRef = useRef(0);
  const animationFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const animationStartedRef = useRef(false);
  const instanceId = useId();
  
  const { data: response, isLoading, isError, isFetching } = useQuery<StocksResponse>({
    queryKey: ['/api/ticker/equities'],
    queryFn: async () => {
      const res = await fetch('/api/ticker/equities?limit=100');
      if (!res.ok) throw new Error('Failed to fetch equities data');
      return res.json();
    },
    refetchInterval: (query) => query.state.status === 'error' ? 300000 : 120000,
    refetchIntervalInBackground: false,
    staleTime: 90000,
    retry: 1,
    retryDelay: 10000,
    placeholderData: (previousData: any) => previousData,
  });

  const stocks = useMemo(() => {
    return response?.data || [];
  }, [response]);

  const isPausedRef = useRef(false);
  isPausedRef.current = isPaused;
  const hasStocksRef = useRef(false);
  hasStocksRef.current = stocks.length > 0;

  useEffect(() => {
    const track = trackRef.current;
    if (!track || stocks.length === 0) return;

    positionRef.current = 0;
    lastTimeRef.current = performance.now();
    
    const animate = (currentTime: number) => {
      const t = trackRef.current;
      if (t && !isPausedRef.current) {
        const deltaTime = Math.min(currentTime - lastTimeRef.current, 50);
        lastTimeRef.current = currentTime;
        
        const pixelsToMove = (PIXELS_PER_SECOND * deltaTime) / 1000;
        positionRef.current -= pixelsToMove;
        
        const trackWidth = t.scrollWidth / 2;
        if (trackWidth > 0 && Math.abs(positionRef.current) >= trackWidth) {
          positionRef.current += trackWidth;
        }
        
        t.style.transform = `translateX(${positionRef.current}px)`;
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
  }, [stocks.length > 0]);
  
  const getTrendColor = (trend: 'up' | 'down' | 'neutral' | null): string => {
    if (trend === 'up') return 'text-green-400';
    if (trend === 'down') return 'text-red-400';
    if (trend === 'neutral') return 'text-yellow-400';
    return 'text-muted-foreground';
  };

  // Format symbol without STK- prefix
  const formatSymbol = (symbol: string): string => {
    return symbol.replace(/^STK-/, '');
  };

  const formatPrice = (price: number | null): string => {
    if (price === null) return '—';
    return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDeltaPercent = (delta: number | null): string => {
    if (delta === null) return '—';
    const sign = delta >= 0 ? '+' : '';
    return `${sign}${delta.toFixed(2)}%`;
  };

  const getScarcityIcon = (tier: string | undefined) => {
    const scarcity = (tier || 'common') as keyof typeof SCARCITY_ICONS;
    return SCARCITY_ICONS[scarcity] || SCARCITY_ICONS.common;
  };

  const showInitialLoading = isLoading && !response;
  
  if (showInitialLoading) {
    return (
      <div className="bg-card/80 border-b border-border overflow-hidden">
        <div className="flex items-center" style={{ height: '56px' }}>
          <div 
            className="bg-primary px-4 h-full flex items-center text-xs text-primary-foreground shrink-0"
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
          >
            STOCK UPDATES
          </div>
          <div className="flex-1 flex items-center justify-center">
            <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Loading 64,086 equities...
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (isError || stocks.length === 0) {
    return (
      <div className="bg-card/80 border-b border-border overflow-hidden">
        <div className="flex items-center" style={{ height: '56px' }}>
          <div 
            className="bg-primary px-4 h-full flex items-center text-xs text-primary-foreground shrink-0"
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
          >
            STOCK UPDATES
          </div>
          <div className="flex-1 flex items-center justify-center">
            <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              {isError ? 'Awaiting data feed...' : 'Market closed'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const duplicatedStocks = [...stocks, ...stocks];

  const getTrendArrow = (trend: 'up' | 'down' | 'neutral' | null): string => {
    if (trend === 'up') return '↑';
    if (trend === 'down') return '↓';
    return '→';
  };

  const formatEra = (era: string | null): string => {
    if (!era) return '';
    const eraMap: Record<string, string> = {
      'golden': 'Golden Age',
      'golden age': 'Golden Age',
      'silver': 'Silver Age',
      'silver age': 'Silver Age',
      'bronze': 'Bronze Age',
      'bronze age': 'Bronze Age',
      'copper': 'Copper Age',
      'copper age': 'Copper Age',
      'modern': 'Modern Age',
      'modern age': 'Modern Age',
      'post_modern': 'Post-Mod',
      'post modern': 'Post-Mod',
      'postmodern': 'Post-Mod',
      'current': 'Post-Mod',
      'current era': 'Post-Mod',
      'independent': 'Indie',
    };
    return eraMap[era.toLowerCase()] || era.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };

  return (
    <div 
      className="bg-card/80 border-b border-border overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      data-testid="stock-ticker"
    >
      <div className="flex items-center" style={{ height: '90px' }}>
        <div 
          className="bg-primary px-4 h-full flex items-center text-xs text-primary-foreground shrink-0 z-10"
          style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
        >
          STOCK UPDATES
        </div>
        
        <div className="flex-1 overflow-hidden relative">
          <div 
            ref={trackRef}
            className="flex items-center whitespace-nowrap will-change-transform"
            style={{ display: 'inline-flex', gap: '6px', padding: '6px 0' }}
          >
            {duplicatedStocks.map((stock, index) => {
              const scarcityTier = (stock.scarcity_tier || 'common') as ScarcityTier;
              const scarcityColors = getScarcityColors(scarcityTier);
              const eraColors = getEraColors(stock.era);
              const cardStyles = getCardStyles(stock.era || 'modern', scarcityTier);
              
              const defaultBorder = `2px solid ${eraColors.border}60`;
              const hoverBorder = `2px solid ${eraColors.border}`;
              const hoverGlow = eraColors.glow;
              
              const modifiers = stock.variant_display || null;
              
              return (
                <Link
                      key={`${stock.id}-${index}`}
                      href={stock.detail_url}
                      className="group flex flex-col justify-between whitespace-nowrap cursor-pointer rounded"
                      style={{ 
                        fontFamily: 'Hind, sans-serif', 
                        fontWeight: 300,
                        minWidth: '220px',
                        height: '84px',
                        marginTop: '2px',
                        backgroundColor: cardStyles.default.backgroundColor,
                        border: defaultBorder,
                        padding: '6px 12px',
                        transition: 'all 150ms cubic-bezier(0.2, 0.8, 0.2, 1)',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.border = hoverBorder;
                        e.currentTarget.style.boxShadow = hoverGlow;
                        e.currentTarget.style.transform = 'translateY(-2px)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.border = defaultBorder;
                        e.currentTarget.style.boxShadow = 'none';
                        e.currentTarget.style.transform = 'translateY(0)';
                      }}
                    >
                      {/* LINE 1: Title (Year) */}
                      <div className="flex items-center gap-1.5" style={{ lineHeight: '1.1' }}>
                        <div 
                          className="w-2 h-2 rounded-sm shrink-0"
                          style={{ 
                            backgroundColor: eraColors.border,
                            boxShadow: `0 0 4px ${eraColors.border}80`
                          }}
                        />
                        <span 
                          className="text-[11px] text-white truncate" 
                          style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300, maxWidth: '180px' }}
                        >
                          {stock.line1_title || stock.title_display || stock.display_name}
                        </span>
                      </div>
                      
                      {/* LINE 2: Modifiers — Variant · SS · Qualified (always reserved) */}
                      <div 
                        className="flex items-center gap-1 text-[9px] pl-3.5"
                        style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300, lineHeight: '1.1', minHeight: '11px' }}
                      >
                        {modifiers ? (
                          <span className="text-amber-400/80 truncate" style={{ maxWidth: '190px' }}>{modifiers}</span>
                        ) : (
                          <span className="text-transparent select-none">{'\u00A0'}</span>
                        )}
                      </div>
                      
                      {/* LINE 3: Era + Grade/Raw */}
                      <div 
                        className="flex items-center gap-1 text-[9px] pl-3.5"
                        style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300, lineHeight: '1.1' }}
                      >
                        <span style={{ color: eraColors.border }}>{formatEra(stock.era)}</span>
                        {stock.line3_grade && stock.line3_grade.trim() !== '' && (
                          <>
                            <span className="text-zinc-600">·</span>
                            <span className="text-zinc-400">{stock.line3_grade}</span>
                          </>
                        )}
                      </div>
                      
                      {/* LINE 4: Price + Trend */}
                      <div 
                        className="flex items-center gap-1.5 pl-3.5"
                        style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300, lineHeight: '1.1' }}
                      >
                        <span className="text-[11px] text-white">
                          {formatPrice(stock.share_price)}
                        </span>
                        <span className={`text-[10px] ${getTrendColor(stock.trend)}`}>
                          {stock.trend_icon || getTrendArrow(stock.trend)}
                        </span>
                        <span className="text-[9px] text-zinc-500">—</span>
                        <span 
                          className="text-[9px] uppercase"
                          style={{ 
                            color: scarcityColors.text,
                            fontFamily: 'Hind, sans-serif',
                            fontWeight: 300
                          }}
                        >
                          {scarcityTier}
                        </span>
                      </div>
                      
                  {/* LINE 5: Volume + Publisher */}
                  <div 
                    className="flex items-center justify-between pl-3.5 text-[9px]"
                    style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300, lineHeight: '1.1' }}
                  >
                    <span className="text-zinc-500">Vol: {((stock as any).volume || 0).toLocaleString()}</span>
                    <span className="text-zinc-500 truncate max-w-[100px]">{stock.publisher || ''}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
