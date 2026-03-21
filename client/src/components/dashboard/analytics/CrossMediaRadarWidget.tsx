import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Radio, Sparkles, RefreshCw, Film, Tv, Gamepad2, Headphones, TrendingUp, Clock, Zap } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface MediaImpact {
  project: string;
  medium: 'movie' | 'tv' | 'animation' | 'game' | 'podcast';
  status: 'released' | 'production' | 'announced' | 'rumored';
  releaseWindow: string;
  affectedComics: Array<{ title: string; currentPrice: number; projectedImpact: number }>;
  confidence: number;
}

interface AdaptationPipeline {
  property: string;
  stage: 'option' | 'development' | 'pre-production' | 'filming' | 'post';
  keyComic: string;
  buyWindow: 'closing' | 'open' | 'passed';
}

interface CrossMediaData {
  mediaImpact: MediaImpact[];
  studioActivity: {
    marvel: { focus: string; nextBigBet: string };
    dc: { focus: string; nextBigBet: string };
    sony: { focus: string; nextBigBet: string };
    other: Array<{ studio: string; project: string }>;
  };
  adaptationPipeline: AdaptationPipeline[];
  streamingWatch: {
    trending: string[];
    declining: string[];
    comingUp: string[];
  };
  mediaInsight: string;
}

export function CrossMediaRadarWidget() {
  const [activeTab, setActiveTab] = useState<'impact' | 'studios' | 'pipeline'>('impact');

  const { data, isLoading, refetch, isFetching } = useQuery<{ success: boolean; data: CrossMediaData }>({
    queryKey: ['/api/ai/cross-media-radar'],
    queryFn: async () => {
      const response = await fetch('/api/ai/cross-media-radar');
      if (!response.ok) throw new Error('Failed to fetch');
      return response.json();
    },
    staleTime: 300000
  });

  const radar = data?.data;

  const getMediumIcon = (medium: string) => {
    const icons: Record<string, JSX.Element> = {
      'movie': <Film className="w-4 h-4 text-purple-400" />,
      'tv': <Tv className="w-4 h-4 text-blue-400" />,
      'animation': <Tv className="w-4 h-4 text-cyan-400" />,
      'game': <Gamepad2 className="w-4 h-4 text-green-400" />,
      'podcast': <Headphones className="w-4 h-4 text-orange-400" />
    };
    return icons[medium] || <Radio className="w-4 h-4 text-gray-400" />;
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      'released': 'bg-green-500/20 text-green-400',
      'production': 'bg-blue-500/20 text-blue-400',
      'announced': 'bg-yellow-500/20 text-yellow-400',
      'rumored': 'bg-gray-500/20 text-gray-400'
    };
    return colors[status] || colors['announced'];
  };

  const getStageColor = (stage: string) => {
    const colors: Record<string, string> = {
      'option': 'bg-gray-500/20 text-gray-400',
      'development': 'bg-yellow-500/20 text-yellow-400',
      'pre-production': 'bg-blue-500/20 text-blue-400',
      'filming': 'bg-green-500/20 text-green-400',
      'post': 'bg-purple-500/20 text-purple-400'
    };
    return colors[stage] || colors['development'];
  };

  const getBuyWindowColor = (window: string) => {
    const colors: Record<string, string> = {
      'closing': 'text-red-400 bg-red-500/20 animate-pulse',
      'open': 'text-green-400 bg-green-500/20',
      'passed': 'text-gray-400 bg-gray-500/20'
    };
    return colors[window] || colors['open'];
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Radio className="w-5 h-5 text-emerald-500" />
            Cross-Media Radar
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <motion.div 
              className="w-14 h-14 rounded-full border-4 border-emerald-500/30 border-t-emerald-500"
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
            />
            <span className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>Scanning media adaptations...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-cross-media">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Radio className="w-5 h-5 text-emerald-500" />
            Cross-Media Radar
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/50 text-sm px-2 py-1">
              <Sparkles className="w-3 h-3 mr-1" />Media Intel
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
          {(['impact', 'studios', 'pipeline'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${activeTab === tab ? 'bg-emerald-500/30 text-emerald-300' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
              style={{ fontFamily: 'Hind, sans-serif' }}
            >
              {tab === 'impact' ? 'Price Impact' : tab === 'studios' ? 'Studios' : 'Pipeline'}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2">
        <AnimatePresence mode="wait">
          {activeTab === 'impact' && radar?.mediaImpact && (
            <motion.div
              key="impact"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {radar.mediaImpact.map((impact, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-[#252B3C] rounded-lg p-3 border border-white/5"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {getMediumIcon(impact.medium)}
                      <div>
                        <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{impact.project}</h4>
                        <div className="flex items-center gap-1 text-gray-400">
                          <Clock className="w-3 h-3" />
                          <span className="text-xs" style={{ fontFamily: 'Hind, sans-serif' }}>{impact.releaseWindow}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge className={`text-xs ${getStatusColor(impact.status)}`}>{impact.status}</Badge>
                      <span className="text-xs text-gray-400">{impact.confidence}% conf</span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {impact.affectedComics.slice(0, 3).map((comic, j) => (
                      <div key={j} className="flex items-center justify-between bg-white/5 rounded p-1.5">
                        <span className="text-xs text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{comic.title}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400">${comic.currentPrice.toFixed(2)}</span>
                          <TrendingUp className="w-3 h-3 text-green-400" />
                          <span className="text-xs text-green-400 font-bold">+{comic.projectedImpact}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}

          {activeTab === 'studios' && radar?.studioActivity && (
            <motion.div
              key="studios"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              <div className="bg-[#252B3C] rounded-lg p-3 border border-red-500/20">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded bg-red-500/20 flex items-center justify-center text-xs font-bold text-red-400">M</div>
                  <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>Marvel Studios</h4>
                </div>
                <p className="text-xs text-gray-400 mb-1" style={{ fontFamily: 'Hind, sans-serif' }}><span className="text-gray-300">Focus:</span> {radar.studioActivity.marvel.focus}</p>
                <p className="text-xs text-cyan-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                  <Zap className="w-3 h-3 inline mr-1" />
                  Next Big Bet: {radar.studioActivity.marvel.nextBigBet}
                </p>
              </div>

              <div className="bg-[#252B3C] rounded-lg p-3 border border-blue-500/20">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded bg-blue-500/20 flex items-center justify-center text-xs font-bold text-blue-400">DC</div>
                  <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>DC Studios</h4>
                </div>
                <p className="text-xs text-gray-400 mb-1" style={{ fontFamily: 'Hind, sans-serif' }}><span className="text-gray-300">Focus:</span> {radar.studioActivity.dc.focus}</p>
                <p className="text-xs text-cyan-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                  <Zap className="w-3 h-3 inline mr-1" />
                  Next Big Bet: {radar.studioActivity.dc.nextBigBet}
                </p>
              </div>

              <div className="bg-[#252B3C] rounded-lg p-3 border border-purple-500/20">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 rounded bg-purple-500/20 flex items-center justify-center text-xs font-bold text-purple-400">S</div>
                  <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>Sony Pictures</h4>
                </div>
                <p className="text-xs text-gray-400 mb-1" style={{ fontFamily: 'Hind, sans-serif' }}><span className="text-gray-300">Focus:</span> {radar.studioActivity.sony.focus}</p>
                <p className="text-xs text-cyan-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                  <Zap className="w-3 h-3 inline mr-1" />
                  Next Big Bet: {radar.studioActivity.sony.nextBigBet}
                </p>
              </div>

              {radar.studioActivity.other.length > 0 && (
                <div className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                  <h4 className="text-sm text-gray-300 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>Other Studios</h4>
                  <div className="space-y-1.5">
                    {radar.studioActivity.other.map((studio, i) => (
                      <div key={i} className="flex items-center justify-between">
                        <span className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>{studio.studio}</span>
                        <span className="text-xs text-white" style={{ fontFamily: 'Hind, sans-serif' }}>{studio.project}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {radar.streamingWatch && (
                <div className="bg-gradient-to-r from-emerald-500/10 to-cyan-500/10 rounded-lg p-3 border border-emerald-500/20">
                  <h4 className="text-sm text-emerald-300 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>Streaming Watch</h4>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-xs text-green-400 flex items-center gap-1 mb-1">
                        <TrendingUp className="w-3 h-3" /> Trending
                      </span>
                      {radar.streamingWatch.trending.slice(0, 3).map((s, i) => (
                        <div key={i} className="text-xs text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{s}</div>
                      ))}
                    </div>
                    <div>
                      <span className="text-xs text-yellow-400 mb-1 block">Coming Up</span>
                      {radar.streamingWatch.comingUp.slice(0, 3).map((s, i) => (
                        <div key={i} className="text-xs text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{s}</div>
                      ))}
                    </div>
                    <div>
                      <span className="text-xs text-red-400 mb-1 block">Declining</span>
                      {radar.streamingWatch.declining.slice(0, 3).map((s, i) => (
                        <div key={i} className="text-xs text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{s}</div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'pipeline' && radar?.adaptationPipeline && (
            <motion.div
              key="pipeline"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {radar.adaptationPipeline.map((item, i) => (
                <div key={i} className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                  <div className="flex items-start justify-between mb-2">
                    <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{item.property}</h4>
                    <Badge className={`text-xs ${getStageColor(item.stage)}`}>{item.stage.replace('-', ' ')}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>Key: {item.keyComic}</span>
                    <Badge className={`text-xs ${getBuyWindowColor(item.buyWindow)}`}>
                      {item.buyWindow === 'closing' ? '⚠️ CLOSING' : item.buyWindow === 'open' ? '✓ OPEN' : '✗ PASSED'}
                    </Badge>
                  </div>
                </div>
              ))}

              {radar.mediaInsight && (
                <div className="bg-gradient-to-r from-emerald-500/10 to-teal-500/10 rounded-lg p-3 border border-emerald-500/20">
                  <h4 className="text-sm text-emerald-300 mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>Media Insight</h4>
                  <p className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{radar.mediaInsight}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}