import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dna, Sparkles, RefreshCw, TrendingUp, AlertTriangle, Target, Zap, Search } from 'lucide-react';
import { useState } from 'react';
import { motion } from 'framer-motion';

interface FranchiseDNAData {
  franchise: {
    name: string;
    publisher: string;
    tier: 'S-TIER' | 'A-TIER' | 'B-TIER' | 'C-TIER' | 'D-TIER';
    franchiseScore: number;
  };
  dnaStrands: {
    powerLevel: { score: number; description: string };
    narrativeDepth: { score: number; description: string };
    roguesGallery: { score: number; topVillains: string[] };
    teamConnections: { score: number; teams: string[] };
    multiversePresence: { score: number; variants: string[] };
    mediaAdaptability: { score: number; adaptations: string[] };
  };
  valueDrivers: Array<{
    driver: string;
    impact: 'critical' | 'high' | 'medium' | 'low';
    explanation: string;
  }>;
  keyIssuesPrediction: Array<{
    issue: string;
    currentEstimate: number;
    predictedValue12Mo: number;
    confidence: number;
    catalyst: string;
  }>;
  franchiseEvolution: {
    origin: string;
    peakEra: string;
    currentPhase: string;
    futureTrajectory: string;
  };
  investmentThesis: string;
  riskFactors: string[];
}

const POPULAR_CHARACTERS = ['Spider-Man', 'Batman', 'Wolverine', 'Superman', 'Iron Man', 'Wonder Woman', 'Deadpool', 'Venom', 'Thor', 'Joker'];

export function FranchiseDNAWidget() {
  const [characterName, setCharacterName] = useState('Spider-Man');
  const [searchInput, setSearchInput] = useState('');

  const { data, isLoading, refetch, isFetching } = useQuery<{ success: boolean; data: FranchiseDNAData }>({
    queryKey: ['/api/ai/franchise-dna', characterName],
    queryFn: async () => {
      const response = await fetch(`/api/ai/franchise-dna/${encodeURIComponent(characterName)}`);
      if (!response.ok) throw new Error('Failed to fetch');
      return response.json();
    },
    staleTime: 300000,
    enabled: !!characterName
  });

  const dna = data?.data;

  const getTierColor = (tier: string) => {
    const colors: Record<string, string> = {
      'S-TIER': 'bg-gradient-to-r from-yellow-500 to-amber-600 text-black',
      'A-TIER': 'bg-gradient-to-r from-purple-500 to-violet-600 text-white',
      'B-TIER': 'bg-gradient-to-r from-blue-500 to-cyan-600 text-white',
      'C-TIER': 'bg-gradient-to-r from-green-500 to-emerald-600 text-white',
      'D-TIER': 'bg-gradient-to-r from-gray-500 to-slate-600 text-white'
    };
    return colors[tier] || colors['C-TIER'];
  };

  const getImpactColor = (impact: string) => {
    const colors: Record<string, string> = {
      'critical': 'text-red-400 bg-red-500/20',
      'high': 'text-orange-400 bg-orange-500/20',
      'medium': 'text-yellow-400 bg-yellow-500/20',
      'low': 'text-blue-400 bg-blue-500/20'
    };
    return colors[impact] || colors['medium'];
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-400';
    if (score >= 60) return 'text-yellow-400';
    if (score >= 40) return 'text-orange-400';
    return 'text-red-400';
  };

  const handleSearch = () => {
    if (searchInput.trim()) {
      setCharacterName(searchInput.trim());
    }
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Dna className="w-5 h-5 text-violet-500" />
            Franchise DNA Decoder
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
            <span className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>Decoding franchise DNA for {characterName}...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-franchise-dna">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Dna className="w-5 h-5 text-violet-500" />
            Franchise DNA Decoder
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

        <div className="flex items-center gap-2 mt-2">
          <div className="flex-1 flex gap-2">
            <input
              type="text"
              placeholder="Search character..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="flex-1 px-3 py-1.5 text-sm bg-[#252B3C] border border-white/10 rounded-lg text-white placeholder-gray-500 focus:border-violet-500/50 focus:outline-none"
              style={{ fontFamily: 'Hind, sans-serif' }}
            />
            <button 
              onClick={handleSearch}
              className="p-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 transition-colors"
            >
              <Search className="w-4 h-4 text-violet-400" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 mt-2">
          {POPULAR_CHARACTERS.slice(0, 5).map((char) => (
            <button
              key={char}
              onClick={() => setCharacterName(char)}
              className={`text-xs px-2 py-0.5 rounded transition-colors ${characterName === char ? 'bg-violet-500/40 text-violet-300' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
              style={{ fontFamily: 'Hind, sans-serif' }}
            >
              {char}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2">
        {dna ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-gradient-to-r from-[#252B3C] to-[#1E2433] rounded-lg p-3">
              <div>
                <h3 className="text-xl text-white" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '500' }}>{dna.franchise.name}</h3>
                <p className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>{dna.franchise.publisher}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge className={`${getTierColor(dna.franchise.tier)} font-bold px-3 py-1`}>
                  {dna.franchise.tier}
                </Badge>
                <span className="text-2xl font-bold text-white">{dna.franchise.franchiseScore}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {Object.entries(dna.dnaStrands).map(([key, strand]) => (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-[#252B3C] rounded-lg p-2.5 border border-white/5"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-gray-400 capitalize" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {key.replace(/([A-Z])/g, ' $1').trim()}
                    </span>
                    <span className={`text-sm font-bold ${getScoreColor(strand.score)}`}>{strand.score}</span>
                  </div>
                  <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${strand.score}%` }}
                      className={`h-full rounded-full ${strand.score >= 70 ? 'bg-gradient-to-r from-green-500 to-emerald-400' : strand.score >= 50 ? 'bg-gradient-to-r from-yellow-500 to-amber-400' : 'bg-gradient-to-r from-red-500 to-rose-400'}`}
                    />
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
              <h4 className="text-sm text-gray-300 mb-2 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                <Target className="w-4 h-4 text-cyan-400" />
                Value Drivers
              </h4>
              <div className="space-y-2">
                {dna.valueDrivers.slice(0, 3).map((driver, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <Badge className={`text-xs ${getImpactColor(driver.impact)}`}>
                      {driver.impact.toUpperCase()}
                    </Badge>
                    <div className="flex-1">
                      <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>{driver.driver}</span>
                      <p className="text-xs text-gray-500" style={{ fontFamily: 'Hind, sans-serif' }}>{driver.explanation}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
              <h4 className="text-sm text-gray-300 mb-2 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                <TrendingUp className="w-4 h-4 text-green-400" />
                12-Month Predictions
              </h4>
              <div className="space-y-2">
                {dna.keyIssuesPrediction.slice(0, 3).map((prediction, i) => (
                  <div key={i} className="flex items-center justify-between bg-white/5 rounded p-2">
                    <div className="flex-1">
                      <span className="text-sm text-white block" style={{ fontFamily: 'Hind, sans-serif' }}>{prediction.issue}</span>
                      <span className="text-xs text-gray-500" style={{ fontFamily: 'Hind, sans-serif' }}>{prediction.catalyst}</span>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400">${prediction.currentEstimate.toFixed(2)}</span>
                        <Zap className="w-3 h-3 text-yellow-400" />
                        <span className="text-sm text-green-400 font-bold">${prediction.predictedValue12Mo.toFixed(2)}</span>
                      </div>
                      <span className="text-xs text-gray-500">{prediction.confidence}% confidence</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gradient-to-r from-violet-500/10 to-purple-500/10 rounded-lg p-3 border border-violet-500/20">
              <h4 className="text-sm text-violet-300 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>Investment Thesis</h4>
              <p className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>{dna.investmentThesis}</p>
            </div>

            {dna.riskFactors.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <AlertTriangle className="w-4 h-4 text-yellow-400" />
                {dna.riskFactors.map((risk, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 bg-yellow-500/10 text-yellow-400 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {risk}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center h-full">
            <span className="text-gray-500 text-sm" style={{ fontFamily: 'Hind, sans-serif' }}>No data available</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}