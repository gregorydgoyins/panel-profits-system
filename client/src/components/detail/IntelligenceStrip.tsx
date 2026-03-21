import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Link } from 'wouter';

interface IntelligenceStripProps {
  ticker: string;
  name: string;
  currentPrice: number;
  priceChange: number;
  priceChangePercent: number;
  category: 'news' | 'stock' | 'asset';
  categoryLabel?: string;
  scarcityTier?: string;
  backLink?: { label: string; href: string };
}

export function IntelligenceStrip({
  ticker,
  name,
  currentPrice,
  priceChange,
  priceChangePercent,
  category,
  categoryLabel,
  scarcityTier,
  backLink,
}: IntelligenceStripProps) {
  const isUp = priceChange > 0;
  const isDown = priceChange < 0;

  const getCategoryColor = () => {
    switch (category) {
      case 'news': return 'rgba(34, 197, 94, 0.6)';
      case 'stock': return 'rgba(99, 102, 241, 0.6)';
      case 'asset': return 'rgba(236, 72, 153, 0.6)';
      default: return 'rgba(255, 255, 255, 0.4)';
    }
  };

  const getScarcityStyle = (tier: string) => {
    switch (tier?.toLowerCase()) {
      case 'mythic': return { borderColor: 'rgba(245, 158, 11, 0.4)', color: 'rgba(245, 158, 11, 0.8)' };
      case 'legendary': return { borderColor: 'rgba(168, 85, 247, 0.4)', color: 'rgba(168, 85, 247, 0.8)' };
      case 'epic': return { borderColor: 'rgba(236, 72, 153, 0.4)', color: 'rgba(236, 72, 153, 0.8)' };
      case 'rare': return { borderColor: 'rgba(59, 130, 246, 0.4)', color: 'rgba(59, 130, 246, 0.8)' };
      case 'uncommon': return { borderColor: 'rgba(34, 197, 94, 0.4)', color: 'rgba(34, 197, 94, 0.8)' };
      default: return { borderColor: 'rgba(255, 255, 255, 0.2)', color: 'rgba(255, 255, 255, 0.5)' };
    }
  };

  return (
    <div className="intelligence-strip">
      <div className="max-w-[1600px] mx-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {backLink && (
              <Link href={backLink.href} className="text-xs text-white/40 hover:text-white/60 transition-colors">
                ← {backLink.label}
              </Link>
            )}
            
            <div className="flex items-center gap-3">
              <span 
                className="text-xs px-2 py-0.5 text-white/70"
                style={{ 
                  backgroundColor: 'rgba(255,255,255,0.03)',
                  borderLeft: `2px solid ${getCategoryColor()}`
                }}
              >
                {ticker}
              </span>
              
              <span className="text-base text-white/90">{name}</span>
              
              {categoryLabel && (
                <span 
                  className="text-xs px-2 py-0.5 text-white/50"
                  style={{ border: '1px solid rgba(255,255,255,0.12)' }}
                >
                  {categoryLabel}
                </span>
              )}
              
              {scarcityTier && (
                <span 
                  className="text-xs px-2 py-0.5"
                  style={{ 
                    border: `1px solid ${getScarcityStyle(scarcityTier).borderColor}`,
                    color: getScarcityStyle(scarcityTier).color
                  }}
                >
                  {scarcityTier}
                </span>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="text-lg text-white/90">
                ${currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className={`flex items-center gap-1 justify-end text-xs ${
                isUp ? 'text-green-400/80' : isDown ? 'text-red-400/80' : 'text-white/40'
              }`}>
                {isUp ? <TrendingUp className="w-3 h-3" /> : 
                 isDown ? <TrendingDown className="w-3 h-3" /> : 
                 <Minus className="w-3 h-3" />}
                <span>
                  {isUp ? '+' : ''}{priceChange.toFixed(2)} ({isUp ? '+' : ''}{priceChangePercent.toFixed(2)}%)
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
