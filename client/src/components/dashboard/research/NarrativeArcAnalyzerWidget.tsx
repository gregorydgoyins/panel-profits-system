import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BookOpen, Sparkles, RefreshCw, Zap, Clock, Star, AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface ActiveArc {
  arc: string;
  publisher: string;
  phase: 'building' | 'climax' | 'resolution' | 'aftermath';
  keyIssues: string[];
  speculation: string;
  priceImpact: 'massive' | 'significant' | 'moderate' | 'minimal';
}

interface UpcomingEvent {
  event: string;
  launchDate: string;
  preEventPicks: string[];
  expectedHeat: number;
}

interface Evergreen {
  storyline: string;
  era: string;
  whyItLasts: string;
  keyBooks: string[];
  currentValue: 'undervalued' | 'fair' | 'premium';
}

interface NarrativeArcData {
  activeArcs: ActiveArc[];
  upcomingEvents: UpcomingEvent[];
  evergreen: Evergreen[];
  crossovers: {
    active: string[];
    rumored: string[];
    sleeper: string;
  };
  narrativeInsight: string;
}

export function NarrativeArcAnalyzerWidget() {
  const [activeTab, setActiveTab] = useState<'arcs' | 'events' | 'evergreen'>('arcs');

  const { data, isLoading, refetch, isFetching } = useQuery<{ success: boolean; data: NarrativeArcData }>({
    queryKey: ['/api/ai/narrative-arc-analyzer'],
    queryFn: async () => {
      const response = await fetch('/api/ai/narrative-arc-analyzer');
      if (!response.ok) throw new Error('Failed to fetch');
      return response.json();
    },
    staleTime: 300000
  });

  const arcs = data?.data;

  const getPhaseColor = (phase: string) => {
    const colors: Record<string, string> = {
      'building': 'bg-blue-500/20 text-blue-400 border-blue-500/50',
      'climax': 'bg-red-500/20 text-red-400 border-red-500/50',
      'resolution': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50',
      'aftermath': 'bg-gray-500/20 text-gray-400 border-gray-500/50'
    };
    return colors[phase] || colors['building'];
  };

  const getImpactColor = (impact: string) => {
    const colors: Record<string, string> = {
      'massive': 'bg-red-500/20 text-red-400',
      'significant': 'bg-orange-500/20 text-orange-400',
      'moderate': 'bg-yellow-500/20 text-yellow-400',
      'minimal': 'bg-gray-500/20 text-gray-400'
    };
    return colors[impact] || colors['moderate'];
  };

  const getValueColor = (value: string) => {
    const colors: Record<string, string> = {
      'undervalued': 'text-green-400',
      'fair': 'text-yellow-400',
      'premium': 'text-red-400'
    };
    return colors[value] || colors['fair'];
  };

  const getPublisherColor = (publisher: string) => {
    if (publisher.toLowerCase().includes('marvel')) return 'bg-red-500/20 text-red-400';
    if (publisher.toLowerCase().includes('dc')) return 'bg-blue-500/20 text-blue-400';
    return 'bg-purple-500/20 text-purple-400';
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <BookOpen className="w-5 h-5 text-amber-500" />
            Narrative Arc Analyzer
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
            <span className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>Tracking story arcs across publishers...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-narrative-arc">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <BookOpen className="w-5 h-5 text-amber-500" />
            Narrative Arc Analyzer
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/50 text-sm px-2 py-1">
              <Sparkles className="w-3 h-3 mr-1" />Story Intel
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
          {(['arcs', 'events', 'evergreen'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${activeTab === tab ? 'bg-amber-500/30 text-amber-300' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
              style={{ fontFamily: 'Hind, sans-serif' }}
            >
              {tab === 'arcs' ? 'Active Arcs' : tab === 'events' ? 'Upcoming' : 'Evergreen'}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2">
        <AnimatePresence mode="wait">
          {activeTab === 'arcs' && arcs?.activeArcs && (
            <motion.div
              key="arcs"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {arcs.activeArcs.map((arc, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-[#252B3C] rounded-lg p-3 border border-white/5"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{arc.arc}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge className={`text-xs ${getPublisherColor(arc.publisher)}`}>{arc.publisher}</Badge>
                        <Badge className={`text-xs ${getPhaseColor(arc.phase)}`}>{arc.phase.toUpperCase()}</Badge>
                      </div>
                    </div>
                    <Badge className={`text-xs ${getImpactColor(arc.priceImpact)}`}>
                      <Zap className="w-3 h-3 mr-1" />
                      {arc.priceImpact}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-400 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>{arc.speculation}</p>
                  <div className="flex flex-wrap gap-1">
                    {arc.keyIssues.map((issue, j) => (
                      <span key={j} className="text-xs px-2 py-0.5 bg-amber-500/10 text-amber-300 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {issue}
                      </span>
                    ))}
                  </div>
                </motion.div>
              ))}

              {arcs.crossovers && (
                <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 rounded-lg p-3 border border-amber-500/20">
                  <h4 className="text-sm text-amber-300 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>Crossover Watch</h4>
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1">
                      <span className="text-xs text-gray-400">Active:</span>
                      {arcs.crossovers.active.map((c, i) => (
                        <span key={i} className="text-xs px-2 py-0.5 bg-green-500/10 text-green-300 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                          {c}
                        </span>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <span className="text-xs text-gray-400">Rumored:</span>
                      {arcs.crossovers.rumored.map((c, i) => (
                        <span key={i} className="text-xs px-2 py-0.5 bg-yellow-500/10 text-yellow-300 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                          {c}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-3 h-3 text-purple-400" />
                      <span className="text-xs text-purple-300" style={{ fontFamily: 'Hind, sans-serif' }}>Sleeper: {arcs.crossovers.sleeper}</span>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'events' && arcs?.upcomingEvents && (
            <motion.div
              key="events"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {arcs.upcomingEvents.map((event, i) => (
                <div key={i} className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{event.event}</h4>
                      <div className="flex items-center gap-1 mt-1 text-gray-400">
                        <Clock className="w-3 h-3" />
                        <span className="text-xs" style={{ fontFamily: 'Hind, sans-serif' }}>{event.launchDate}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-orange-400">{event.expectedHeat}</div>
                      <span className="text-xs text-gray-500">Heat Score</span>
                    </div>
                  </div>
                  <div className="h-2 bg-gray-700 rounded-full overflow-hidden mb-2">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${event.expectedHeat}%` }}
                      className={`h-full rounded-full ${event.expectedHeat >= 80 ? 'bg-gradient-to-r from-red-500 to-orange-500' : 'bg-gradient-to-r from-yellow-500 to-amber-500'}`}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <span className="text-xs text-gray-400">Buy Now:</span>
                    {event.preEventPicks.map((pick, j) => (
                      <span key={j} className="text-xs px-2 py-0.5 bg-green-500/10 text-green-300 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {pick}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </motion.div>
          )}

          {activeTab === 'evergreen' && arcs?.evergreen && (
            <motion.div
              key="evergreen"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {arcs.evergreen.map((eg, i) => (
                <div key={i} className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Star className="w-4 h-4 text-yellow-400" />
                        <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{eg.storyline}</h4>
                      </div>
                      <span className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>{eg.era}</span>
                    </div>
                    <span className={`text-sm font-bold ${getValueColor(eg.currentValue)}`}>
                      {eg.currentValue.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>{eg.whyItLasts}</p>
                  <div className="flex flex-wrap gap-1">
                    {eg.keyBooks.map((book, j) => (
                      <span key={j} className="text-xs px-2 py-0.5 bg-yellow-500/10 text-yellow-300 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {book}
                      </span>
                    ))}
                  </div>
                </div>
              ))}

              {arcs.narrativeInsight && (
                <div className="bg-gradient-to-r from-amber-500/10 to-yellow-500/10 rounded-lg p-3 border border-amber-500/20">
                  <h4 className="text-sm text-amber-300 mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>Narrative Insight</h4>
                  <p className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{arcs.narrativeInsight}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}