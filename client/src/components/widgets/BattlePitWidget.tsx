import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Swords, Zap, Brain, Shield, Target, Crown, Search, RefreshCw, Trophy, Skull, ExternalLink, Sparkles, Loader2, BookOpen } from 'lucide-react';

interface BattleAnalysis {
  winner: string;
  winProbability: number;
  keyAdvantages: string[];
  narrativePreview: string;
  marketImpact: {
    winnerPriceChange: number;
    loserPriceChange: number;
  };
}

interface SuperheroData {
  id: string;
  name: string;
  fullName: string;
  intelligence: number;
  strength: number;
  speed: number;
  durability: number;
  power: number;
  combat: number;
  totalPower: number;
  alignment: string;
  gender: string;
  race: string;
  height: string;
  weight: string;
  occupation: string;
  teamAffiliation: string[];
  publisher: string;
  price: number;
  priceChange: number;
}

const getPublisherColor = (publisher: string) => {
  const lower = publisher.toLowerCase();
  if (lower.includes('marvel')) return { bg: 'bg-red-950/60', text: 'text-red-400', border: 'border-red-500/50', glow: 'shadow-red-500/30', secondary: 'secondary-red' };
  if (lower.includes('dc')) return { bg: 'bg-blue-950/60', text: 'text-blue-400', border: 'border-blue-500/50', glow: 'shadow-blue-500/30', secondary: 'secondary-blue' };
  if (lower.includes('image')) return { bg: 'bg-orange-950/60', text: 'text-orange-400', border: 'border-orange-500/50', glow: 'shadow-orange-500/30', secondary: 'secondary-orange' };
  if (lower.includes('dark horse')) return { bg: 'bg-gray-950/60', text: 'text-gray-400', border: 'border-gray-500/50', glow: 'shadow-gray-500/30', secondary: 'secondary-white' };
  return { bg: 'bg-purple-950/60', text: 'text-purple-400', border: 'border-purple-500/50', glow: 'shadow-purple-500/30', secondary: 'secondary-purple' };
};

const StatCompareBar = ({ 
  label, 
  leftValue, 
  rightValue, 
  icon: Icon, 
  leftColor, 
  rightColor 
}: { 
  label: string; 
  leftValue: number; 
  rightValue: number; 
  icon: any; 
  leftColor: string; 
  rightColor: string;
}) => {
  const leftWins = leftValue > rightValue;
  const rightWins = rightValue > leftValue;
  const tie = leftValue === rightValue;
  
  return (
    <div className="flex items-center gap-2 py-1">
      <div className={`flex items-center gap-1 w-16 justify-end ${leftWins ? 'text-yellow-400 font-bold' : 'text-muted-foreground'}`}>
        <span className="text-sm">{leftValue}</span>
        {leftWins && <Trophy className="w-3 h-3" />}
      </div>
      <div className="flex-1 flex items-center gap-1">
        <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden flex justify-end">
          <div 
            className={`h-full ${leftWins ? 'bg-yellow-500' : leftColor} rounded-r-full`}
            style={{ width: `${Math.min(leftValue, 100)}%` }}
          />
        </div>
        <div className="flex items-center justify-center w-16 gap-1">
          <Icon className={`w-4 h-4 ${tie ? 'text-yellow-400' : 'text-gray-500'}`} />
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
          <div 
            className={`h-full ${rightWins ? 'bg-yellow-500' : rightColor} rounded-l-full`}
            style={{ width: `${Math.min(rightValue, 100)}%` }}
          />
        </div>
      </div>
      <div className={`flex items-center gap-1 w-16 ${rightWins ? 'text-yellow-400 font-bold' : 'text-muted-foreground'}`}>
        {rightWins && <Trophy className="w-3 h-3" />}
        <span className="text-sm">{rightValue}</span>
      </div>
    </div>
  );
};

const FighterCard = ({ 
  hero, 
  side, 
  onSearch, 
  searchQuery, 
  setSearchQuery, 
  searchResults, 
  onSelect,
  isSearching,
  onNavigateToDetail
}: { 
  hero: SuperheroData | null; 
  side: 'left' | 'right';
  onSearch: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  searchResults: SuperheroData[];
  onSelect: (hero: SuperheroData) => void;
  isSearching: boolean;
  onNavigateToDetail: (heroId: string) => void;
}) => {
  const [showSearch, setShowSearch] = useState(false);
  const colors = hero ? getPublisherColor(hero.publisher) : { bg: 'bg-gray-950/60', text: 'text-gray-400', border: 'border-gray-500/50', glow: '', secondary: 'secondary-white' };

  return (
    <div className={`flex-1 ${colors.bg} rounded-lg p-4 relative transition-all duration-300`}>
      {hero ? (
        <>
          {/* Clickable hero section with secondary rimlight */}
          <div 
            className={`secondary-rimlight ${colors.secondary} rounded-lg p-3 mb-3 -mx-1`}
            onClick={() => onNavigateToDetail(hero.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onNavigateToDetail(hero.id)}
          >
            <div className="flex items-start justify-between mb-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                    {hero.name}
                  </h3>
                  <ExternalLink className="w-3 h-3 text-muted-foreground" />
                </div>
                {hero.fullName && hero.fullName !== hero.name && (
                  <p className="text-xs text-muted-foreground">{hero.fullName}</p>
                )}
              </div>
              <Badge className={`${colors.bg} ${colors.text} border ${colors.border}`}>
                {hero.publisher.replace(' Comics', '')}
              </Badge>
            </div>
            
            <div className="text-center mb-3">
              <div className="text-4xl font-bold text-yellow-400" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {hero.totalPower}
              </div>
              <div className="text-xs text-muted-foreground uppercase tracking-wider">Total Power</div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs mb-2">
              <div className="text-muted-foreground">
                <span className="text-gray-500">Race:</span> {hero.race || 'Unknown'}
              </div>
              <div className="text-muted-foreground">
                <span className="text-gray-500">Align:</span> {hero.alignment}
              </div>
            </div>

            {hero.teamAffiliation && hero.teamAffiliation.length > 0 && (
              <div className="text-xs text-muted-foreground line-clamp-1">
                <span className="text-gray-500">Teams:</span> {hero.teamAffiliation.slice(0, 2).join(', ')}
              </div>
            )}
          </div>

          <Button 
            variant="ghost" 
            size="sm" 
            className="w-full"
            onClick={() => setShowSearch(true)}
          >
            <RefreshCw className="w-3 h-3 mr-1" />
            Change Fighter
          </Button>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center h-48">
          <Skull className="w-12 h-12 text-gray-600 mb-3" />
          <p className="text-muted-foreground mb-3">Select a fighter</p>
          <Button variant="outline" onClick={() => setShowSearch(true)}>
            <Search className="w-4 h-4 mr-2" />
            Find Hero
          </Button>
        </div>
      )}

      {showSearch && (
        <div className="absolute inset-0 bg-[#1A1F2E]/95 rounded-lg p-4 z-10 flex flex-col">
          <div className="flex gap-2 mb-3">
            <Input
              placeholder="Search heroes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onSearch()}
              className="flex-1"
              autoFocus
            />
            <Button onClick={onSearch} disabled={isSearching}>
              <Search className="w-4 h-4" />
            </Button>
            <Button variant="ghost" onClick={() => setShowSearch(false)}>✕</Button>
          </div>
          
          <div className="flex-1 overflow-y-auto space-y-1">
            {searchResults.map(result => {
              const resultColors = getPublisherColor(result.publisher);
              return (
                <button
                  key={result.id}
                  onClick={() => { onSelect(result); setShowSearch(false); }}
                  className={`w-full text-left p-2 rounded ${resultColors.bg} border ${resultColors.border} hover:scale-[1.02] transition-transform`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-white">{result.name}</span>
                    <span className={`text-xs ${resultColors.text}`}>{result.publisher.replace(' Comics', '')}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Power: {result.totalPower} | {result.alignment}
                  </div>
                </button>
              );
            })}
            {searchResults.length === 0 && searchQuery && !isSearching && (
              <p className="text-center text-muted-foreground py-4">No heroes found</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export function BattlePitWidget() {
  const [, setLocation] = useLocation();
  const [leftFighter, setLeftFighter] = useState<SuperheroData | null>(null);
  const [rightFighter, setRightFighter] = useState<SuperheroData | null>(null);
  const [leftSearch, setLeftSearch] = useState('');
  const [rightSearch, setRightSearch] = useState('');
  const [leftResults, setLeftResults] = useState<SuperheroData[]>([]);
  const [rightResults, setRightResults] = useState<SuperheroData[]>([]);
  const [isSearchingLeft, setIsSearchingLeft] = useState(false);
  const [isSearchingRight, setIsSearchingRight] = useState(false);
  const [battleAnalysis, setBattleAnalysis] = useState<BattleAnalysis | null>(null);
  const [showNarrative, setShowNarrative] = useState(false);

  const { data: topHeroes } = useQuery<{ success: boolean; data: SuperheroData[] }>({
    queryKey: ['/api/kaggle/superheroes/top', 50],
  });

  const analyzeBattle = useMutation({
    mutationFn: async () => {
      if (!leftFighter || !rightFighter) return null;
      const response = await fetch('/api/ai/analyze-battle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fighter1: {
            name: leftFighter.name,
            publisher: leftFighter.publisher,
            stats: {
              intelligence: leftFighter.intelligence,
              strength: leftFighter.strength,
              speed: leftFighter.speed,
              durability: leftFighter.durability,
              power: leftFighter.power,
              combat: leftFighter.combat
            },
            totalPower: leftFighter.totalPower,
            alignment: leftFighter.alignment
          },
          fighter2: {
            name: rightFighter.name,
            publisher: rightFighter.publisher,
            stats: {
              intelligence: rightFighter.intelligence,
              strength: rightFighter.strength,
              speed: rightFighter.speed,
              durability: rightFighter.durability,
              power: rightFighter.power,
              combat: rightFighter.combat
            },
            totalPower: rightFighter.totalPower,
            alignment: rightFighter.alignment
          }
        })
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (data?.success) {
        setBattleAnalysis(data.data);
      }
    }
  });

  const navigateToDetail = (heroId: string) => {
    setLocation(`/superhero/${heroId}`);
  };

  useEffect(() => {
    if (topHeroes?.data && topHeroes.data.length >= 2 && !leftFighter && !rightFighter) {
      const marvelHero = topHeroes.data.find(h => h.publisher.toLowerCase().includes('marvel'));
      const dcHero = topHeroes.data.find(h => h.publisher.toLowerCase().includes('dc'));
      if (marvelHero) setLeftFighter(marvelHero);
      if (dcHero) setRightFighter(dcHero);
    }
  }, [topHeroes, leftFighter, rightFighter]);

  const searchHeroes = async (query: string, side: 'left' | 'right') => {
    if (!query.trim()) return;
    
    const setSearching = side === 'left' ? setIsSearchingLeft : setIsSearchingRight;
    const setResults = side === 'left' ? setLeftResults : setRightResults;
    
    setSearching(true);
    try {
      const response = await fetch(`/api/kaggle/superheroes/search/${encodeURIComponent(query)}?limit=10`);
      const data = await response.json();
      if (data.success) {
        setResults(data.data);
      }
    } catch (error) {
      console.error('Search failed:', error);
    }
    setSearching(false);
  };

  const randomBattle = () => {
    if (topHeroes?.data && topHeroes.data.length >= 2) {
      const shuffled = [...topHeroes.data].sort(() => Math.random() - 0.5);
      setLeftFighter(shuffled[0]);
      setRightFighter(shuffled[1]);
      setBattleAnalysis(null);
      setShowNarrative(false);
    }
  };

  const calculateWinner = () => {
    if (!leftFighter || !rightFighter) return null;
    
    let leftWins = 0;
    let rightWins = 0;
    
    const stats: (keyof SuperheroData)[] = ['intelligence', 'strength', 'speed', 'durability', 'power', 'combat'];
    stats.forEach(stat => {
      const leftVal = leftFighter[stat] as number;
      const rightVal = rightFighter[stat] as number;
      if (leftVal > rightVal) leftWins++;
      else if (rightVal > leftVal) rightWins++;
    });
    
    if (leftWins > rightWins) return 'left';
    if (rightWins > leftWins) return 'right';
    return 'tie';
  };

  const winner = calculateWinner();
  const leftColors = leftFighter ? getPublisherColor(leftFighter.publisher) : { text: 'text-gray-400' };
  const rightColors = rightFighter ? getPublisherColor(rightFighter.publisher) : { text: 'text-gray-400' };

  return (
    <div className="relative bg-[#1A1F2E] border border-orange-900/30 rounded-md overflow-hidden transition-all duration-300 hover:shadow-lg hover:shadow-orange-500/20">
      <div className="absolute inset-0 bg-[url('/newsprint-texture.png')] opacity-5 mix-blend-overlay pointer-events-none" />
      
      <div className="relative p-4 border-b border-orange-900/30 bg-gradient-to-r from-red-950/30 via-orange-950/30 to-blue-950/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-orange-100" style={{ fontFamily: 'Space Grotesk, sans-serif', fontWeight: '700', fontSize: '22pt' }}>
            <Swords className="h-6 w-6 text-orange-500" />
            BATTLE PIT
          </div>
          <Button variant="outline" size="sm" onClick={randomBattle} className="border-orange-500/30 hover:bg-orange-500/20">
            <RefreshCw className="w-4 h-4 mr-1" />
            Random
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-1">Cross-publisher superhero showdown</p>
      </div>

      <div className="relative p-4">
        <div className="flex gap-4 mb-4">
          <FighterCard
            hero={leftFighter}
            side="left"
            searchQuery={leftSearch}
            setSearchQuery={setLeftSearch}
            searchResults={leftResults}
            onSearch={() => searchHeroes(leftSearch, 'left')}
            onSelect={setLeftFighter}
            isSearching={isSearchingLeft}
            onNavigateToDetail={navigateToDetail}
          />
          
          <div className="flex flex-col items-center justify-center px-2">
            <div className="text-3xl font-black text-orange-500" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              VS
            </div>
            {winner && winner !== 'tie' && (
              <div className={`text-xs mt-2 px-2 py-1 rounded ${winner === 'left' ? leftColors.text : rightColors.text} bg-yellow-500/20`}>
                <Crown className="w-3 h-3 inline mr-1" />
                WINNER
              </div>
            )}
            {winner === 'tie' && (
              <div className="text-xs mt-2 px-2 py-1 rounded text-yellow-400 bg-yellow-500/20">
                DRAW
              </div>
            )}
          </div>
          
          <FighterCard
            hero={rightFighter}
            side="right"
            searchQuery={rightSearch}
            setSearchQuery={setRightSearch}
            searchResults={rightResults}
            onSearch={() => searchHeroes(rightSearch, 'right')}
            onSelect={setRightFighter}
            isSearching={isSearchingRight}
            onNavigateToDetail={navigateToDetail}
          />
        </div>

        {leftFighter && rightFighter && (
          <div className="bg-gray-900/50 rounded-lg p-4 border border-gray-800">
            <h4 className="text-center text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wider">
              Stat Comparison
            </h4>
            <StatCompareBar 
              label="INT" 
              leftValue={leftFighter.intelligence} 
              rightValue={rightFighter.intelligence} 
              icon={Brain}
              leftColor="bg-red-500"
              rightColor="bg-blue-500"
            />
            <StatCompareBar 
              label="STR" 
              leftValue={leftFighter.strength} 
              rightValue={rightFighter.strength} 
              icon={Swords}
              leftColor="bg-red-500"
              rightColor="bg-blue-500"
            />
            <StatCompareBar 
              label="SPD" 
              leftValue={leftFighter.speed} 
              rightValue={rightFighter.speed} 
              icon={Zap}
              leftColor="bg-red-500"
              rightColor="bg-blue-500"
            />
            <StatCompareBar 
              label="DUR" 
              leftValue={leftFighter.durability} 
              rightValue={rightFighter.durability} 
              icon={Shield}
              leftColor="bg-red-500"
              rightColor="bg-blue-500"
            />
            <StatCompareBar 
              label="PWR" 
              leftValue={leftFighter.power} 
              rightValue={rightFighter.power} 
              icon={Target}
              leftColor="bg-red-500"
              rightColor="bg-blue-500"
            />
            <StatCompareBar 
              label="CMB" 
              leftValue={leftFighter.combat} 
              rightValue={rightFighter.combat} 
              icon={Swords}
              leftColor="bg-red-500"
              rightColor="bg-blue-500"
            />
            
            <div className="flex justify-between items-center mt-4 pt-3 border-t border-gray-800">
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-400">{leftFighter.totalPower}</div>
                <div className="text-xs text-muted-foreground">Total Power</div>
              </div>
              <div className="text-center px-4">
                <div className={`text-lg font-bold ${
                  leftFighter.totalPower > rightFighter.totalPower ? leftColors.text :
                  rightFighter.totalPower > leftFighter.totalPower ? rightColors.text :
                  'text-yellow-400'
                }`}>
                  {leftFighter.totalPower > rightFighter.totalPower ? `+${leftFighter.totalPower - rightFighter.totalPower}` :
                   rightFighter.totalPower > leftFighter.totalPower ? `+${rightFighter.totalPower - leftFighter.totalPower}` :
                   'EVEN'}
                </div>
                <div className="text-xs text-muted-foreground">Difference</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-400">{rightFighter.totalPower}</div>
                <div className="text-xs text-muted-foreground">Total Power</div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-gray-800">
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full border-purple-500/30 hover:bg-purple-500/20 text-purple-300"
                onClick={() => analyzeBattle.mutate()}
                disabled={analyzeBattle.isPending}
              >
                {analyzeBattle.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    AI Analyzing Battle...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    AI Battle Analysis
                  </>
                )}
              </Button>

              {battleAnalysis && (
                <div className="mt-3 p-3 rounded-lg bg-gradient-to-br from-purple-950/40 to-indigo-950/30 border border-purple-500/30">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-purple-300">AI Prediction</span>
                    <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30">
                      {battleAnalysis.winProbability}% confidence
                    </Badge>
                  </div>
                  <p className="text-sm text-yellow-400 font-medium mb-2">
                    Winner: {battleAnalysis.winner}
                  </p>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {battleAnalysis.keyAdvantages?.slice(0, 3).map((adv, i) => (
                      <span key={i} className="px-2 py-0.5 rounded text-xs bg-green-500/20 text-green-300">
                        {adv}
                      </span>
                    ))}
                  </div>
                  
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-xs mt-2"
                    onClick={() => setShowNarrative(!showNarrative)}
                  >
                    <BookOpen className="w-3 h-3 mr-1" />
                    {showNarrative ? 'Hide' : 'Show'} Battle Narrative
                  </Button>
                  
                  {showNarrative && battleAnalysis.narrativePreview && (
                    <p className="text-xs text-gray-300 mt-2 italic leading-relaxed">
                      "{battleAnalysis.narrativePreview}"
                    </p>
                  )}

                  {battleAnalysis.marketImpact && (
                    <div className="flex justify-between mt-3 pt-2 border-t border-purple-500/20 text-xs">
                      <span className="text-green-400">
                        Winner: +{battleAnalysis.marketImpact.winnerPriceChange}%
                      </span>
                      <span className="text-red-400">
                        Loser: {battleAnalysis.marketImpact.loserPriceChange}%
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default BattlePitWidget;
