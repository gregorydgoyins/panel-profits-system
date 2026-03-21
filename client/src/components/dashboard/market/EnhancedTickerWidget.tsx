import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Star, TrendingUp, TrendingDown, Gem, Crown, Zap, Shield } from 'lucide-react';

// Panel Profits Pro Ticker - Rich Asset Types
interface TickerAsset {
  id: string;
  symbol: string;
  displayName: string;
  series: string;
  issueNumber: string;
  narrativeRole: 'first_appearance' | 'death' | 'origin' | 'crossover' | 'key_moment' | 'standard';
  scarcityTier: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
  gradeLabel: string;
  gradeValue: number;
  gradingCompany: string | null;
  ageEra: 'golden' | 'silver' | 'bronze' | 'copper' | 'modern';
  publisher: string;
  isKey: boolean;
  keyReason: string | null;
  currentPrice: number;
  coverPrice: number;
  priceDelta: number;
  priceDeltaPercent: number;
  sharePrice: number;
  totalShares: number;
  availableShares: number;
  volume24h: number;
  volatility30d: number;
  coverImageUrl: string | null;
}

// Scarcity tier colors and icons
const SCARCITY_CONFIG = {
  mythic: { bg: 'bg-gradient-to-r from-amber-500/30 to-yellow-400/30', text: 'text-amber-300', border: 'border-amber-500/50', icon: Crown },
  legendary: { bg: 'bg-gradient-to-r from-purple-600/30 to-violet-500/30', text: 'text-purple-300', border: 'border-purple-500/50', icon: Gem },
  epic: { bg: 'bg-gradient-to-r from-blue-600/30 to-cyan-500/30', text: 'text-blue-300', border: 'border-blue-500/50', icon: Shield },
  rare: { bg: 'bg-gradient-to-r from-green-600/30 to-emerald-500/30', text: 'text-green-300', border: 'border-green-500/50', icon: Zap },
  uncommon: { bg: 'bg-gray-700/30', text: 'text-gray-300', border: 'border-gray-500/50', icon: null },
  common: { bg: 'bg-gray-800/30', text: 'text-gray-400', border: 'border-gray-600/50', icon: null }
};

// Era badge colors
const ERA_COLORS = {
  golden: 'bg-yellow-900/40 text-yellow-300',
  silver: 'bg-gray-400/20 text-gray-200',
  bronze: 'bg-orange-900/40 text-orange-300',
  copper: 'bg-amber-900/40 text-amber-400',
  modern: 'bg-slate-700/40 text-slate-300'
};

export function EnhancedTickerWidget() {
  const { data: response } = useQuery<{ data: TickerAsset[] }>({
    queryKey: ['/api/assets/trending?limit=12'],
    refetchInterval: 15000
  });

  const assets = response?.data || [];

  return (
    <div className="w-full bg-black/60 border-y-2 border-green-900/40 py-3">
      <div className="flex gap-3 px-4 overflow-x-auto" style={{ scrollbarWidth: 'thin' }}>
        {assets.map((asset) => {
          const scarcity = SCARCITY_CONFIG[asset.scarcityTier];
          const ScarcityIcon = scarcity.icon;
          const isPositive = asset.priceDeltaPercent >= 0;

          return (
            <Link key={asset.id} href={`/asset/${asset.id}`}>
              <div 
                className={`flex-shrink-0 p-3 rounded-lg border transition-all cursor-pointer group hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(16,185,129,0.3)] ${scarcity.bg} ${scarcity.border}`}
                style={{ width: '180px' }}
              >
                {/* Cover Image */}
                {asset.coverImageUrl && (
                  <div className="w-full aspect-[2/3] bg-black rounded-md mb-2 overflow-hidden border border-gray-600 flex items-center justify-center">
                    <img 
                      src={asset.coverImageUrl} 
                      alt={asset.displayName} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform" 
                      loading="lazy" 
                    />
                  </div>
                )}

                {/* Symbol + Key Badge */}
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-bold text-base text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {asset.symbol}
                  </span>
                  {asset.isKey && (
                    <span className="flex items-center gap-0.5 px-1.5 py-0.5 bg-yellow-500/20 border border-yellow-500/50 rounded text-yellow-400 text-xs">
                      <Star className="w-3 h-3" fill="currentColor" />
                      KEY
                    </span>
                  )}
                </div>

                {/* Grade + Era Row */}
                <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                  {asset.gradingCompany && asset.gradeValue > 0 && (
                    <span className="px-1.5 py-0.5 bg-blue-900/40 border border-blue-500/40 rounded text-blue-300 text-xs font-medium">
                      {asset.gradingCompany} {asset.gradeValue.toFixed(1)}
                    </span>
                  )}
                  <span className={`px-1.5 py-0.5 rounded text-xs ${ERA_COLORS[asset.ageEra]}`}>
                    {asset.ageEra.charAt(0).toUpperCase() + asset.ageEra.slice(1)}
                  </span>
                </div>

                {/* Scarcity Tier Badge */}
                <div className="flex items-center gap-1 mb-2">
                  {ScarcityIcon && <ScarcityIcon className={`w-3.5 h-3.5 ${scarcity.text}`} />}
                  <span className={`text-xs font-semibold uppercase ${scarcity.text}`}>
                    {asset.scarcityTier}
                  </span>
                </div>

                {/* Price Display */}
                <div className="space-y-1 mb-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-bold text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
                      ${asset.currentPrice.toFixed(2)}
                    </span>
                  </div>
                  <div className={`flex items-center gap-1 text-sm ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                    {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                    <span style={{ fontFamily: 'Hind, sans-serif' }}>
                      {isPositive ? '+' : ''}{asset.priceDeltaPercent.toFixed(2)}%
                    </span>
                    <span className="text-gray-500 text-xs">
                      (${asset.priceDelta.toFixed(2)})
                    </span>
                  </div>
                </div>

                {/* Volume + Volatility Row */}
                <div className="flex items-center justify-between text-xs text-gray-400 border-t border-gray-700/50 pt-2">
                  <span>Vol: {(asset.volume24h / 1000).toFixed(1)}K</span>
                  <span className={asset.volatility30d > 15 ? 'text-orange-400' : 'text-gray-400'}>
                    σ {asset.volatility30d.toFixed(1)}%
                  </span>
                </div>

                {/* Share Info (on hover would expand) */}
                <div className="text-xs text-gray-500 mt-1 truncate">
                  {asset.availableShares.toLocaleString()} / {asset.totalShares.toLocaleString()} shares
                </div>

                {/* Key Reason Tooltip */}
                {asset.keyReason && (
                  <div className="text-xs text-yellow-400/80 mt-1 truncate" title={asset.keyReason}>
                    {asset.keyReason}
                  </div>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
