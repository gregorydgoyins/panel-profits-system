import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Diamond, Sparkles, Clock, TrendingUp, AlertTriangle, Shield, Target, RefreshCw, Droplets } from 'lucide-react';
import { motion } from 'framer-motion';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface LiquidityZone {
  zone: string;
  liquidity: number;
  avgDaysToSell: number;
  demandLevel: 'extreme' | 'high' | 'medium' | 'low';
  priceStability: number;
  recommendation: string;
}

interface ExitStrategy {
  scenario: string;
  timeline: string;
  expectedReturn: string;
  riskLevel: 'low' | 'medium' | 'high';
  tactics: string[];
}

interface MarketDepth {
  buyerPool: string;
  sellerPressure: string;
  spreadAnalysis: string;
}

interface LiquidityPrismData {
  liquidityZones: LiquidityZone[];
  exitStrategies: ExitStrategy[];
  marketDepth: MarketDepth;
}

export function LiquidityPrismWidget() {
  const { data, isLoading, refetch, isFetching } = useQuery<{ success: boolean; data: LiquidityPrismData }>({
    queryKey: ['/api/ai/liquidity-prism'],
    refetchInterval: 180000,
    staleTime: 120000
  });

  const prism = data?.data;
  const liquidityZones = prism?.liquidityZones || [];
  const exitStrategies = prism?.exitStrategies || [];
  const marketDepth = prism?.marketDepth;

  const getLiquidityColor = (liquidity: number) => {
    if (liquidity >= 80) return 'from-green-500 to-emerald-600';
    if (liquidity >= 60) return 'from-yellow-500 to-amber-600';
    if (liquidity >= 40) return 'from-orange-500 to-red-500';
    return 'from-red-500 to-rose-600';
  };

  const getDemandBadge = (level: string) => {
    const styles: Record<string, string> = {
      'extreme': 'bg-red-500/20 text-red-400 border-red-500/50',
      'high': 'bg-green-500/20 text-green-400 border-green-500/50',
      'medium': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50',
      'low': 'bg-gray-500/20 text-gray-400 border-gray-500/50'
    };
    return styles[level] || styles['medium'];
  };

  const getRiskIcon = (level: string) => {
    if (level === 'low') return <Shield className="w-3 h-3 text-green-400" />;
    if (level === 'medium') return <Target className="w-3 h-3 text-yellow-400" />;
    return <AlertTriangle className="w-3 h-3 text-red-400" />;
  };

  const getRiskColor = (level: string) => {
    if (level === 'low') return 'border-green-500/30 bg-green-500/5';
    if (level === 'medium') return 'border-yellow-500/30 bg-yellow-500/5';
    return 'border-red-500/30 bg-red-500/5';
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="liquidity-prism" categoryColor="#EC4899" />
            <Diamond className="w-5 h-5 text-emerald-500" />
            Rarity Liquidity Prism
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
            <span className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>AI analyzing market liquidity...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-liquidity-prism">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="liquidity-prism" categoryColor="#EC4899" />
            <Diamond className="w-5 h-5 text-emerald-500" />
            Rarity Liquidity Prism
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/50 text-sm px-2 py-1">
              <Sparkles className="w-3 h-3 mr-1" />AI Intel
            </Badge>
            <button 
              onClick={() => refetch()} 
              className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
              disabled={isFetching}
            >
              <RefreshCw className={`w-4 h-4 text-gray-400 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
        <p className="text-muted-foreground text-sm mt-1" style={{ fontFamily: 'Hind, sans-serif' }}>
          AI-powered exit strategy guidance
        </p>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2">
        <div className="space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Droplets className="w-4 h-4 text-emerald-400" />
              <span className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>Liquidity Zones</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {liquidityZones.length === 0 ? (
                <div className="col-span-2 text-center py-4 text-gray-500 text-sm" style={{ fontFamily: 'Hind, sans-serif' }}>No liquidity data</div>
              ) : liquidityZones.slice(0, 4).map((zone, i) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-[#252B3C] rounded-lg p-2.5 border border-white/5"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs text-white truncate flex-1" style={{ fontFamily: 'Hind, sans-serif' }}>{zone.zone || 'Unknown'}</span>
                    <Badge className={`text-xs ml-1 ${getDemandBadge(zone.demandLevel || 'medium')}`}>
                      {zone.demandLevel || 'medium'}
                    </Badge>
                  </div>
                  
                  <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden mb-1.5">
                    <motion.div 
                      className={`h-full bg-gradient-to-r ${getLiquidityColor(zone.liquidity || 0)}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${zone.liquidity || 0}%` }}
                      transition={{ duration: 0.8 }}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                      <Clock className="w-3 h-3 inline mr-0.5" />
                      {(zone.avgDaysToSell || 0).toFixed(0)}d avg
                    </span>
                    <span className="text-emerald-400" style={{ fontFamily: 'Hind, sans-serif' }}>{(zone.liquidity || 0).toFixed(0)}%</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-2">
              <Target className="w-4 h-4 text-blue-400" />
              <span className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>Exit Strategies</span>
            </div>
            <div className="space-y-2">
              {exitStrategies.length === 0 ? (
                <div className="text-center py-4 text-gray-500 text-sm" style={{ fontFamily: 'Hind, sans-serif' }}>No exit strategies</div>
              ) : exitStrategies.slice(0, 3).map((strategy, i) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.15 }}
                  className={`rounded-lg p-2.5 border ${getRiskColor(strategy.riskLevel || 'medium')}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      {getRiskIcon(strategy.riskLevel || 'medium')}
                      <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>{strategy.scenario || 'Strategy'}</span>
                    </div>
                    <span className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>{strategy.timeline || 'TBD'}</span>
                  </div>
                  
                  <div className="flex items-center gap-2 mb-1.5">
                    <Badge className="text-xs bg-green-500/20 text-green-400">
                      <TrendingUp className="w-3 h-3 mr-0.5" />
                      {strategy.expectedReturn || '0%'}
                    </Badge>
                  </div>
                  
                  <div className="flex flex-wrap gap-1">
                    {(strategy.tactics || []).slice(0, 2).map((tactic, j) => (
                      <span key={j} className="text-xs px-1.5 py-0.5 bg-white/5 rounded text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {tactic}
                      </span>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {marketDepth && (
            <div className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
              <div className="flex items-center gap-2 mb-2">
                <Diamond className="w-4 h-4 text-emerald-400" />
                <span className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>Market Depth Analysis</span>
              </div>
              <div className="space-y-2 text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                <p><span className="text-emerald-400">Buyers:</span> {marketDepth.buyerPool || 'N/A'}</p>
                <p><span className="text-orange-400">Sellers:</span> {marketDepth.sellerPressure || 'N/A'}</p>
                <p><span className="text-blue-400">Spreads:</span> {marketDepth.spreadAnalysis || 'N/A'}</p>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
