/**
 * LIVE MARKET TICKER — CANONICAL BINDING
 * 
 * Consumes: /api/covers/ticker (64,086 comics with cover images)
 * Assets: Comics from Golden/Silver/Bronze Age with cover images
 * 
 * UI RULES:
 * - Displays cover image thumbnails
 * - Shows WAV/TSP pricing
 * - Renders API values as-is
 * - NO client-side calculation
 * - NO placeholders or mock data
 */

import { useQuery } from '@tanstack/react-query';
import { useState, useEffect, useRef, useMemo, useId } from 'react';
import { Link } from 'wouter';

interface CoverTickerItem {
  id: string;
  symbol: string;
  display_name: string;
  publisher: string;
  series: string;
  issue_number: string;
  cover_year: number;
  era: string;
  cover_url: string | null;
  cover_artist: string | null;
  variant_type: string | null;
  wav: number;
  tsp: number;
  delta: number;
  delta_percent: number;
  market_status: string;
}

interface CoverTickerResponse {
  success: boolean;
  assets: CoverTickerItem[];
  count: number;
  totalAvailable: number;
  dataSource: string;
}

const PIXELS_PER_SECOND = 55;

const ERA_COLORS: Record<string, string> = {
  'golden age': 'text-yellow-400',
  'silver age': 'text-slate-300',
  'bronze age': 'text-amber-600',
  'copper age': 'text-orange-400',
  'modern age': 'text-zinc-400',
};

const PUBLISHER_COLORS: Record<string, string> = {
  'Marvel': 'text-red-400',
  'DC Comics': 'text-blue-400',
  'DC': 'text-blue-400',
  'Image': 'text-cyan-400',
  'Dark Horse': 'text-gray-400',
};

export function LiveMarketTicker() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const positionRef = useRef(0);
  const animationFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const instanceId = useId();
  
  const initialOffset = useMemo(() => Math.random() * 300, []);
  
  const { data: response, isLoading } = useQuery<CoverTickerResponse>({
    queryKey: ['/api/covers/ticker'],
    queryFn: async () => {
      const res = await fetch('/api/covers/ticker?limit=60');
      if (!res.ok) throw new Error('Failed to fetch cover ticker data');
      return res.json();
    },
    refetchInterval: 30000,
    refetchIntervalInBackground: true,
    staleTime: 25000,
  });

  const assets = useMemo(() => {
    return response?.assets || [];
  }, [response]);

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

  const formatPrice = (price: number): string => {
    return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDelta = (delta: number, percent: number): string => {
    const sign = delta >= 0 ? '+' : '';
    return `${sign}${percent.toFixed(2)}%`;
  };

  const getEraColor = (era: string): string => {
    return ERA_COLORS[era] || 'text-muted-foreground';
  };

  const getPublisherColor = (publisher: string): string => {
    return PUBLISHER_COLORS[publisher] || 'text-zinc-400';
  };

  const getDeltaColor = (delta: number): string => {
    if (delta > 0) return 'text-green-400';
    if (delta < 0) return 'text-red-400';
    return 'text-yellow-400';
  };

  if (isLoading) {
    return (
      <div className="bg-card/80 border-b border-border overflow-hidden">
        <div className="flex items-center" style={{ height: '48px' }}>
          <div 
            className="bg-indigo-600 px-4 h-full flex items-center text-xs text-white shrink-0"
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
          >
            LIVE MARKET
          </div>
          <div className="flex-1 flex items-center justify-center">
            <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Loading 64,086 comics...
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (assets.length === 0) {
    return (
      <div className="bg-card/80 border-b border-border overflow-hidden">
        <div className="flex items-center" style={{ height: '48px' }}>
          <div 
            className="bg-indigo-600 px-4 h-full flex items-center text-xs text-white shrink-0"
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
          >
            LIVE MARKET
          </div>
          <div className="flex-1 flex items-center justify-center">
            <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Market closed
            </span>
          </div>
        </div>
      </div>
    );
  }

  const duplicatedAssets = [...assets, ...assets];

  return (
    <div 
      className="bg-card/80 border-b border-border overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      data-testid="live-market-ticker"
    >
      <div className="flex items-center" style={{ height: '48px' }}>
        <div 
          className="bg-indigo-600 px-4 h-full flex items-center text-xs text-white shrink-0 z-10"
          style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
        >
          LIVE MARKET
        </div>
        
        <div className="flex-1 overflow-hidden relative">
          <div 
            ref={trackRef}
            className="flex items-center gap-5 whitespace-nowrap will-change-transform"
            style={{ display: 'inline-flex' }}
          >
            {duplicatedAssets.map((asset, index) => (
              <Link
                key={`${asset.id}-${index}`}
                href={`/asset/${asset.id}`}
                className="flex items-center gap-2 text-xs whitespace-nowrap hover:opacity-80 transition-opacity cursor-pointer px-1"
                style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
              >
                {asset.cover_url && (
                  <img 
                    src={asset.cover_url} 
                    alt={asset.display_name}
                    className="w-7 h-9 object-cover rounded-sm border border-white/10"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                )}
                <div className="flex flex-col leading-tight">
                  <span className={`font-medium ${getEraColor(asset.era)}`}>
                    {asset.symbol}
                  </span>
                  <span className="text-[10px] text-muted-foreground truncate max-w-[100px]">
                    {asset.display_name}
                  </span>
                </div>
                <div className="flex flex-col items-end leading-tight ml-1">
                  <span className="text-white font-medium">
                    {formatPrice(asset.tsp)}
                  </span>
                  <span className={`text-[10px] ${getDeltaColor(asset.delta)}`}>
                    {formatDelta(asset.delta, asset.delta_percent)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
