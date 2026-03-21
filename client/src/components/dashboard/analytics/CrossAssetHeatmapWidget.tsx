import { useState, useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { Grid3X3, RefreshCw, Flame, Snowflake } from 'lucide-react';
import { Link } from 'wouter';

interface GradeCell {
  grade: string;
  label: string;
  changePct: number;
  volume: number;
  trend: 'hot' | 'cold' | 'neutral';
}

const GRADE_HEATMAP: GradeCell[] = [
  { grade: '10.0', label: 'Gem Mint', changePct: 8.2, volume: 127, trend: 'hot' },
  { grade: '9.9', label: 'Mint+', changePct: 5.4, volume: 342, trend: 'hot' },
  { grade: '9.8', label: 'Near Mint/Mint', changePct: 4.1, volume: 1893, trend: 'hot' },
  { grade: '9.6', label: 'Near Mint+', changePct: 2.8, volume: 2456, trend: 'neutral' },
  { grade: '9.4', label: 'Near Mint', changePct: 1.2, volume: 3201, trend: 'neutral' },
  { grade: '9.2', label: 'Near Mint-', changePct: 0.4, volume: 2891, trend: 'neutral' },
  { grade: '9.0', label: 'VF/NM', changePct: -0.3, volume: 3456, trend: 'neutral' },
  { grade: '8.5', label: 'Very Fine+', changePct: -0.8, volume: 2134, trend: 'neutral' },
  { grade: '8.0', label: 'Very Fine', changePct: -1.2, volume: 1897, trend: 'cold' },
  { grade: '7.5', label: 'VF-', changePct: -1.8, volume: 1234, trend: 'cold' },
  { grade: '7.0', label: 'Fine/VF', changePct: -2.4, volume: 987, trend: 'cold' },
  { grade: '6.5', label: 'Fine+', changePct: -2.1, volume: 756, trend: 'cold' },
  { grade: '6.0', label: 'Fine', changePct: -1.5, volume: 543, trend: 'cold' },
  { grade: '5.5', label: 'Fine-', changePct: -0.9, volume: 432, trend: 'neutral' },
  { grade: '5.0', label: 'VG/F', changePct: 0.2, volume: 321, trend: 'neutral' },
  { grade: '4.0', label: 'Very Good', changePct: 1.8, volume: 234, trend: 'neutral' },
  { grade: '3.0', label: 'Good/VG', changePct: 3.2, volume: 156, trend: 'hot' },
  { grade: '2.0', label: 'Good', changePct: 4.5, volume: 89, trend: 'hot' },
  { grade: '1.0', label: 'Fair/Good', changePct: 6.8, volume: 45, trend: 'hot' },
  { grade: '0.5', label: 'Poor', changePct: 12.3, volume: 12, trend: 'hot' },
];

export function CrossAssetHeatmapWidget() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hoveredGrade, setHoveredGrade] = useState<GradeCell | null>(null);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const getHeatColor = (changePct: number, trend: string) => {
    if (changePct >= 8) return 'bg-gradient-to-br from-amber-500 to-orange-600';
    if (changePct >= 5) return 'bg-gradient-to-br from-green-500 to-emerald-600';
    if (changePct >= 2) return 'bg-green-600/80';
    if (changePct >= 0.5) return 'bg-green-700/60';
    if (changePct >= 0) return 'bg-gray-700';
    if (changePct >= -0.5) return 'bg-gray-700';
    if (changePct >= -2) return 'bg-blue-700/60';
    if (changePct >= -5) return 'bg-blue-600/80';
    return 'bg-gradient-to-br from-blue-500 to-cyan-600';
  };

  const getCellSize = (volume: number) => {
    if (volume >= 3000) return 'min-w-[60px] h-14';
    if (volume >= 2000) return 'min-w-[55px] h-12';
    if (volume >= 1000) return 'min-w-[50px] h-11';
    return 'min-w-[45px] h-10';
  };

  const stats = useMemo(() => {
    const hot = GRADE_HEATMAP.filter(g => g.trend === 'hot').length;
    const cold = GRADE_HEATMAP.filter(g => g.trend === 'cold').length;
    const avgChange = GRADE_HEATMAP.reduce((a, b) => a + b.changePct, 0) / GRADE_HEATMAP.length;
    return { hot, cold, avgChange };
  }, []);

  return (
    <Card className="h-full bg-[#0d1117] border border-gray-800 overflow-hidden magenta-rimlight-hover" data-category="analytics">
      <div className="p-3 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Grid3X3 className="w-4 h-4 text-cyan-500" />
          <span className="text-sm font-semibold text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            Grade Spectrum Heatmap
          </span>
        </div>
        <button
          onClick={handleRefresh}
          className="p-1 hover:bg-gray-800 rounded transition-colors"
          disabled={isRefreshing}
        >
          <RefreshCw className={`w-3.5 h-3.5 text-gray-400 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="p-2">
        <div className="flex items-center justify-center gap-4 mb-2 text-[10px]">
          <div className="flex items-center gap-1 text-orange-400">
            <Flame className="w-3 h-3" />
            <span>HOT: {stats.hot}</span>
          </div>
          <div className="flex items-center gap-1 text-cyan-400">
            <Snowflake className="w-3 h-3" />
            <span>COLD: {stats.cold}</span>
          </div>
        </div>
      </div>

      <div className="px-3 pb-2 overflow-auto" style={{ maxHeight: 'calc(100% - 130px)' }}>
        <div className="flex flex-wrap gap-1 justify-center">
          {GRADE_HEATMAP.map(cell => (
            <Link key={cell.grade} href={`/markets?grade=${cell.grade}`}>
              <div
                onMouseEnter={() => setHoveredGrade(cell)}
                onMouseLeave={() => setHoveredGrade(null)}
                className={`
                  ${getHeatColor(cell.changePct, cell.trend)} 
                  ${getCellSize(cell.volume)}
                  p-1.5 rounded-md text-center cursor-pointer
                  hover:ring-2 hover:ring-white/30 hover:scale-105
                  transition-all duration-200 flex flex-col justify-center
                  secondary-rimlight secondary-teal
                  ${cell.trend === 'hot' ? 'animate-pulse' : ''}
                `}
                title={`${cell.label}: ${cell.changePct >= 0 ? '+' : ''}${cell.changePct.toFixed(1)}%`}
              >
                <div className="text-[11px] font-bold text-white/95 drop-shadow-sm">{cell.grade}</div>
                <div className="text-[8px] text-white/70">
                  {cell.changePct >= 0 ? '+' : ''}{cell.changePct.toFixed(1)}%
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {hoveredGrade && (
        <div className="mx-3 mb-2 p-2 bg-gray-900/80 rounded-lg border border-gray-700 backdrop-blur-sm">
          <div className="flex items-center justify-between text-xs">
            <div>
              <span className="text-cyan-400 font-mono font-bold">{hoveredGrade.grade}</span>
              <span className="text-gray-400 ml-2">{hoveredGrade.label}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className={`font-mono ${hoveredGrade.changePct >= 0 ? 'text-green-400' : 'text-blue-400'}`}>
                {hoveredGrade.changePct >= 0 ? '+' : ''}{hoveredGrade.changePct.toFixed(2)}%
              </span>
              <span className="text-gray-500">{hoveredGrade.volume.toLocaleString()} trades</span>
            </div>
          </div>
        </div>
      )}

      <div className="p-2 border-t border-gray-800 bg-gray-900/30">
        <div className="flex items-center justify-center gap-4 text-[9px] text-gray-500">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-gradient-to-br from-blue-500 to-cyan-600"></div>
            <span>Cooling</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-gray-700"></div>
            <span>Stable</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-gradient-to-br from-amber-500 to-orange-600"></div>
            <span>Heating</span>
          </div>
        </div>
      </div>
    </Card>
  );
}
