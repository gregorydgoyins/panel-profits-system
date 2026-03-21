import { useState } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';

/**
 * LEGACY STOCK TICKER — CANONICAL BINDING
 * 
 * RULES (UI sanitation pass 2026-02-02):
 * - Renders API values as-is, no client-side calculation
 * - If price/delta is null, display "—" not fallback value
 */
interface TickerAsset {
  symbol: string;
  name: string;
  currentPrice: number | null;
  change: number | null;
  changePercent: number | null;
  trend?: 'up' | 'down' | 'flat' | 'neutral';
  era?: string;
  float?: number;
  volume24h?: number;
}

export function StockTicker() {
  const [isPaused, setIsPaused] = useState(false);
  
  const { data: tickerAssets = [] } = useQuery<TickerAsset[]>({
    queryKey: ['/api/market/ticker'],
    refetchInterval: 30000,
    placeholderData: (previousData) => previousData,
  });
  
  const duplicatedItems = [...tickerAssets, ...tickerAssets, ...tickerAssets];

  return (
    <div 
      className="bg-card/60 border-b border-border/50 overflow-hidden h-9"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      data-testid="stock-ticker"
    >
      <div className="flex items-center h-9">
        <div 
          className="bg-card px-4 h-full flex items-center text-xs text-muted-foreground shrink-0 border-r border-border"
          style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
        >
          LIVE QUOTES
        </div>
        
        <div className="flex-1 overflow-hidden relative">
          <div 
            className={`flex gap-6 ${isPaused ? 'pause-stock-animation' : 'animate-stock-ticker'}`}
            style={{ 
              width: 'max-content',
            }}
          >
            {duplicatedItems.map((item, index) => {
              // Use trend from API if available, otherwise derive from change
              const isPositive = item.trend === 'up' || (item.change !== null && item.change >= 0);
              
              const eraTag = item.era === 'Golden Age' ? 'GOLDEN' : 
                           item.era === 'Silver Age' ? 'SILVER' :
                           item.era === 'Bronze Age' ? 'BRONZE' : null;
              
              const floatDisplay = item.float ? `${(item.float / 1000).toFixed(0)}K` : null;
              
              return (
                <div
                  key={`${item.symbol}-${index}`}
                  className="flex items-center gap-2 text-xs whitespace-nowrap"
                  style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
                  data-testid={`ticker-item-${item.symbol}`}
                >
                  <Link
                    href={`/ticker/${item.symbol}`}
                    className="text-foreground underline decoration-gray-400 underline-offset-2 hover:decoration-white transition-colors cursor-pointer"
                  >
                    {item.symbol}
                  </Link>
                  {eraTag && (
                    <span className="px-1 py-0.5 text-[10px] bg-primary/20 text-primary rounded">
                      {eraTag}
                    </span>
                  )}
                  <span className="text-muted-foreground">
                    {item.currentPrice !== null ? `$${item.currentPrice.toFixed(2)}` : '—'}
                  </span>
                  <span className={`flex items-center gap-0.5 ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
                    {isPositive ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : (
                      <TrendingDown className="w-3 h-3" />
                    )}
                    {item.changePercent !== null 
                      ? `${isPositive ? '+' : ''}${item.changePercent.toFixed(2)}%`
                      : '—'}
                  </span>
                  {floatDisplay && (
                    <span className="text-[10px] text-muted-foreground/60">
                      {floatDisplay} float
                    </span>
                  )}
                  <span className="text-border">|</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      
      <style>{`
        @keyframes stock-ticker {
          0% {
            transform: translateX(0%);
          }
          100% {
            transform: translateX(-33.333%);
          }
        }
        
        .animate-stock-ticker {
          animation: stock-ticker 108s linear infinite;
          animation-delay: -36s;
          will-change: transform;
        }
        
        .pause-stock-animation {
          animation-play-state: paused;
        }
      `}</style>
    </div>
  );
}
