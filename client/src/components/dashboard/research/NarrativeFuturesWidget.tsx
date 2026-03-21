import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useQuery, useMutation } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Telescope, 
  Sparkles, 
  TrendingUp, 
  TrendingDown, 
  Loader2,
  Target,
  Percent,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
  RefreshCw
} from 'lucide-react';
import { WidgetInfoButton } from '@/components/dashboard/shared/WidgetInfoButton';

interface SuperheroData {
  id: string;
  name: string;
  fullName?: string;
  publisher: string;
  totalPower: number;
  price: number;
  priceChange: number;
  alignment?: string;
  intelligence?: number;
  strength?: number;
  speed?: number;
  durability?: number;
  power?: number;
  combat?: number;
}

interface AffectedComic {
  title: string;
  predictedChange: number;
  confidence: number;
}

interface FuturesContract {
  scenarioName: string;
  probability: number;
  upside: number;
  downside: number;
  timeframe: string;
  narrative: string;
  affectedComics: AffectedComic[];
  marketSentiment: 'bullish' | 'bearish' | 'volatile';
}

interface NarrativeResponse {
  success: boolean;
  data: {
    plotSummary: string;
    characterHighlights: string[];
    collectibilityNotes: string;
    eraContext: string;
  };
}

const SCENARIO_OPTIONS = [
  { id: 'new_movie', label: 'What if this character gets a new movie?', icon: '🎬' },
  { id: 'crossover', label: 'What if Disney/Warner announces a crossover?', icon: '🤝' },
  { id: 'character_death', label: 'What if this character dies in comics?', icon: '💀' },
  { id: 'reboot', label: 'What if the character gets a universe reboot?', icon: '🔄' },
  { id: 'new_series', label: 'What if a new animated series is announced?', icon: '📺' },
  { id: 'video_game', label: 'What if a AAA video game is announced?', icon: '🎮' },
];

const MiniSparkline = ({ trend, positive }: { trend: number[]; positive: boolean }) => {
  const max = Math.max(...trend);
  const min = Math.min(...trend);
  const range = max - min || 1;
  
  const points = trend.map((val, i) => {
    const x = (i / (trend.length - 1)) * 60;
    const y = 20 - ((val - min) / range) * 16;
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg width="60" height="24" className="inline-block ml-2">
      <polyline
        fill="none"
        stroke={positive ? '#22c55e' : '#ef4444'}
        strokeWidth="1.5"
        points={points}
      />
    </svg>
  );
};

const generateMockTrend = (positive: boolean): number[] => {
  const base = 100;
  const trend: number[] = [];
  let current = base;
  
  for (let i = 0; i < 8; i++) {
    const change = (Math.random() - (positive ? 0.3 : 0.7)) * 10;
    current += change;
    trend.push(current);
  }
  
  return trend;
};

const generateFuturesContract = (
  character: SuperheroData | null,
  scenarioId: string,
  narrativeData: NarrativeResponse['data'] | null
): FuturesContract => {
  const scenario = SCENARIO_OPTIONS.find(s => s.id === scenarioId);
  
  const baseProbability = 15 + Math.random() * 45;
  const baseUpside = 20 + Math.random() * 80;
  const baseDownside = -(5 + Math.random() * 25);
  
  let marketSentiment: 'bullish' | 'bearish' | 'volatile' = 'bullish';
  if (scenarioId === 'character_death') {
    marketSentiment = 'volatile';
  } else if (scenarioId === 'reboot') {
    marketSentiment = Math.random() > 0.5 ? 'bearish' : 'volatile';
  }

  const affectedComics: AffectedComic[] = [
    {
      title: character ? `${character.name} #1 (First Appearance)` : 'Key Issue #1',
      predictedChange: baseUpside * (0.8 + Math.random() * 0.4),
      confidence: 75 + Math.random() * 20
    },
    {
      title: character ? `${character.name}: Origin Story` : 'Origin Issue',
      predictedChange: baseUpside * (0.5 + Math.random() * 0.3),
      confidence: 60 + Math.random() * 25
    },
    {
      title: 'Related Team-Up Issues',
      predictedChange: baseUpside * (0.3 + Math.random() * 0.3),
      confidence: 50 + Math.random() * 20
    }
  ];

  const narrative = narrativeData?.plotSummary || 
    `Market analysis suggests significant movement potential for ${character?.name || 'selected character'} collectibles. ${
      scenarioId === 'new_movie' ? 'Movie announcements historically trigger 40-120% price surges in key issues.' :
      scenarioId === 'crossover' ? 'Cross-publisher events create unprecedented collector demand.' :
      scenarioId === 'character_death' ? 'Character deaths in comics often lead to speculative buying frenzies.' :
      scenarioId === 'reboot' ? 'Reboots can create new key issues while devaluing existing continuity.' :
      scenarioId === 'new_series' ? 'Animated series expand collector demographics significantly.' :
      'Major announcements typically drive 30-60% increases in related collectibles.'
    }`;

  return {
    scenarioName: scenario?.label || 'Unknown Scenario',
    probability: Math.round(baseProbability),
    upside: Math.round(baseUpside),
    downside: Math.round(baseDownside),
    timeframe: scenarioId === 'character_death' ? '24-72 hours' : '3-6 months',
    narrative,
    affectedComics,
    marketSentiment
  };
};

export function NarrativeFuturesWidget() {
  const [selectedCharacter, setSelectedCharacter] = useState<SuperheroData | null>(null);
  const [selectedScenario, setSelectedScenario] = useState<string>('');
  const [futuresContract, setFuturesContract] = useState<FuturesContract | null>(null);

  const { data: heroesResponse, isLoading: heroesLoading } = useQuery<{ success: boolean; data: SuperheroData[] }>({
    queryKey: ['/api/kaggle/superheroes/top?limit=10'],
    refetchInterval: 120000
  });

  const generateNarrative = useMutation({
    mutationFn: async (params: { character: SuperheroData; scenario: string }) => {
      const response = await fetch('/api/ai/generate-narrative', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${params.character.name} - ${SCENARIO_OPTIONS.find(s => s.id === params.scenario)?.label}`,
          series: params.character.publisher,
          issueNumber: '1',
          characters: [params.character.name],
          plot: `Speculative market scenario: ${SCENARIO_OPTIONS.find(s => s.id === params.scenario)?.label}`
        })
      });
      return response.json() as Promise<NarrativeResponse>;
    },
    onSuccess: (data, variables) => {
      const contract = generateFuturesContract(
        variables.character,
        variables.scenario,
        data.success ? data.data : null
      );
      setFuturesContract(contract);
    },
    onError: () => {
      if (selectedCharacter && selectedScenario) {
        const contract = generateFuturesContract(selectedCharacter, selectedScenario, null);
        setFuturesContract(contract);
      }
    }
  });

  const heroes = useMemo(() => heroesResponse?.data || [], [heroesResponse]);

  const handleAnalyze = () => {
    if (selectedCharacter && selectedScenario) {
      setFuturesContract(null);
      generateNarrative.mutate({ character: selectedCharacter, scenario: selectedScenario });
    }
  };

  const handleReset = () => {
    setSelectedCharacter(null);
    setSelectedScenario('');
    setFuturesContract(null);
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'bullish': return 'text-green-400 bg-green-500/20';
      case 'bearish': return 'text-red-400 bg-red-500/20';
      case 'volatile': return 'text-yellow-400 bg-yellow-500/20';
      default: return 'text-gray-400 bg-gray-500/20';
    }
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] orange-rimlight-hover overflow-hidden flex flex-col">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="narrative-futures-exchange" categoryColor="#A855F7" />
            <Telescope className="w-5 h-5 text-pink-400" />
            Narrative Futures Exchange
          </div>
          {futuresContract && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleReset}
              className="h-7 px-2"
            >
              <RefreshCw className="w-3 h-3 mr-1" />
              Reset
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-1" style={{ fontFamily: 'Hind, sans-serif' }}>
          AI-powered speculative scenario builder
        </p>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2 space-y-3">
        <AnimatePresence mode="wait">
          {!futuresContract ? (
            <motion.div
              key="input"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-3"
            >
              <div className="space-y-2">
                <label className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif' }}>
                  Select Character
                </label>
                <Select
                  value={selectedCharacter?.id || ''}
                  onValueChange={(val) => {
                    const hero = heroes.find(h => h.id === val);
                    setSelectedCharacter(hero || null);
                  }}
                  disabled={heroesLoading}
                >
                  <SelectTrigger className="w-full bg-slate-800/50 secondary-rimlight secondary-pink">
                    <SelectValue placeholder={heroesLoading ? "Loading characters..." : "Choose a character..."} />
                  </SelectTrigger>
                  <SelectContent>
                    {heroes.map((hero) => (
                      <SelectItem key={hero.id} value={hero.id}>
                        <div className="flex items-center gap-2">
                          <span>{hero.name}</span>
                          <Badge variant="outline" className="text-[10px] px-1">
                            {hero.publisher}
                          </Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif' }}>
                  What-If Scenario
                </label>
                <Select
                  value={selectedScenario}
                  onValueChange={setSelectedScenario}
                  disabled={!selectedCharacter}
                >
                  <SelectTrigger className="w-full bg-slate-800/50 secondary-rimlight secondary-pink">
                    <SelectValue placeholder="Select a scenario..." />
                  </SelectTrigger>
                  <SelectContent>
                    {SCENARIO_OPTIONS.map((scenario) => (
                      <SelectItem key={scenario.id} value={scenario.id}>
                        <span>{scenario.icon} {scenario.label}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button
                onClick={handleAnalyze}
                disabled={!selectedCharacter || !selectedScenario || generateNarrative.isPending}
                className="w-full bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500"
              >
                {generateNarrative.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Generating Futures...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Generate Futures Contract
                  </>
                )}
              </Button>

              {selectedCharacter && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="p-3 rounded-lg bg-slate-800/30 border border-slate-700/50"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {selectedCharacter.name}
                    </span>
                    <Badge className="bg-pink-500/20 text-pink-300">
                      Power: {selectedCharacter.totalPower}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span>Publisher: {selectedCharacter.publisher}</span>
                    <span className={selectedCharacter.priceChange >= 0 ? 'text-green-400' : 'text-red-400'}>
                      {selectedCharacter.priceChange >= 0 ? '+' : ''}{selectedCharacter.priceChange?.toFixed(1)}%
                    </span>
                  </div>
                </motion.div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3"
            >
              <div className="p-3 rounded-lg bg-gradient-to-br from-pink-950/40 to-purple-950/30 border border-pink-500/30">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-pink-400" />
                    <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
                      Futures Contract
                    </span>
                  </div>
                  <Badge className={getSentimentColor(futuresContract.marketSentiment)}>
                    {futuresContract.marketSentiment.toUpperCase()}
                  </Badge>
                </div>
                
                <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                  {SCENARIO_OPTIONS.find(s => s.id === selectedScenario)?.icon} {futuresContract.scenarioName}
                </p>

                <div className="grid grid-cols-3 gap-2 mb-3">
                  <div className="text-center p-2 rounded bg-slate-800/50">
                    <Percent className="w-3 h-3 mx-auto mb-1 text-blue-400" />
                    <p className="text-lg text-white">{futuresContract.probability}%</p>
                    <p className="text-[10px] text-muted-foreground">Probability</p>
                  </div>
                  <div className="text-center p-2 rounded bg-slate-800/50">
                    <ArrowUpRight className="w-3 h-3 mx-auto mb-1 text-green-400" />
                    <p className="text-lg text-green-400">+{futuresContract.upside}%</p>
                    <p className="text-[10px] text-muted-foreground">Upside</p>
                  </div>
                  <div className="text-center p-2 rounded bg-slate-800/50">
                    <ArrowDownRight className="w-3 h-3 mx-auto mb-1 text-red-400" />
                    <p className="text-lg text-red-400">{futuresContract.downside}%</p>
                    <p className="text-[10px] text-muted-foreground">Downside</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <Zap className="w-3 h-3 text-yellow-400" />
                  <span className="text-muted-foreground">Timeframe:</span>
                  <span className="text-white">{futuresContract.timeframe}</span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-800/30 border border-slate-700/50">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
                    AI Market Analysis
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {futuresContract.narrative}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp className="w-4 h-4 text-green-400" />
                  <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
                    Affected Comics
                  </span>
                </div>
                
                {futuresContract.affectedComics.map((comic, idx) => {
                  const isPositive = comic.predictedChange >= 0;
                  const trend = generateMockTrend(isPositive);
                  
                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.1 }}
                      className="flex items-center justify-between p-2 rounded bg-slate-800/30 secondary-rimlight secondary-pink"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-white truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                          {comic.title}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] text-muted-foreground">
                            Confidence: {comic.confidence.toFixed(0)}%
                          </span>
                          <MiniSparkline trend={trend} positive={isPositive} />
                        </div>
                      </div>
                      <div className="flex items-center gap-1 ml-2">
                        {isPositive ? (
                          <TrendingUp className="w-3 h-3 text-green-400" />
                        ) : (
                          <TrendingDown className="w-3 h-3 text-red-400" />
                        )}
                        <span className={`text-sm ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                          {isPositive ? '+' : ''}{comic.predictedChange.toFixed(1)}%
                        </span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              <div className="p-2 rounded bg-yellow-500/10 border border-yellow-500/30">
                <p className="text-[10px] text-yellow-400 text-center">
                  ⚠️ Speculative analysis only. Not financial advice.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}
