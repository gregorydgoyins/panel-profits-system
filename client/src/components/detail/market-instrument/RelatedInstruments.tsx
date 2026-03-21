import { Link } from 'wouter';
import { TrendingUp, TrendingDown, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface RelatedAsset {
  symbol: string;
  displayName: string;
  assetType: string;
  currentPrice: number;
  deltaPercent: number;
  coverUrl?: string | null;
}

interface RelatedInstrumentsProps {
  assets: RelatedAsset[];
  title?: string;
}

export function RelatedInstruments({ assets, title = 'Related Instruments' }: RelatedInstrumentsProps) {
  if (assets.length === 0) return null;

  return (
    <div 
      className="rounded-lg p-6"
      style={{ backgroundColor: '#0A0C10', border: '1px solid #1f2937' }}
    >
      <h3 className="text-lg font-semibold text-white mb-4" style={{ fontFamily: 'Hind, sans-serif' }}>
        {title}
      </h3>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {assets.map((asset) => {
          const isPositive = asset.deltaPercent >= 0;
          
          return (
            <Link
              key={asset.symbol}
              href={`/asset/${asset.symbol}`}
              className="block group"
            >
              <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-3 transition-all hover:border-blue-500/50 hover:bg-gray-800/50">
                <div className="flex items-start gap-2 mb-2">
                  {asset.coverUrl ? (
                    <div className="w-10 h-14 rounded overflow-hidden bg-gray-800 shrink-0">
                      <img src={asset.coverUrl} alt={asset.displayName} className="w-full h-full object-contain" />
                    </div>
                  ) : (
                    <div className="w-10 h-14 rounded bg-gradient-to-br from-gray-700 to-gray-800 flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-gray-500">{asset.symbol.slice(0, 2)}</span>
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-mono text-gray-400 truncate">{asset.symbol}</p>
                    <p className="text-sm font-medium text-white truncate">{asset.displayName}</p>
                    <Badge variant="outline" className="text-[10px] mt-1">{asset.assetType}</Badge>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-mono text-white">${asset.currentPrice.toFixed(2)}</span>
                  <span className={`flex items-center gap-0.5 text-xs font-medium ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                    {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {isPositive ? '+' : ''}{asset.deltaPercent.toFixed(2)}%
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-end text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="text-xs">View</span>
                  <ArrowRight className="w-3 h-3 ml-1" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
