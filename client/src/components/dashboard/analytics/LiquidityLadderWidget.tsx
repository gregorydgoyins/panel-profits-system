import { useState, useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { Layers, RefreshCw, ArrowUpDown, Users, Clock, Droplets } from 'lucide-react';
import { Link } from 'wouter';

interface MarketDepthData {
  title: string;
  symbol: string;
  era: string;
  bidDepth: number;
  askDepth: number;
  spread: number;
  avgHoldTime: string;
  activeCollectors: number;
  exitWindow: 'instant' | 'days' | 'weeks' | 'months';
  liquidityScore: number;
}

const MARKET_DEPTH: MarketDepthData[] = [
  { title: 'Amazing Spider-Man #300', symbol: 'ASM300', era: 'Copper', bidDepth: 245000, askDepth: 312000, spread: 2.8, avgHoldTime: '18 mo', activeCollectors: 1247, exitWindow: 'instant', liquidityScore: 95 },
  { title: 'Batman #423', symbol: 'BAT423', era: 'Modern', bidDepth: 89000, askDepth: 124000, spread: 4.2, avgHoldTime: '8 mo', activeCollectors: 892, exitWindow: 'days', liquidityScore: 82 },
  { title: 'X-Men #1 (1991)', symbol: 'XM1-91', era: 'Modern', bidDepth: 156000, askDepth: 178000, spread: 1.5, avgHoldTime: '6 mo', activeCollectors: 2341, exitWindow: 'instant', liquidityScore: 91 },
  { title: 'Spawn #1', symbol: 'SPN1', era: 'Modern', bidDepth: 78000, askDepth: 95000, spread: 3.8, avgHoldTime: '12 mo', activeCollectors: 654, exitWindow: 'days', liquidityScore: 76 },
  { title: 'Walking Dead #1', symbol: 'TWD1', era: 'Modern', bidDepth: 187000, askDepth: 215000, spread: 2.1, avgHoldTime: '24 mo', activeCollectors: 1123, exitWindow: 'days', liquidityScore: 88 },
  { title: 'Saga #1', symbol: 'SGA1', era: 'Contemporary', bidDepth: 45000, askDepth: 62000, spread: 6.5, avgHoldTime: '36 mo', activeCollectors: 432, exitWindow: 'weeks', liquidityScore: 65 },
  { title: 'Action Comics #1 (Reprint)', symbol: 'AC1-R', era: 'Modern', bidDepth: 23000, askDepth: 35000, spread: 8.2, avgHoldTime: '48 mo', activeCollectors: 234, exitWindow: 'months', liquidityScore: 48 },
];

export function LiquidityLadderWidget() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [sortBy, setSortBy] = useState<'score' | 'depth' | 'spread'>('score');

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const formatNumber = (num: number) => {
    if (num >= 1000000) return `$${(num / 1000000).toFixed(2)}M`;
    if (num >= 1000) return `$${(num / 1000).toFixed(0)}K`;
    return `$${num.toFixed(0)}`;
  };

  const getExitConfig = (window: string) => {
    switch (window) {
      case 'instant': return { color: 'text-green-400', bg: 'bg-green-500/20', icon: '⚡' };
      case 'days': return { color: 'text-amber-400', bg: 'bg-amber-500/20', icon: '📅' };
      case 'weeks': return { color: 'text-orange-400', bg: 'bg-orange-500/20', icon: '📆' };
      case 'months': return { color: 'text-red-400', bg: 'bg-red-500/20', icon: '⏳' };
      default: return { color: 'text-gray-400', bg: 'bg-gray-500/20', icon: '?' };
    }
  };

  const getLiquidityWaterfall = (score: number) => {
    const drops = 5;
    const filled = Math.round((score / 100) * drops);
    return (
      <div className="flex gap-0.5 items-end">
        {Array.from({ length: drops }).map((_, i) => (
          <div
            key={i}
            className={`w-2 rounded-t transition-all ${
              i < filled 
                ? `bg-gradient-to-t from-cyan-600 to-cyan-400`
                : 'bg-gray-700'
            }`}
            style={{ height: `${8 + (i * 3)}px` }}
          />
        ))}
      </div>
    );
  };

  const getDepthImbalance = (bid: number, ask: number) => {
    const ratio = bid / ask;
    if (ratio > 1.1) return { text: 'BUY PRESSURE', color: 'text-green-400' };
    if (ratio < 0.9) return { text: 'SELL PRESSURE', color: 'text-red-400' };
    return { text: 'BALANCED', color: 'text-gray-400' };
  };

  const sortedData = useMemo(() => {
    return [...MARKET_DEPTH].sort((a, b) => {
      if (sortBy === 'score') return b.liquidityScore - a.liquidityScore;
      if (sortBy === 'depth') return (b.bidDepth + b.askDepth) - (a.bidDepth + a.askDepth);
      return a.spread - b.spread;
    });
  }, [sortBy]);

  const totalDepth = MARKET_DEPTH.reduce((a, b) => a + b.bidDepth + b.askDepth, 0);
  const avgScore = MARKET_DEPTH.reduce((a, b) => a + b.liquidityScore, 0) / MARKET_DEPTH.length;

  return (
    <Card className="h-full bg-[#0d1117] border border-gray-800 overflow-hidden magenta-rimlight-hover" data-category="trading">
      <div className="p-3 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Droplets className="w-4 h-4 text-cyan-500" />
          <span className="text-sm font-semibold text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            Market Depth Ladder
          </span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="text-[10px] bg-gray-800 border border-gray-700 rounded px-1.5 py-0.5 text-gray-300"
          >
            <option value="score">Liquidity</option>
            <option value="depth">Depth</option>
            <option value="spread">Spread</option>
          </select>
          <button
            onClick={handleRefresh}
            className="p-1 hover:bg-gray-800 rounded transition-colors"
            disabled={isRefreshing}
          >
            <RefreshCw className={`w-3.5 h-3.5 text-gray-400 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-3">
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="bg-gray-900/50 rounded-lg p-2 border border-gray-800">
            <div className="text-[10px] text-gray-500">Total Market Depth</div>
            <div className="text-lg font-bold text-cyan-400">{formatNumber(totalDepth)}</div>
          </div>
          <div className="bg-gray-900/50 rounded-lg p-2 border border-gray-800">
            <div className="text-[10px] text-gray-500">Avg Liquidity Score</div>
            <div className="text-lg font-bold text-green-400">{avgScore.toFixed(0)}%</div>
          </div>
        </div>
      </div>

      <div className="px-3 pb-3 space-y-2 overflow-y-auto" style={{ maxHeight: 'calc(100% - 180px)' }}>
        {sortedData.map((item, idx) => {
          const exitConfig = getExitConfig(item.exitWindow);
          const imbalance = getDepthImbalance(item.bidDepth, item.askDepth);
          
          return (
            <Link key={item.symbol} href={`/comics?search=${encodeURIComponent(item.title)}`}>
              <div 
                className="p-2.5 rounded-lg bg-gray-900/40 transition-colors border border-gray-800/50 cursor-pointer secondary-rimlight secondary-teal"
              >
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-cyan-400 font-mono text-xs">{item.symbol}</span>
                    <span className="text-gray-500 text-[9px] bg-gray-800 px-1 rounded">{item.era}</span>
                  </div>
                  <div className="text-[10px] text-gray-400 mt-0.5">{item.title}</div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {getLiquidityWaterfall(item.liquidityScore)}
                  <span className="text-[9px] text-gray-500">{item.liquidityScore}%</span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-[10px]">
                <div>
                  <div className="text-gray-500 flex items-center gap-1">
                    <span className="text-green-400">BID</span>
                  </div>
                  <div className="font-mono text-green-400">{formatNumber(item.bidDepth)}</div>
                </div>
                <div>
                  <div className="text-gray-500 flex items-center gap-1">
                    <span className="text-red-400">ASK</span>
                  </div>
                  <div className="font-mono text-red-400">{formatNumber(item.askDepth)}</div>
                </div>
                <div>
                  <div className="text-gray-500">Spread</div>
                  <div className="font-mono text-amber-400">{item.spread.toFixed(1)}%</div>
                </div>
                <div>
                  <div className="text-gray-500">Exit</div>
                  <div className={`font-mono ${exitConfig.color} flex items-center gap-0.5`}>
                    <span>{exitConfig.icon}</span>
                    <span className="capitalize">{item.exitWindow}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-800/50">
                <div className="flex items-center gap-2 text-[9px]">
                  <Users className="w-3 h-3 text-gray-500" />
                  <span className="text-gray-400">{item.activeCollectors.toLocaleString()} collectors</span>
                </div>
                <span className={`text-[9px] ${imbalance.color}`}>{imbalance.text}</span>
              </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="p-2 border-t border-gray-800 bg-gray-900/30">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>{MARKET_DEPTH.length} assets tracked</span>
          <span>Real-time orderbook</span>
        </div>
      </div>
    </Card>
  );
}
