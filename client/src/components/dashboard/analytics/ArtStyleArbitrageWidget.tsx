import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Palette, Sparkles, RefreshCw, TrendingUp, TrendingDown, Minus, Star, Clock } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface UndervaluedStyle {
  artist: string;
  style: string;
  era: string;
  currentMultiplier: number;
  fairMultiplier: number;
  arbitrageOpportunity: number;
  topPicks: string[];
  reasoning: string;
}

interface CoverPremium {
  artist: string;
  avgPremium: number;
  hotBooks: string[];
  trajectory: 'rising' | 'stable' | 'declining';
}

interface EmergingArtist {
  name: string;
  style: string;
  breakoutWork: string;
  currentHeat: number;
  investmentWindow: string;
}

interface ArtArbitrageData {
  undervaluedStyles: UndervaluedStyle[];
  styleRotation: {
    outgoing: Array<{ style: string; reason: string }>;
    incoming: Array<{ style: string; catalyst: string }>;
    neutral: string[];
  };
  coverArtPremiums: CoverPremium[];
  emergingArtists: EmergingArtist[];
  artMarketInsight: string;
}

export function ArtStyleArbitrageWidget() {
  const [activeTab, setActiveTab] = useState<'undervalued' | 'covers' | 'emerging'>('undervalued');

  const { data, isLoading, refetch, isFetching } = useQuery<{ success: boolean; data: ArtArbitrageData }>({
    queryKey: ['/api/ai/art-style-arbitrage'],
    queryFn: async () => {
      const response = await fetch('/api/ai/art-style-arbitrage');
      if (!response.ok) throw new Error('Failed to fetch');
      return response.json();
    },
    staleTime: 300000
  });

  const arb = data?.data;

  const getTrajectoryIcon = (trajectory: string) => {
    if (trajectory === 'rising') return <TrendingUp className="w-4 h-4 text-green-400" />;
    if (trajectory === 'declining') return <TrendingDown className="w-4 h-4 text-red-400" />;
    return <Minus className="w-4 h-4 text-yellow-400" />;
  };

  const getOpportunityColor = (opp: number) => {
    if (opp >= 70) return 'text-green-400 bg-green-500/20';
    if (opp >= 50) return 'text-yellow-400 bg-yellow-500/20';
    return 'text-orange-400 bg-orange-500/20';
  };

  const getHeatColor = (heat: number) => {
    if (heat >= 80) return 'bg-gradient-to-r from-red-500 to-orange-500';
    if (heat >= 60) return 'bg-gradient-to-r from-yellow-500 to-amber-500';
    return 'bg-gradient-to-r from-blue-500 to-cyan-500';
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Palette className="w-5 h-5 text-pink-500" />
            Art Style Arbitrage Finder
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-pink-500/30 border-t-pink-500 rounded-full animate-spin" />
            <span className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>Analyzing art market valuations...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-art-arbitrage">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Palette className="w-5 h-5 text-pink-500" />
            Art Style Arbitrage
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-pink-500/20 text-pink-400 border-pink-500/50 text-sm px-2 py-1">
              <Sparkles className="w-3 h-3 mr-1" />AI Art Intel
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
          {(['undervalued', 'covers', 'emerging'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${activeTab === tab ? 'bg-pink-500/30 text-pink-300' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
              style={{ fontFamily: 'Hind, sans-serif' }}
            >
              {tab === 'undervalued' ? 'Undervalued' : tab === 'covers' ? 'Cover Art' : 'Emerging'}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2">
        <AnimatePresence mode="wait">
          {activeTab === 'undervalued' && arb?.undervaluedStyles && (
            <motion.div
              key="undervalued"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {arb.undervaluedStyles.map((style, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-[#252B3C] rounded-lg p-3 border border-white/5"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{style.artist}</h4>
                      <span className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>{style.style}</span>
                    </div>
                    <Badge className={`text-xs ${getOpportunityColor(style.arbitrageOpportunity)}`}>
                      {style.arbitrageOpportunity}% ARB
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4 mb-2">
                    <div className="text-center">
                      <span className="text-xs text-gray-500 block">Current</span>
                      <span className="text-sm text-gray-300">{style.currentMultiplier}x</span>
                    </div>
                    <TrendingUp className="w-4 h-4 text-green-400" />
                    <div className="text-center">
                      <span className="text-xs text-gray-500 block">Fair Value</span>
                      <span className="text-sm text-green-400 font-bold">{style.fairMultiplier}x</span>
                    </div>
                    <Badge className="bg-white/10 text-gray-300 text-xs ml-auto">{style.era}</Badge>
                  </div>
                  <p className="text-xs text-gray-400 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>{style.reasoning}</p>
                  <div className="flex flex-wrap gap-1">
                    {style.topPicks.map((pick, j) => (
                      <span key={j} className="text-xs px-2 py-0.5 bg-pink-500/10 text-pink-300 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {pick}
                      </span>
                    ))}
                  </div>
                </motion.div>
              ))}

              {arb.styleRotation && (
                <div className="bg-gradient-to-r from-pink-500/10 to-purple-500/10 rounded-lg p-3 border border-pink-500/20">
                  <h4 className="text-sm text-pink-300 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>Style Rotation</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-xs text-green-400 flex items-center gap-1 mb-1">
                        <TrendingUp className="w-3 h-3" /> Incoming
                      </span>
                      {arb.styleRotation.incoming.map((s, i) => (
                        <div key={i} className="text-xs text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>
                          {s.style}
                        </div>
                      ))}
                    </div>
                    <div>
                      <span className="text-xs text-red-400 flex items-center gap-1 mb-1">
                        <TrendingDown className="w-3 h-3" /> Outgoing
                      </span>
                      {arb.styleRotation.outgoing.map((s, i) => (
                        <div key={i} className="text-xs text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>
                          {s.style}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'covers' && arb?.coverArtPremiums && (
            <motion.div
              key="covers"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {arb.coverArtPremiums.map((cover, i) => (
                <div key={i} className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Star className="w-4 h-4 text-yellow-400" />
                      <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{cover.artist}</h4>
                    </div>
                    <div className="flex items-center gap-2">
                      {getTrajectoryIcon(cover.trajectory)}
                      <Badge className="bg-green-500/20 text-green-400 text-xs">
                        +{cover.avgPremium}% premium
                      </Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {cover.hotBooks.map((book, j) => (
                      <span key={j} className="text-xs px-2 py-0.5 bg-white/5 text-gray-300 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {book}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </motion.div>
          )}

          {activeTab === 'emerging' && arb?.emergingArtists && (
            <motion.div
              key="emerging"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {arb.emergingArtists.map((artist, i) => (
                <div key={i} className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{artist.name}</h4>
                      <span className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>{artist.style}</span>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-white">{artist.currentHeat}</div>
                      <span className="text-xs text-gray-500">Heat Score</span>
                    </div>
                  </div>
                  <div className="h-2 bg-gray-700 rounded-full overflow-hidden mb-2">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${artist.currentHeat}%` }}
                      className={`h-full rounded-full ${getHeatColor(artist.currentHeat)}`}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>Breakout: {artist.breakoutWork}</span>
                    <Badge className="bg-blue-500/20 text-blue-400 text-xs">
                      <Clock className="w-3 h-3 mr-1" />
                      {artist.investmentWindow}
                    </Badge>
                  </div>
                </div>
              ))}

              {arb.artMarketInsight && (
                <div className="bg-gradient-to-r from-pink-500/10 to-orange-500/10 rounded-lg p-3 border border-pink-500/20">
                  <h4 className="text-sm text-pink-300 mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>Market Insight</h4>
                  <p className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{arb.artMarketInsight}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}