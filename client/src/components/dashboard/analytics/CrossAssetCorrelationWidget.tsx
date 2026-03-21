import { useState, useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { GitBranch, RefreshCw, Zap, TrendingUp, TrendingDown } from 'lucide-react';
import { Link } from 'wouter';

const PUBLISHERS = ['Marvel', 'DC', 'Image', 'Dark Horse', 'IDW', 'Valiant'];
const PUBLISHER_SYMBOLS: Record<string, string> = {
  'Marvel': 'MRV',
  'DC': 'DC',
  'Image': 'IMG',
  'Dark Horse': 'DH',
  'IDW': 'IDW',
  'Valiant': 'VLT'
};

const PUBLISHER_COLORS: Record<string, string> = {
  'Marvel': '#ef4444',
  'DC': '#3b82f6',
  'Image': '#8b5cf6',
  'Dark Horse': '#10b981',
  'IDW': '#f59e0b',
  'Valiant': '#ec4899'
};

const CORRELATION_MATRIX: Record<string, Record<string, number>> = {
  'Marvel': { 'Marvel': 1.00, 'DC': 0.85, 'Image': 0.42, 'Dark Horse': -0.35, 'IDW': 0.28, 'Valiant': 0.55 },
  'DC': { 'Marvel': 0.85, 'DC': 1.00, 'Image': 0.38, 'Dark Horse': -0.42, 'IDW': 0.25, 'Valiant': 0.48 },
  'Image': { 'Marvel': 0.42, 'DC': 0.38, 'Image': 1.00, 'Dark Horse': 0.68, 'IDW': -0.45, 'Valiant': 0.72 },
  'Dark Horse': { 'Marvel': -0.35, 'DC': -0.42, 'Image': 0.68, 'Dark Horse': 1.00, 'IDW': 0.58, 'Valiant': 0.62 },
  'IDW': { 'Marvel': 0.28, 'DC': 0.25, 'Image': -0.45, 'Dark Horse': 0.58, 'IDW': 1.00, 'Valiant': 0.52 },
  'Valiant': { 'Marvel': 0.55, 'DC': 0.48, 'Image': 0.72, 'Dark Horse': 0.62, 'IDW': 0.52, 'Valiant': 1.00 },
};

interface CorrelationInsight {
  pair: string;
  correlation: number;
  type: 'high' | 'low' | 'inverse';
  insight: string;
}


export function CrossAssetCorrelationWidget() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hoveredCell, setHoveredCell] = useState<{ row: string; col: string } | null>(null);
  const [showInsights, setShowInsights] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const insights = useMemo<CorrelationInsight[]>(() => {
    const pairs: CorrelationInsight[] = [];
    PUBLISHERS.forEach((pub1, i) => {
      PUBLISHERS.slice(i + 1).forEach(pub2 => {
        const corr = CORRELATION_MATRIX[pub1][pub2];
        if (corr >= 0.7) {
          pairs.push({
            pair: `${PUBLISHER_SYMBOLS[pub1]}/${PUBLISHER_SYMBOLS[pub2]}`,
            correlation: corr,
            type: 'high',
            insight: 'Move together - diversification limited'
          });
        } else if (corr <= -0.3) {
          pairs.push({
            pair: `${PUBLISHER_SYMBOLS[pub1]}/${PUBLISHER_SYMBOLS[pub2]}`,
            correlation: corr,
            type: 'inverse',
            insight: 'Inverse relationship - hedge opportunity'
          });
        } else if (corr <= 0.3 && corr > -0.3) {
          pairs.push({
            pair: `${PUBLISHER_SYMBOLS[pub1]}/${PUBLISHER_SYMBOLS[pub2]}`,
            correlation: corr,
            type: 'low',
            insight: 'Low correlation - good diversification'
          });
        }
      });
    });
    return pairs.sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));
  }, []);

  const getCorrelationColor = (corr: number, isHovered: boolean) => {
    const baseOpacity = isHovered ? '1' : '0.85';
    if (corr >= 0.8) return `rgba(34, 197, 94, ${baseOpacity})`;
    if (corr >= 0.6) return `rgba(74, 222, 128, ${baseOpacity})`;
    if (corr >= 0.4) return `rgba(134, 239, 172, ${baseOpacity})`;
    if (corr >= 0.2) return `rgba(209, 213, 219, ${baseOpacity})`;
    if (corr >= 0) return `rgba(156, 163, 175, ${baseOpacity})`;
    if (corr >= -0.3) return `rgba(147, 197, 253, ${baseOpacity})`;
    if (corr >= -0.5) return `rgba(96, 165, 250, ${baseOpacity})`;
    if (corr >= -0.7) return `rgba(59, 130, 246, ${baseOpacity})`;
    return `rgba(239, 68, 68, ${baseOpacity})`;
  };

  const getCellGlow = (corr: number) => {
    if (corr >= 0.8) return 'shadow-[0_0_8px_rgba(34,197,94,0.4)]';
    if (corr <= 0.3 && corr > 0) return 'shadow-[0_0_6px_rgba(59,130,246,0.3)]';
    return '';
  };

  return (
    <Card className="h-full bg-[#0d1117] border border-gray-800 overflow-hidden magenta-rimlight-hover" data-category="analytics">
      <div className="p-3 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-pink-500" />
          <span className="text-sm font-semibold text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            Publisher Correlation Matrix
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowInsights(!showInsights)}
            className={`p-1 rounded transition-colors ${showInsights ? 'bg-pink-500/20 text-pink-400' : 'hover:bg-gray-800 text-gray-400'}`}
          >
            <Zap className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleRefresh}
            className="p-1 hover:bg-gray-800 rounded transition-colors"
            disabled={isRefreshing}
          >
            <RefreshCw className={`w-3.5 h-3.5 text-gray-400 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="p-3 overflow-auto" style={{ maxHeight: showInsights ? '55%' : 'calc(100% - 100px)' }}>
        <div className="min-w-fit">
          <table className="w-full text-xs" style={{ fontFamily: 'Hind, sans-serif' }}>
            <thead>
              <tr>
                <th className="p-1 text-gray-500 text-[10px]"></th>
                {PUBLISHERS.map(pub => (
                  <th 
                    key={pub} 
                    className="p-1 text-[10px] text-center font-mono"
                    style={{ color: PUBLISHER_COLORS[pub] }}
                    title={pub}
                  >
                    {PUBLISHER_SYMBOLS[pub]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PUBLISHERS.map(rowPub => (
                <tr key={rowPub}>
                  <td 
                    className="p-1 text-[10px] text-right pr-2 font-mono"
                    style={{ color: PUBLISHER_COLORS[rowPub] }}
                    title={rowPub}
                  >
                    {PUBLISHER_SYMBOLS[rowPub]}
                  </td>
                  {PUBLISHERS.map(colPub => {
                    const corr = CORRELATION_MATRIX[rowPub][colPub];
                    const isHovered = hoveredCell?.row === rowPub && hoveredCell?.col === colPub;
                    const isDiagonal = rowPub === colPub;
                    
                    return (
                      <td 
                        key={colPub}
                        className="p-0.5"
                        onMouseEnter={() => setHoveredCell({ row: rowPub, col: colPub })}
                        onMouseLeave={() => setHoveredCell(null)}
                      >
                        <Link href={`/publishers?compare=${encodeURIComponent(rowPub)}&with=${encodeURIComponent(colPub)}`}>
                          <div 
                            className={`
                              w-10 h-10 flex items-center justify-center rounded text-[10px] font-mono font-medium
                              ${isDiagonal ? 'ring-1 ring-white/30' : ''}
                              ${isHovered ? 'ring-2 ring-white scale-110 z-10' : ''}
                              ${getCellGlow(corr)}
                              transition-all cursor-pointer secondary-rimlight secondary-teal
                            `}
                            style={{ 
                              backgroundColor: getCorrelationColor(corr, isHovered),
                              color: corr >= 0.5 ? '#1f2937' : '#e5e7eb'
                            }}
                            title={`${rowPub} vs ${colPub}: ${corr.toFixed(2)}`}
                          >
                            {corr.toFixed(2)}
                          </div>
                        </Link>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {hoveredCell && !showInsights && (
          <div className="mt-3 p-2 bg-gray-900/80 rounded-lg border border-gray-700 backdrop-blur-sm">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: PUBLISHER_COLORS[hoveredCell.row] }} />
                <span style={{ color: PUBLISHER_COLORS[hoveredCell.row] }}>{hoveredCell.row}</span>
                <span className="text-gray-500">×</span>
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: PUBLISHER_COLORS[hoveredCell.col] }} />
                <span style={{ color: PUBLISHER_COLORS[hoveredCell.col] }}>{hoveredCell.col}</span>
              </div>
              <span className={`font-mono font-bold ${CORRELATION_MATRIX[hoveredCell.row][hoveredCell.col] >= 0.5 ? 'text-green-400' : 'text-blue-400'}`}>
                ρ = {CORRELATION_MATRIX[hoveredCell.row][hoveredCell.col].toFixed(2)}
              </span>
            </div>
          </div>
        )}
      </div>

      {showInsights && (
        <div className="px-3 pb-2 space-y-1.5 overflow-y-auto" style={{ maxHeight: '35%' }}>
          <div className="text-[9px] text-gray-500 uppercase tracking-wide mb-1">Diversification Insights</div>
          {insights.slice(0, 5).map((insight, idx) => {
            const getInsightStyle = (type: string) => {
              if (type === 'high') return { bg: 'bg-green-500/10 border-green-500/30', color: 'text-green-400', icon: TrendingUp };
              if (type === 'inverse') return { bg: 'bg-red-500/10 border-red-500/30', color: 'text-red-400', icon: TrendingDown };
              return { bg: 'bg-blue-500/10 border-blue-500/30', color: 'text-blue-400', icon: GitBranch };
            };
            const style = getInsightStyle(insight.type);
            const Icon = style.icon;
            
            const [pub1, pub2] = insight.pair.split('/');
            return (
              <Link key={idx} href={`/publishers?compare=${encodeURIComponent(pub1)}&with=${encodeURIComponent(pub2)}`}>
                <div 
                  className={`p-2 rounded-lg flex items-center justify-between ${style.bg} border cursor-pointer secondary-rimlight secondary-teal`}
                >
                  <div className="flex items-center gap-2">
                    <Icon className={`w-3 h-3 ${style.color}`} />
                    <span className={`text-[10px] font-mono ${style.color}`}>
                      {insight.pair}
                    </span>
                    <span className="text-[9px] text-gray-500">{insight.insight}</span>
                  </div>
                  <span className={`text-[10px] font-mono ${style.color}`}>
                    {insight.correlation.toFixed(2)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <div className="p-2 border-t border-gray-800 bg-gray-900/30">
        <div className="flex items-center justify-center gap-4 text-[9px] text-gray-500">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(156,163,175,0.8)' }}></div>
            <span>Low</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(134,239,172,0.8)' }}></div>
            <span>Med</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: 'rgba(34,197,94,0.8)' }}></div>
            <span>High</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
