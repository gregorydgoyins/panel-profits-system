import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Percent, RefreshCw, TrendingUp, Clock, BookOpen, Gem, Award } from 'lucide-react';
import { Link } from 'wouter';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface CollectorYieldData {
  symbol: string;
  name: string;
  type: 'grail' | 'key' | 'spec' | 'flip';
  annualizedReturn: number;
  holdingPeriod: string;
  appreciationRate: number;
  liquidityScore: number;
  riskAdjustedYield: number;
}

const COLLECTOR_YIELDS: CollectorYieldData[] = [
  { symbol: 'AF15', name: 'Amazing Fantasy #15', type: 'grail', annualizedReturn: 18.5, holdingPeriod: '10+ yrs', appreciationRate: 22.4, liquidityScore: 95, riskAdjustedYield: 15.2 },
  { symbol: 'AC1', name: 'Action Comics #1', type: 'grail', annualizedReturn: 24.2, holdingPeriod: '10+ yrs', appreciationRate: 28.1, liquidityScore: 98, riskAdjustedYield: 19.8 },
  { symbol: 'DTC27', name: 'Detective Comics #27', type: 'grail', annualizedReturn: 21.3, holdingPeriod: '10+ yrs', appreciationRate: 25.6, liquidityScore: 97, riskAdjustedYield: 17.4 },
  { symbol: 'IH181', name: 'Incredible Hulk #181', type: 'key', annualizedReturn: 14.8, holdingPeriod: '5-10 yrs', appreciationRate: 16.2, liquidityScore: 88, riskAdjustedYield: 12.1 },
  { symbol: 'GSX1', name: 'Giant-Size X-Men #1', type: 'key', annualizedReturn: 12.4, holdingPeriod: '5-10 yrs', appreciationRate: 14.8, liquidityScore: 85, riskAdjustedYield: 10.2 },
  { symbol: 'NM98', name: 'New Mutants #98', type: 'spec', annualizedReturn: 28.5, holdingPeriod: '1-3 yrs', appreciationRate: 35.2, liquidityScore: 72, riskAdjustedYield: 18.4 },
  { symbol: 'EDGE1', name: 'Edge of Spider-Verse #2', type: 'spec', annualizedReturn: 45.2, holdingPeriod: '1-3 yrs', appreciationRate: 68.4, liquidityScore: 65, riskAdjustedYield: 22.6 },
  { symbol: 'VENOM1', name: 'Venom: Lethal Protector #1', type: 'flip', annualizedReturn: 8.5, holdingPeriod: '<1 yr', appreciationRate: 12.4, liquidityScore: 82, riskAdjustedYield: 6.8 },
];

const getTypeConfig = (type: string) => {
  switch (type) {
    case 'grail':
      return { icon: Gem, color: 'text-amber-400', bg: 'bg-amber-500/20', label: 'GRAIL', desc: 'Blue-chip, generational hold' };
    case 'key':
      return { icon: Award, color: 'text-purple-400', bg: 'bg-purple-500/20', label: 'KEY', desc: 'Major first appearances' };
    case 'spec':
      return { icon: TrendingUp, color: 'text-green-400', bg: 'bg-green-500/20', label: 'SPEC', desc: 'High volatility, media catalyst' };
    case 'flip':
      return { icon: Clock, color: 'text-cyan-400', bg: 'bg-cyan-500/20', label: 'FLIP', desc: 'Quick turnaround trades' };
    default:
      return { icon: BookOpen, color: 'text-gray-400', bg: 'bg-gray-500/20', label: 'OTHER', desc: '' };
  }
};

export function YieldCarryWidget() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'grail' | 'key' | 'spec' | 'flip'>('grail');
  const [animatedYield, setAnimatedYield] = useState(0);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const filteredData = COLLECTOR_YIELDS.filter(item => item.type === activeTab);
  const avgYield = filteredData.reduce((a, b) => a + b.annualizedReturn, 0) / filteredData.length;

  useEffect(() => {
    let current = 0;
    const target = avgYield;
    const step = target / 30;
    const timer = setInterval(() => {
      current += step;
      if (current >= target) {
        setAnimatedYield(target);
        clearInterval(timer);
      } else {
        setAnimatedYield(current);
      }
    }, 30);
    return () => clearInterval(timer);
  }, [activeTab, avgYield]);

  const getLiquidityBar = (score: number) => {
    const color = score >= 90 ? 'from-green-500 to-emerald-400' : score >= 75 ? 'from-amber-500 to-yellow-400' : 'from-red-500 to-orange-400';
    return (
      <div className="w-full bg-gray-800 rounded-full h-1.5 overflow-hidden">
        <div 
          className={`h-full rounded-full bg-gradient-to-r ${color} transition-all duration-500`} 
          style={{ width: `${score}%` }}
        />
      </div>
    );
  };

  return (
    <Card className="h-full bg-[#0d1117] border border-gray-800 overflow-hidden magenta-rimlight-hover" data-category="analytics">
      <div className="p-3 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <WidgetInfoButton widgetId="yield-carry" categoryColor="#6366F1" />
          <Percent className="w-4 h-4 text-blue-500" />
          <span className="text-sm font-semibold text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            Collector Yield Curves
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

      <div className="flex border-b border-gray-800">
        {(['grail', 'key', 'spec', 'flip'] as const).map(tab => {
          const config = getTypeConfig(tab);
          const Icon = config.icon;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === tab 
                  ? `${config.bg} ${config.color} border-b-2 border-current` 
                  : 'text-gray-500 hover:text-gray-300'
              }`}
              style={{ fontFamily: 'Hind, sans-serif' }}
            >
              <Icon className="w-3 h-3" />
              {config.label}
            </button>
          );
        })}
      </div>

      <div className="p-3">
        <div className={`flex items-center justify-between p-3 rounded-lg ${getTypeConfig(activeTab).bg} border border-${activeTab === 'grail' ? 'amber' : activeTab === 'key' ? 'purple' : activeTab === 'spec' ? 'green' : 'cyan'}-500/30`}>
          <div>
            <div className="text-[10px] text-gray-400 uppercase tracking-wide">Avg Annualized Return</div>
            <div className={`text-2xl font-bold ${getTypeConfig(activeTab).color}`}>
              {animatedYield.toFixed(1)}%
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-gray-400">{getTypeConfig(activeTab).desc}</div>
            <div className="text-xs text-gray-500">Hold: {filteredData[0]?.holdingPeriod}</div>
          </div>
        </div>
      </div>

      <div className="px-3 pb-3 space-y-2 overflow-y-auto" style={{ maxHeight: 'calc(100% - 180px)' }}>
        {filteredData.map((item, idx) => {
          const config = getTypeConfig(item.type);
          return (
            <Link key={item.symbol} href={`/comics?search=${encodeURIComponent(item.name)}`}>
              <div 
                className="p-2.5 rounded-lg bg-gray-900/40 transition-colors border border-gray-800/50 cursor-pointer secondary-rimlight secondary-teal"
              >
              <div className="flex items-center justify-between mb-2">
                <div>
                  <span className={`font-mono text-xs ${config.color}`}>{item.symbol}</span>
                  <span className="text-gray-500 text-[10px] ml-2">{item.name}</span>
                </div>
                <div className="text-green-400 font-mono text-sm font-semibold">
                  +{item.annualizedReturn.toFixed(1)}%
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-2 text-[10px] mb-2">
                <div>
                  <div className="text-gray-500">Appreciation</div>
                  <div className="font-mono text-green-400">+{item.appreciationRate.toFixed(1)}%</div>
                </div>
                <div>
                  <div className="text-gray-500">Risk-Adj.</div>
                  <div className="font-mono text-amber-400">{item.riskAdjustedYield.toFixed(1)}%</div>
                </div>
                <div>
                  <div className="text-gray-500">Liquidity</div>
                  <div className="font-mono text-gray-300">{item.liquidityScore}%</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[9px] text-gray-500">Exit Ease</span>
                <div className="flex-1">{getLiquidityBar(item.liquidityScore)}</div>
              </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="p-2 border-t border-gray-800 bg-gray-900/30">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>{filteredData.length} assets tracked</span>
          <span>10-year compound basis</span>
        </div>
      </div>
    </Card>
  );
}
