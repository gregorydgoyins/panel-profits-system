import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Wand2, Sparkles, TrendingUp, AlertCircle, Lightbulb, Film, RefreshCw, Zap, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface PriceImpact {
  asset: string;
  currentValue: number;
  projectedValue: number;
  change: number;
}

interface Scenario {
  title: string;
  premise: string;
  probability: number;
  priceImpact: PriceImpact[];
  timeline: string;
  catalysts: string[];
  storyboardPanel: string;
}

interface Wildcard {
  event: string;
  likelihood: number;
  upside: string;
  downside: string;
}

interface NarrativeWhatIfData {
  scenarios: Scenario[];
  wildcards: Wildcard[];
  marketNarrative: string;
}

export function NarrativeWhatIfWidget() {
  const [activeScenario, setActiveScenario] = useState(0);

  const { data, isLoading, refetch, isFetching } = useQuery<{ success: boolean; data: NarrativeWhatIfData }>({
    queryKey: ['/api/ai/narrative-whatif'],
    refetchInterval: 300000,
    staleTime: 180000
  });

  const whatIf = data?.data;
  const scenarios = whatIf?.scenarios || [];
  const wildcards = whatIf?.wildcards || [];

  const getProbabilityColor = (prob: number) => {
    if (prob >= 60) return 'text-green-400 bg-green-500/20';
    if (prob >= 40) return 'text-yellow-400 bg-yellow-500/20';
    return 'text-orange-400 bg-orange-500/20';
  };

  const getChangeColor = (change: number) => {
    if (change >= 100) return 'text-green-400';
    if (change >= 50) return 'text-emerald-400';
    if (change >= 0) return 'text-yellow-400';
    return 'text-red-400';
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="narrative-what-if" categoryColor="#EC4899" />
            <Wand2 className="w-5 h-5 text-pink-500" />
            Narrative Options Lab
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-pink-500/30 border-t-pink-500 rounded-full animate-spin" />
            <span className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>AI simulating market scenarios...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  const currentScenario = scenarios[activeScenario];

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-narrative-whatif">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="narrative-what-if" categoryColor="#EC4899" />
            <Wand2 className="w-5 h-5 text-pink-500" />
            Narrative Options Lab
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-pink-500/20 text-pink-400 border-pink-500/50 text-sm px-2 py-1">
              <Sparkles className="w-3 h-3 mr-1" />What-If AI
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
          AI-generated speculative scenarios
        </p>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2">
        <div className="flex flex-col h-full gap-3">
          {scenarios.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {scenarios.map((scenario, i) => (
                <button
                  key={i}
                  onClick={() => setActiveScenario(i)}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs transition-all ${
                    i === activeScenario 
                      ? 'bg-pink-500/30 text-pink-300 border border-pink-500/50' 
                      : 'bg-[#252B3C] text-gray-400 hover:text-white border border-white/5'
                  }`}
                  style={{ fontFamily: 'Hind, sans-serif' }}
                >
                  {(scenario.title || 'Scenario').length > 20 ? (scenario.title || 'Scenario').slice(0, 20) + '...' : scenario.title || 'Scenario'}
                </button>
              ))}
            </div>
          )}

          <AnimatePresence mode="wait">
            {currentScenario && (
              <motion.div
                key={activeScenario}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex-1 flex flex-col gap-3"
              >
                <div className="bg-gradient-to-br from-pink-500/10 to-purple-500/10 rounded-lg p-3 border border-pink-500/20">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="text-lg text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {currentScenario.title || 'Scenario'}
                    </h3>
                    <Badge className={`text-xs ${getProbabilityColor(currentScenario.probability || 0)}`}>
                      {(currentScenario.probability || 0).toFixed(0)}% likely
                    </Badge>
                  </div>
                  
                  <p className="text-sm text-gray-300 italic mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                    "{currentScenario.premise || ''}"
                  </p>
                  
                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    <Film className="w-3 h-3" />
                    <span style={{ fontFamily: 'Hind, sans-serif' }}>{currentScenario.timeline || 'TBD'}</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="w-4 h-4 text-green-400" />
                    <span className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>Projected Price Impacts</span>
                  </div>
                  <div className="space-y-1.5">
                    {(currentScenario.priceImpact || []).slice(0, 3).map((impact, i) => (
                      <motion.div 
                        key={i}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.1 }}
                        className="flex items-center justify-between bg-[#252B3C] rounded px-3 py-2"
                      >
                        <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>{impact.asset || 'Asset'}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                            ${(impact.currentValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <ArrowRight className="w-3 h-3 text-gray-500" />
                          <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
                            ${(impact.projectedValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                          <Badge className={`text-xs ${getChangeColor(impact.change || 0)} bg-transparent`}>
                            +{(impact.change || 0).toFixed(0)}%
                          </Badge>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>

                {(currentScenario.catalysts || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    <Zap className="w-3 h-3 text-yellow-400" />
                    {(currentScenario.catalysts || []).map((catalyst, i) => (
                      <Badge key={i} variant="outline" className="text-xs border-yellow-500/30 text-yellow-400">
                        {catalyst}
                      </Badge>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {wildcards.length > 0 && (
            <div className="mt-auto pt-3 border-t border-white/10">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-orange-400" />
                <span className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>Wildcards</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {wildcards.slice(0, 2).map((wildcard, i) => (
                  <div key={i} className="bg-[#252B3C] rounded-lg p-2 border border-orange-500/20">
                    <div className="flex items-center justify-between mb-1">
                      <Lightbulb className="w-3 h-3 text-orange-400" />
                      <span className="text-xs text-orange-400">{(wildcard.likelihood || 0).toFixed(0)}%</span>
                    </div>
                    <p className="text-xs text-white mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>{wildcard.event || 'Event'}</p>
                    <p className="text-xs text-green-400" style={{ fontFamily: 'Hind, sans-serif' }}>↑ {wildcard.upside || 'N/A'}</p>
                    <p className="text-xs text-red-400" style={{ fontFamily: 'Hind, sans-serif' }}>↓ {wildcard.downside || 'N/A'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-gray-500 italic text-center" style={{ fontFamily: 'Hind, sans-serif' }}>
            {whatIf?.marketNarrative}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
