import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, Sparkles, Star, TrendingUp, Palette, Pen, RefreshCw, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface SynergyPair {
  creators: string[];
  synergyScore: number;
  notableWorks: string[];
  valueMultiplier: number;
  era: string;
  insight: string;
}

interface EmergingTalent {
  name: string;
  potential: number;
  style: string;
  watchFor: string;
}

interface LegendaryTeam {
  team: string[];
  legacy: string;
  mostValuable: string;
}

interface CreatorSynergyData {
  synergyPairs: SynergyPair[];
  emergingTalent: EmergingTalent[];
  legendaryTeams: LegendaryTeam[];
}

export function CreatorSynergyForgeWidget() {
  const { data, isLoading, refetch, isFetching } = useQuery<{ success: boolean; data: CreatorSynergyData }>({
    queryKey: ['/api/ai/creator-synergy'],
    refetchInterval: 180000,
    staleTime: 120000
  });

  const synergy = data?.data;
  const synergyPairs = synergy?.synergyPairs || [];
  const emergingTalent = synergy?.emergingTalent || [];
  const legendaryTeams = synergy?.legendaryTeams || [];

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-400';
    if (score >= 75) return 'text-yellow-400';
    return 'text-orange-400';
  };

  const getEraColor = (era: string) => {
    const colors: Record<string, string> = {
      'Golden Age': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50',
      'Silver Age': 'bg-gray-400/20 text-gray-300 border-gray-400/50',
      'Bronze Age': 'bg-orange-500/20 text-orange-400 border-orange-500/50',
      'Modern Age': 'bg-blue-500/20 text-blue-400 border-blue-500/50'
    };
    return colors[era] || 'bg-purple-500/20 text-purple-400 border-purple-500/50';
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="creator-synergy-forge" categoryColor="#EC4899" />
            <Users className="w-5 h-5 text-violet-500" />
            Creator Synergy Forge
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
            <span className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>AI analyzing creator collaborations...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-creator-synergy">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="creator-synergy-forge" categoryColor="#EC4899" />
            <Users className="w-5 h-5 text-violet-500" />
            Creator Synergy Forge
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-violet-500/20 text-violet-400 border-violet-500/50 text-sm px-2 py-1">
              <Sparkles className="w-3 h-3 mr-1" />AI Analysis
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
          AI-powered creator collaboration analysis
        </p>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2">
        <div className="space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-4 h-4 text-violet-400" />
              <span className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>High-Value Team-Ups</span>
            </div>
            <div className="space-y-2">
              {synergyPairs.length === 0 ? (
                <div className="text-center py-4 text-gray-500 text-sm" style={{ fontFamily: 'Hind, sans-serif' }}>No synergy data available</div>
              ) : synergyPairs.slice(0, 3).map((pair, i) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-gradient-to-r from-[#252B3C] to-[#1E2433] rounded-lg p-3 border border-white/5"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-1">
                        <div className="w-6 h-6 rounded-full bg-violet-500/30 flex items-center justify-center">
                          <Pen className="w-3 h-3 text-violet-400" />
                        </div>
                        <div className="w-6 h-6 rounded-full bg-pink-500/30 flex items-center justify-center">
                          <Palette className="w-3 h-3 text-pink-400" />
                        </div>
                      </div>
                      <div>
                        <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
                          {pair.creators.join(' + ')}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`text-lg ${getScoreColor(pair.synergyScore || 0)}`} style={{ fontFamily: 'Hind, sans-serif' }}>
                        {(pair.synergyScore || 0).toFixed(0)}
                      </span>
                      <span className="text-xs text-gray-500 block">synergy</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <Badge className={`text-xs ${getEraColor(pair.era || 'Modern Age')}`}>
                      {pair.era || 'Modern Age'}
                    </Badge>
                    <Badge className="text-xs bg-green-500/20 text-green-400 border-green-500/50">
                      <TrendingUp className="w-3 h-3 mr-0.5" />
                      {(pair.valueMultiplier || 1).toFixed(1)}x Value
                    </Badge>
                  </div>
                  
                  <p className="text-xs text-gray-400 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {pair.insight}
                  </p>
                  
                  <div className="flex flex-wrap gap-1">
                    {(pair.notableWorks || []).map((work, j) => (
                      <span key={j} className="text-xs px-1.5 py-0.5 bg-white/5 rounded text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {work}
                      </span>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Star className="w-4 h-4 text-yellow-400" />
                <span className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>Rising Stars</span>
              </div>
              <div className="space-y-2">
                {emergingTalent.length === 0 ? (
                  <div className="text-center py-2 text-gray-500 text-xs" style={{ fontFamily: 'Hind, sans-serif' }}>No data</div>
                ) : emergingTalent.slice(0, 2).map((talent, i) => (
                  <div key={i} className="bg-[#252B3C] rounded-lg p-2.5 border border-white/5">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>{talent.name || 'Unknown'}</span>
                      <span className="text-xs text-green-400">{(talent.potential || 0).toFixed(0)}%</span>
                    </div>
                    <p className="text-xs text-gray-400 mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>{talent.style || ''}</p>
                    <p className="text-xs text-violet-400" style={{ fontFamily: 'Hind, sans-serif' }}>Watch: {talent.watchFor || 'TBD'}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-2">
                <Star className="w-4 h-4 text-amber-500" />
                <span className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>Legends</span>
              </div>
              <div className="space-y-2">
                {legendaryTeams.length === 0 ? (
                  <div className="text-center py-2 text-gray-500 text-xs" style={{ fontFamily: 'Hind, sans-serif' }}>No data</div>
                ) : legendaryTeams.slice(0, 2).map((team, i) => (
                  <div key={i} className="bg-[#252B3C] rounded-lg p-2.5 border border-amber-500/20">
                    <span className="text-sm text-amber-400" style={{ fontFamily: 'Hind, sans-serif' }}>{(team.team || []).join(' & ')}</span>
                    <p className="text-xs text-gray-400 mt-1" style={{ fontFamily: 'Hind, sans-serif' }}>{team.legacy || ''}</p>
                    <p className="text-xs text-green-400 mt-1" style={{ fontFamily: 'Hind, sans-serif' }}>Key: {team.mostValuable || 'Various works'}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
