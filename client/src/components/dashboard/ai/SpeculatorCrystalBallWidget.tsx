import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Eye, Sparkles, RefreshCw, TrendingUp, TrendingDown, Zap, AlertCircle, Star, Clock } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Prediction {
  asset: string;
  currentPrice: number;
  targetPrice: number;
  timeframe: string;
  confidence: number;
  catalyst: string;
  riskLevel: 'low' | 'medium' | 'high' | 'extreme';
  reasoning: string;
}

interface HotSpec {
  title: string;
  ticker: string;
  signal: 'buy' | 'hold' | 'sell';
  urgency: 'immediate' | 'this_week' | 'this_month';
  rationale: string;
}

interface CrystalBallData {
  predictions: Prediction[];
  hotSpecs: HotSpec[];
  marketPhase: {
    current: string;
    next: string;
    confidence: number;
    timeToTransition: string;
  };
  contrarians: Array<{
    unpopularOpinion: string;
    potentialReward: string;
    supporting: string;
  }>;
  nextBigThing: {
    character: string;
    reason: string;
    keyIssue: string;
    priceNow: number;
    potentialPeak: number;
    triggerEvent: string;
  };
  oracleStatement: string;
}

export function SpeculatorCrystalBallWidget() {
  const [activeTab, setActiveTab] = useState<'predictions' | 'hotspecs' | 'oracle'>('predictions');

  const { data, isLoading, refetch, isFetching } = useQuery<{ success: boolean; data: CrystalBallData }>({
    queryKey: ['/api/ai/speculator-crystal-ball'],
    queryFn: async () => {
      const response = await fetch('/api/ai/speculator-crystal-ball');
      if (!response.ok) throw new Error('Failed to fetch');
      return response.json();
    },
    staleTime: 180000
  });

  const ball = data?.data;

  const getRiskColor = (risk: string) => {
    const colors: Record<string, string> = {
      'low': 'bg-green-500/20 text-green-400 border-green-500/50',
      'medium': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50',
      'high': 'bg-orange-500/20 text-orange-400 border-orange-500/50',
      'extreme': 'bg-red-500/20 text-red-400 border-red-500/50'
    };
    return colors[risk] || colors['medium'];
  };

  const getSignalIcon = (signal: string) => {
    if (signal === 'buy') return <TrendingUp className="w-4 h-4 text-green-400" />;
    if (signal === 'sell') return <TrendingDown className="w-4 h-4 text-red-400" />;
    return <span className="w-4 h-4 text-yellow-400">⏸</span>;
  };

  const getUrgencyColor = (urgency: string) => {
    const colors: Record<string, string> = {
      'immediate': 'bg-red-500/30 text-red-300 animate-pulse',
      'this_week': 'bg-orange-500/30 text-orange-300',
      'this_month': 'bg-blue-500/30 text-blue-300'
    };
    return colors[urgency] || colors['this_month'];
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Eye className="w-5 h-5 text-purple-500" />
            Speculator's Crystal Ball
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <motion.div 
              className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500/30 to-indigo-500/30 flex items-center justify-center"
              animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Eye className="w-8 h-8 text-purple-400" />
            </motion.div>
            <span className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>The Oracle gazes into the market future...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-crystal-ball">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Eye className="w-5 h-5 text-purple-500" />
            Speculator's Crystal Ball
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/50 text-sm px-2 py-1">
              <Sparkles className="w-3 h-3 mr-1" />Oracle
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

        <div className="flex gap-1 mt-2">
          {(['predictions', 'hotspecs', 'oracle'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${activeTab === tab ? 'bg-purple-500/30 text-purple-300' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
              style={{ fontFamily: 'Hind, sans-serif' }}
            >
              {tab === 'predictions' ? 'Predictions' : tab === 'hotspecs' ? 'Hot Specs' : 'Oracle'}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2">
        <AnimatePresence mode="wait">
          {activeTab === 'predictions' && ball?.predictions && (
            <motion.div
              key="predictions"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-2"
            >
              {ball.predictions.map((pred, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-[#252B3C] rounded-lg p-3 border border-white/5"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{pred.asset}</h4>
                      <span className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>{pred.timeframe}</span>
                    </div>
                    <Badge className={`text-xs ${getRiskColor(pred.riskLevel)}`}>
                      {pred.riskLevel.toUpperCase()}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 mb-2">
                    <div className="flex items-center gap-1">
                      <span className="text-sm text-gray-400">${pred.currentPrice.toFixed(2)}</span>
                      <TrendingUp className="w-4 h-4 text-green-400" />
                      <span className="text-lg font-bold text-green-400">${pred.targetPrice.toFixed(2)}</span>
                    </div>
                    <Badge className="bg-white/10 text-gray-300 text-xs">
                      +{(((pred.targetPrice - pred.currentPrice) / pred.currentPrice) * 100).toFixed(0)}%
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <Zap className="w-3 h-3 text-yellow-400" />
                    <span className="text-xs text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{pred.catalyst}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500" style={{ fontFamily: 'Hind, sans-serif' }}>{pred.reasoning}</span>
                    <span className="text-xs text-purple-400">{pred.confidence}% conf</span>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}

          {activeTab === 'hotspecs' && ball?.hotSpecs && (
            <motion.div
              key="hotspecs"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {ball.hotSpecs.map((spec, i) => (
                <div key={i} className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {getSignalIcon(spec.signal)}
                      <div>
                        <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{spec.title}</h4>
                        <span className="text-xs text-gray-500">{spec.ticker}</span>
                      </div>
                    </div>
                    <Badge className={`text-xs ${getUrgencyColor(spec.urgency)}`}>
                      <Clock className="w-3 h-3 mr-1" />
                      {spec.urgency.replace('_', ' ')}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{spec.rationale}</p>
                </div>
              ))}

              {ball.nextBigThing && (
                <div className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 rounded-lg p-3 border border-purple-500/20">
                  <div className="flex items-center gap-2 mb-2">
                    <Star className="w-4 h-4 text-yellow-400" />
                    <h4 className="text-sm text-purple-300" style={{ fontFamily: 'Hind, sans-serif' }}>Next Big Thing</h4>
                  </div>
                  <h3 className="text-lg text-white font-bold mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>{ball.nextBigThing.character}</h3>
                  <p className="text-xs text-gray-300 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>{ball.nextBigThing.reason}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>{ball.nextBigThing.keyIssue}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-400">${ball.nextBigThing.priceNow.toFixed(2)}</span>
                      <TrendingUp className="w-4 h-4 text-green-400" />
                      <span className="text-lg font-bold text-green-400">${ball.nextBigThing.potentialPeak.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'oracle' && ball && (
            <motion.div
              key="oracle"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <div className="bg-gradient-to-br from-purple-500/10 via-indigo-500/10 to-violet-500/10 rounded-lg p-4 border border-purple-500/20">
                <div className="flex items-center gap-2 mb-3">
                  <Eye className="w-5 h-5 text-purple-400" />
                  <h4 className="text-sm text-purple-300" style={{ fontFamily: 'Hind, sans-serif' }}>Oracle Speaks</h4>
                </div>
                <p className="text-base text-white italic leading-relaxed" style={{ fontFamily: 'Hind, sans-serif' }}>
                  "{ball.oracleStatement}"
                </p>
              </div>

              <div className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                <h4 className="text-sm text-gray-300 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>Market Phase</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">Current:</span>
                    <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>{ball.marketPhase.current}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">Next:</span>
                    <span className="text-sm text-cyan-400" style={{ fontFamily: 'Hind, sans-serif' }}>{ball.marketPhase.next}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">Transition:</span>
                    <span className="text-sm text-yellow-400" style={{ fontFamily: 'Hind, sans-serif' }}>{ball.marketPhase.timeToTransition}</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle className="w-4 h-4 text-orange-400" />
                  <h4 className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>Contrarian Views</h4>
                </div>
                <div className="space-y-2">
                  {ball.contrarians.map((view, i) => (
                    <div key={i} className="bg-orange-500/5 rounded p-2 border border-orange-500/10">
                      <p className="text-sm text-orange-300" style={{ fontFamily: 'Hind, sans-serif' }}>{view.unpopularOpinion}</p>
                      <p className="text-xs text-gray-400 mt-1" style={{ fontFamily: 'Hind, sans-serif' }}>Reward: {view.potentialReward}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}