import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Brain, Sparkles, RefreshCw, TrendingUp, TrendingDown, Users, AlertTriangle, Gauge } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface BuyerProfile {
  type: string;
  percentage: number;
  behavior: string;
  targetAssets: string[];
  priceInfluence: 'inflationary' | 'deflationary' | 'neutral';
}

interface BehavioralPattern {
  pattern: string;
  currentStrength: number;
  exploitStrategy: string;
}

interface CollectorPsycheData {
  marketPsychology: {
    dominantEmotion: 'euphoria' | 'optimism' | 'neutral' | 'anxiety' | 'panic';
    fearGreedIndex: number;
    crowdBehavior: string;
    contrarySignal: string;
  };
  buyerProfiles: BuyerProfile[];
  behavioralPatterns: BehavioralPattern[];
  fomo: {
    currentLevel: number;
    triggers: string[];
    warning: string;
  };
  sellingPressure: {
    level: 'extreme' | 'high' | 'moderate' | 'low' | 'minimal';
    sources: string[];
    absorptionCapacity: string;
  };
  psycheInsight: string;
}

export function CollectorPsycheWidget() {
  const [activeTab, setActiveTab] = useState<'psychology' | 'profiles' | 'patterns'>('psychology');

  const { data, isLoading, refetch, isFetching } = useQuery<{ success: boolean; data: CollectorPsycheData }>({
    queryKey: ['/api/ai/collector-psyche'],
    queryFn: async () => {
      const response = await fetch('/api/ai/collector-psyche');
      if (!response.ok) throw new Error('Failed to fetch');
      return response.json();
    },
    staleTime: 180000
  });

  const psyche = data?.data;

  const getEmotionColor = (emotion: string) => {
    const colors: Record<string, string> = {
      'euphoria': 'text-green-400 bg-green-500/20',
      'optimism': 'text-cyan-400 bg-cyan-500/20',
      'neutral': 'text-yellow-400 bg-yellow-500/20',
      'anxiety': 'text-orange-400 bg-orange-500/20',
      'panic': 'text-red-400 bg-red-500/20'
    };
    return colors[emotion] || colors['neutral'];
  };

  const getFearGreedColor = (value: number) => {
    if (value >= 75) return 'from-green-500 to-emerald-400';
    if (value >= 50) return 'from-yellow-500 to-amber-400';
    if (value >= 25) return 'from-orange-500 to-red-400';
    return 'from-red-600 to-rose-500';
  };

  const getFearGreedLabel = (value: number) => {
    if (value >= 80) return 'Extreme Greed';
    if (value >= 60) return 'Greed';
    if (value >= 40) return 'Neutral';
    if (value >= 20) return 'Fear';
    return 'Extreme Fear';
  };

  const getInfluenceIcon = (influence: string) => {
    if (influence === 'inflationary') return <TrendingUp className="w-3 h-3 text-green-400" />;
    if (influence === 'deflationary') return <TrendingDown className="w-3 h-3 text-red-400" />;
    return <span className="w-3 h-3 text-yellow-400">—</span>;
  };

  const getPressureColor = (level: string) => {
    const colors: Record<string, string> = {
      'extreme': 'text-red-400',
      'high': 'text-orange-400',
      'moderate': 'text-yellow-400',
      'low': 'text-green-400',
      'minimal': 'text-cyan-400'
    };
    return colors[level] || colors['moderate'];
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Brain className="w-5 h-5 text-indigo-500" />
            Collector Psyche Matrix
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <motion.div 
              className="w-14 h-14 rounded-full bg-gradient-to-br from-indigo-500/30 to-purple-500/30 flex items-center justify-center"
              animate={{ rotate: 360 }}
              transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
            >
              <Brain className="w-7 h-7 text-indigo-400" />
            </motion.div>
            <span className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>Analyzing collector psychology...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-collector-psyche">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Brain className="w-5 h-5 text-indigo-500" />
            Collector Psyche Matrix
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-indigo-500/20 text-indigo-400 border-indigo-500/50 text-sm px-2 py-1">
              <Sparkles className="w-3 h-3 mr-1" />Behavioral AI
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
          {(['psychology', 'profiles', 'patterns'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${activeTab === tab ? 'bg-indigo-500/30 text-indigo-300' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
              style={{ fontFamily: 'Hind, sans-serif' }}
            >
              {tab === 'psychology' ? 'Psychology' : tab === 'profiles' ? 'Buyer Types' : 'Patterns'}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2">
        <AnimatePresence mode="wait">
          {activeTab === 'psychology' && psyche?.marketPsychology && (
            <motion.div
              key="psychology"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <div className="bg-[#252B3C] rounded-lg p-4 border border-white/5">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>Fear & Greed Index</h4>
                  <Badge className={`${getEmotionColor(psyche.marketPsychology.dominantEmotion)}`}>
                    {psyche.marketPsychology.dominantEmotion.toUpperCase()}
                  </Badge>
                </div>
                <div className="relative mb-2">
                  <div className="h-4 bg-gray-700 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${psyche.marketPsychology.fearGreedIndex}%` }}
                      className={`h-full rounded-full bg-gradient-to-r ${getFearGreedColor(psyche.marketPsychology.fearGreedIndex)}`}
                    />
                  </div>
                  <motion.div
                    initial={{ left: 0 }}
                    animate={{ left: `${psyche.marketPsychology.fearGreedIndex}%` }}
                    className="absolute top-0 -translate-x-1/2"
                    style={{ marginTop: '-2px' }}
                  >
                    <div className="w-5 h-5 bg-white rounded-full border-2 border-indigo-500 shadow-lg" />
                  </motion.div>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-red-400">Fear</span>
                  <span className="text-white font-bold">{psyche.marketPsychology.fearGreedIndex} - {getFearGreedLabel(psyche.marketPsychology.fearGreedIndex)}</span>
                  <span className="text-green-400">Greed</span>
                </div>
              </div>

              <div className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                <h4 className="text-sm text-gray-300 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>Crowd Behavior</h4>
                <p className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>{psyche.marketPsychology.crowdBehavior}</p>
              </div>

              <div className="bg-gradient-to-r from-indigo-500/10 to-purple-500/10 rounded-lg p-3 border border-indigo-500/20">
                <h4 className="text-sm text-indigo-300 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>Contrary Signal</h4>
                <p className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{psyche.marketPsychology.contrarySignal}</p>
              </div>

              {psyche.fomo && (
                <div className="bg-[#252B3C] rounded-lg p-3 border border-orange-500/20">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm text-orange-300 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                      <AlertTriangle className="w-4 h-4" />
                      FOMO Level
                    </h4>
                    <span className="text-lg font-bold text-orange-400">{psyche.fomo.currentLevel}%</span>
                  </div>
                  <div className="h-2 bg-gray-700 rounded-full overflow-hidden mb-2">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${psyche.fomo.currentLevel}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-yellow-500 to-orange-500"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {psyche.fomo.triggers.map((trigger, i) => (
                      <span key={i} className="text-xs px-2 py-0.5 bg-orange-500/10 text-orange-300 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {trigger}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>{psyche.fomo.warning}</p>
                </div>
              )}

              {psyche.sellingPressure && (
                <div className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>Selling Pressure</h4>
                    <span className={`font-bold ${getPressureColor(psyche.sellingPressure.level)}`}>
                      {psyche.sellingPressure.level.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>{psyche.sellingPressure.absorptionCapacity}</p>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'profiles' && psyche?.buyerProfiles && (
            <motion.div
              key="profiles"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {psyche.buyerProfiles.map((profile, i) => (
                <div key={i} className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-indigo-400" />
                      <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{profile.type}</h4>
                    </div>
                    <div className="flex items-center gap-2">
                      {getInfluenceIcon(profile.priceInfluence)}
                      <Badge className="bg-white/10 text-gray-300 text-xs">{profile.percentage}%</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-gray-400 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>{profile.behavior}</p>
                  <div className="flex flex-wrap gap-1">
                    {profile.targetAssets.map((asset, j) => (
                      <span key={j} className="text-xs px-2 py-0.5 bg-indigo-500/10 text-indigo-300 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {asset}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </motion.div>
          )}

          {activeTab === 'patterns' && psyche?.behavioralPatterns && (
            <motion.div
              key="patterns"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {psyche.behavioralPatterns.map((pattern, i) => (
                <div key={i} className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                  <div className="flex items-start justify-between mb-2">
                    <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{pattern.pattern}</h4>
                    <div className="flex items-center gap-1">
                      <Gauge className="w-4 h-4 text-indigo-400" />
                      <span className="text-sm font-bold text-indigo-400">{pattern.currentStrength}%</span>
                    </div>
                  </div>
                  <div className="h-2 bg-gray-700 rounded-full overflow-hidden mb-2">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pattern.currentStrength}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500"
                    />
                  </div>
                  <div className="bg-indigo-500/10 rounded p-2">
                    <span className="text-xs text-indigo-300" style={{ fontFamily: 'Hind, sans-serif' }}>Exploit: </span>
                    <span className="text-xs text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{pattern.exploitStrategy}</span>
                  </div>
                </div>
              ))}

              {psyche.psycheInsight && (
                <div className="bg-gradient-to-r from-indigo-500/10 to-purple-500/10 rounded-lg p-3 border border-indigo-500/20">
                  <h4 className="text-sm text-indigo-300 mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>Psyche Insight</h4>
                  <p className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{psyche.psycheInsight}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}