import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Minus, RefreshCw, Sparkles, Zap } from 'lucide-react';
import { Link } from 'wouter';

interface AssetClassData {
  name: string;
  symbol: string;
  era: string;
  price: number;
  change: number;
  changePct: number;
  volume: number;
  marketCap: number;
  momentum: 'bullish' | 'bearish' | 'neutral';
  rarity: 'common' | 'uncommon' | 'rare' | 'legendary';
}

const ASSET_CLASSES: AssetClassData[] = [
  { name: 'Golden Age', symbol: 'GOLD', era: '1938-1956', price: 2847.52, change: 142.34, changePct: 5.26, volume: 2847293, marketCap: 847520000, momentum: 'bullish', rarity: 'legendary' },
  { name: 'Silver Age', symbol: 'SLVR', era: '1956-1970', price: 1234.18, change: -23.21, changePct: -1.85, volume: 1892341, marketCap: 534180000, momentum: 'bearish', rarity: 'rare' },
  { name: 'Bronze Age', symbol: 'BRNZ', era: '1970-1985', price: 456.89, change: 12.45, changePct: 2.80, volume: 956782, marketCap: 256890000, momentum: 'bullish', rarity: 'uncommon' },
  { name: 'Copper Age', symbol: 'CPPR', era: '1985-1992', price: 198.45, change: 0.12, changePct: 0.06, volume: 634567, marketCap: 184500000, momentum: 'neutral', rarity: 'uncommon' },
  { name: 'Modern Age', symbol: 'MODN', era: '1992-2010', price: 87.67, change: -2.89, changePct: -3.19, volume: 3456789, marketCap: 456700000, momentum: 'bearish', rarity: 'common' },
  { name: 'Contemporary', symbol: 'CNTP', era: '2010-Now', price: 45.23, change: 1.23, changePct: 2.80, volume: 5789012, marketCap: 312450000, momentum: 'bullish', rarity: 'common' },
];

export function MultiAssetPnLWidget() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pulseIndex, setPulseIndex] = useState(-1);

  useEffect(() => {
    const interval = setInterval(() => {
      setPulseIndex(Math.floor(Math.random() * ASSET_CLASSES.length));
      setTimeout(() => setPulseIndex(-1), 800);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toFixed(2);
  };

  const getChangeIcon = (change: number) => {
    if (change > 0) return <TrendingUp className="w-3 h-3" />;
    if (change < 0) return <TrendingDown className="w-3 h-3" />;
    return <Minus className="w-3 h-3" />;
  };

  const getChangeColor = (change: number) => {
    if (change > 0) return 'text-green-400';
    if (change < 0) return 'text-red-400';
    return 'text-gray-400';
  };

  const getMomentumIndicator = (momentum: string) => {
    if (momentum === 'bullish') return <Zap className="w-3 h-3 text-green-400 animate-pulse" />;
    if (momentum === 'bearish') return <Zap className="w-3 h-3 text-red-400 opacity-50" />;
    return <Minus className="w-3 h-3 text-gray-500" />;
  };

  const getRarityGlow = (rarity: string) => {
    switch (rarity) {
      case 'legendary': return 'shadow-[0_0_8px_rgba(234,179,8,0.4)]';
      case 'rare': return 'shadow-[0_0_6px_rgba(147,51,234,0.3)]';
      case 'uncommon': return 'shadow-[0_0_4px_rgba(34,197,94,0.2)]';
      default: return '';
    }
  };

  const getEraGradient = (idx: number) => {
    const gradients = [
      'from-yellow-500/20 to-amber-600/10',
      'from-slate-400/20 to-gray-500/10',
      'from-orange-600/20 to-amber-700/10',
      'from-orange-400/20 to-red-500/10',
      'from-blue-500/20 to-indigo-600/10',
      'from-purple-500/20 to-pink-600/10'
    ];
    return gradients[idx] || gradients[0];
  };

  return (
    <Card className="h-full bg-[#0d1117] border border-gray-800 overflow-hidden magenta-rimlight-hover" data-category="analytics">
      <div className="p-3 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="relative">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <div className="absolute inset-0 bg-amber-400/30 blur-md rounded-full"></div>
          </div>
          <span className="text-sm font-semibold text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            Era Performance Tape
          </span>
          <span className="text-[9px] text-gray-500 bg-gray-800 px-1.5 py-0.5 rounded">LIVE</span>
        </div>
        <button
          onClick={handleRefresh}
          className="p-1 hover:bg-gray-800 rounded transition-colors"
          disabled={isRefreshing}
        >
          <RefreshCw className={`w-3.5 h-3.5 text-gray-400 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs" style={{ fontFamily: 'Hind, sans-serif' }}>
          <thead>
            <tr className="bg-gray-900/50 text-gray-400">
              <th className="text-left p-2 font-medium">ERA</th>
              <th className="text-right p-2 font-medium">INDEX</th>
              <th className="text-right p-2 font-medium">CHG</th>
              <th className="text-right p-2 font-medium">%CHG</th>
              <th className="text-center p-2 font-medium">FLOW</th>
              <th className="text-right p-2 font-medium">VOL</th>
            </tr>
          </thead>
          <tbody>
            {ASSET_CLASSES.map((asset, idx) => (
              <tr 
                key={asset.symbol} 
                className={`
                  border-b border-gray-800/50 transition-all cursor-pointer
                  bg-gradient-to-r ${getEraGradient(idx)}
                  ${pulseIndex === idx ? 'ring-1 ring-cyan-400/50' : ''}
                  ${getRarityGlow(asset.rarity)}
                  secondary-rimlight secondary-teal
                `}
              >
                <td className="p-2">
                  <Link href={`/markets?era=${asset.symbol.toLowerCase()}`}>
                    <div className="flex items-center gap-2">
                      <div className="flex flex-col">
                        <span className="text-amber-300 font-mono font-semibold">{asset.symbol}</span>
                        <span className="text-gray-500 text-[9px]">{asset.era}</span>
                      </div>
                    </div>
                  </Link>
                </td>
                <td className="text-right p-2 text-white font-mono">${asset.price.toFixed(2)}</td>
                <td className={`text-right p-2 font-mono ${getChangeColor(asset.change)}`}>
                  <span className="flex items-center justify-end gap-1">
                    {getChangeIcon(asset.change)}
                    {asset.change >= 0 ? '+' : ''}{asset.change.toFixed(2)}
                  </span>
                </td>
                <td className={`text-right p-2 font-mono ${getChangeColor(asset.changePct)}`}>
                  {asset.changePct >= 0 ? '+' : ''}{asset.changePct.toFixed(2)}%
                </td>
                <td className="text-center p-2">
                  {getMomentumIndicator(asset.momentum)}
                </td>
                <td className="text-right p-2 text-gray-300 font-mono">{formatNumber(asset.volume)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="p-2 border-t border-gray-800 bg-gray-900/30">
        <div className="flex items-center justify-between text-[10px]">
          <div className="flex items-center gap-3">
            <span className="text-amber-400">Golden leads +5.26%</span>
          </div>
          <span className="text-gray-500">{new Date().toLocaleTimeString()}</span>
        </div>
      </div>
    </Card>
  );
}
