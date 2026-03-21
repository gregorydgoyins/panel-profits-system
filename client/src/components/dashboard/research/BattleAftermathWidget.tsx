import { useState, useEffect, useMemo, forwardRef } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useQuery, useMutation } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Zap, 
  TrendingUp, 
  TrendingDown, 
  Loader2,
  Activity,
  Crown,
  Skull,
  RefreshCw,
  Volume2,
  Sparkles
} from 'lucide-react';
import { Button } from '@/components/ui/button';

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

interface BattleResult {
  id: string;
  winner: SuperheroData;
  loser: SuperheroData;
  timestamp: number;
  battleStats: {
    statDiff: number;
    dominantStat: string;
    closeMatch: boolean;
  };
  marketImpact: {
    winnerPriceChange: number;
    loserPriceChange: number;
    volumeIncrease: number;
  };
  aiInsight?: string;
}

interface AffectedComic {
  title: string;
  priceChange: number;
  isWinnerComic: boolean;
}

const getPublisherColor = (publisher: string) => {
  const lower = publisher.toLowerCase();
  if (lower.includes('marvel')) return { bg: 'bg-red-950/60', text: 'text-red-400', border: 'border-red-500/50', glow: 'shadow-red-500/30' };
  if (lower.includes('dc')) return { bg: 'bg-blue-950/60', text: 'text-blue-400', border: 'border-blue-500/50', glow: 'shadow-blue-500/30' };
  if (lower.includes('image')) return { bg: 'bg-orange-950/60', text: 'text-orange-400', border: 'border-orange-500/50', glow: 'shadow-orange-500/30' };
  return { bg: 'bg-purple-950/60', text: 'text-purple-400', border: 'border-purple-500/50', glow: 'shadow-purple-500/30' };
};

const ShockwaveRipple = ({ isWinner, delay = 0 }: { isWinner: boolean; delay?: number }) => {
  const color = isWinner ? 'rgba(34, 197, 94, 0.4)' : 'rgba(239, 68, 68, 0.4)';
  
  return (
    <motion.div
      className="absolute inset-0 rounded-lg pointer-events-none"
      initial={{ boxShadow: `0 0 0 0px ${color}` }}
      animate={{ 
        boxShadow: [
          `0 0 0 0px ${color}`,
          `0 0 20px 8px ${color}`,
          `0 0 0 0px transparent`
        ]
      }}
      transition={{ 
        duration: 1.5, 
        delay,
        repeat: Infinity,
        repeatDelay: 2
      }}
    />
  );
};

const MarketShockwaveViz = ({ battle }: { battle: BattleResult }) => {
  return (
    <div className="relative h-12 my-2 overflow-hidden rounded-lg bg-gray-900/50">
      <motion.div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        initial={{ scale: 0, opacity: 1 }}
        animate={{ scale: [0, 3, 5], opacity: [1, 0.5, 0] }}
        transition={{ duration: 2, repeat: Infinity, repeatDelay: 1 }}
      >
        <Zap className="w-6 h-6 text-yellow-400" />
      </motion.div>
      
      {[...Array(3)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute left-1/2 top-1/2 w-4 h-4 rounded-full border-2 border-yellow-500/60"
          style={{ transform: 'translate(-50%, -50%)' }}
          initial={{ scale: 0, opacity: 0.8 }}
          animate={{ 
            scale: [0, 8 + i * 2],
            opacity: [0.8, 0]
          }}
          transition={{ 
            duration: 2,
            delay: i * 0.3,
            repeat: Infinity,
            repeatDelay: 1
          }}
        />
      ))}
      
      <motion.div 
        className="absolute left-0 top-0 bottom-0 w-1/2 bg-gradient-to-r from-green-500/20 to-transparent"
        initial={{ x: '-100%' }}
        animate={{ x: '0%' }}
        transition={{ duration: 0.5 }}
      />
      <motion.div 
        className="absolute right-0 top-0 bottom-0 w-1/2 bg-gradient-to-l from-red-500/20 to-transparent"
        initial={{ x: '100%' }}
        animate={{ x: '0%' }}
        transition={{ duration: 0.5 }}
      />
      
      <div className="absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
        <Crown className="w-3 h-3 text-green-400" />
        <span className="text-[10px] text-green-400 font-medium" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
          +{battle.marketImpact.winnerPriceChange.toFixed(1)}%
        </span>
      </div>
      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
        <span className="text-[10px] text-red-400 font-medium" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
          {battle.marketImpact.loserPriceChange.toFixed(1)}%
        </span>
        <Skull className="w-3 h-3 text-red-400" />
      </div>
    </div>
  );
};

interface BattleCardProps {
  battle: BattleResult; 
  onRequestInsight: () => void;
  isLoadingInsight: boolean;
}

const BattleCard = forwardRef<HTMLDivElement, BattleCardProps>(({ battle, onRequestInsight, isLoadingInsight }, ref) => {
  const winnerColors = getPublisherColor(battle.winner.publisher);
  const loserColors = getPublisherColor(battle.loser.publisher);
  
  const affectedComics: AffectedComic[] = [
    { title: `${battle.winner.name} #1`, priceChange: battle.marketImpact.winnerPriceChange * 1.2, isWinnerComic: true },
    { title: `${battle.winner.name}: Origins`, priceChange: battle.marketImpact.winnerPriceChange * 0.8, isWinnerComic: true },
    { title: `${battle.loser.name} #1`, priceChange: battle.marketImpact.loserPriceChange * 0.9, isWinnerComic: false },
    { title: `${battle.loser.name}: Key Issue`, priceChange: battle.marketImpact.loserPriceChange * 0.7, isWinnerComic: false },
  ];

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="relative bg-gray-900/60 rounded-lg p-3 border border-gray-800"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="relative flex-1 p-2 rounded-lg border border-green-500/30 bg-green-950/20">
          <ShockwaveRipple isWinner={true} delay={0} />
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4 text-green-400" />
            <div>
              <p className="text-sm font-bold text-green-300" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {battle.winner.name}
              </p>
              <Badge className={`${winnerColors.bg} ${winnerColors.text} border ${winnerColors.border} text-[10px]`}>
                {battle.winner.publisher.replace(' Comics', '')}
              </Badge>
            </div>
          </div>
          <div className="mt-1 flex items-center gap-1 text-green-400">
            <TrendingUp className="w-3 h-3" />
            <span className="text-xs font-semibold" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              +{battle.marketImpact.winnerPriceChange.toFixed(1)}%
            </span>
          </div>
        </div>
        
        <div className="px-2 flex flex-col items-center">
          <Zap className="w-5 h-5 text-yellow-500" />
          <span className="text-[10px] text-muted-foreground mt-0.5">VS</span>
        </div>
        
        <div className="relative flex-1 p-2 rounded-lg border border-red-500/30 bg-red-950/20 text-right">
          <ShockwaveRipple isWinner={false} delay={0.5} />
          <div className="flex items-center justify-end gap-2">
            <div>
              <p className="text-sm font-bold text-red-300" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {battle.loser.name}
              </p>
              <Badge className={`${loserColors.bg} ${loserColors.text} border ${loserColors.border} text-[10px]`}>
                {battle.loser.publisher.replace(' Comics', '')}
              </Badge>
            </div>
            <Skull className="w-4 h-4 text-red-400" />
          </div>
          <div className="mt-1 flex items-center justify-end gap-1 text-red-400">
            <span className="text-xs font-semibold" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              {battle.marketImpact.loserPriceChange.toFixed(1)}%
            </span>
            <TrendingDown className="w-3 h-3" />
          </div>
        </div>
      </div>
      
      <MarketShockwaveViz battle={battle} />
      
      <div className="grid grid-cols-2 gap-2 mt-2">
        {affectedComics.map((comic, idx) => (
          <motion.div 
            key={idx}
            initial={{ opacity: 0, x: comic.isWinnerComic ? -10 : 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 * idx }}
            className={`text-[10px] p-1.5 rounded ${
              comic.isWinnerComic 
                ? 'bg-green-950/30 border border-green-800/30' 
                : 'bg-red-950/30 border border-red-800/30'
            }`}
          >
            <p className="text-gray-300 truncate" style={{ fontFamily: 'Hind, sans-serif' }}>{comic.title}</p>
            <p className={`font-semibold ${comic.isWinnerComic ? 'text-green-400' : 'text-red-400'}`} 
               style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              {comic.priceChange > 0 ? '+' : ''}{comic.priceChange.toFixed(1)}%
            </p>
          </motion.div>
        ))}
      </div>
      
      {battle.aiInsight ? (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="mt-2 p-2 rounded bg-purple-950/30 border border-purple-800/30"
        >
          <div className="flex items-center gap-1 mb-1">
            <Sparkles className="w-3 h-3 text-purple-400" />
            <span className="text-[10px] text-purple-300 font-medium">AI Market Commentary</span>
          </div>
          <p className="text-[10px] text-gray-300 leading-relaxed" style={{ fontFamily: 'Hind, sans-serif' }}>
            {battle.aiInsight}
          </p>
        </motion.div>
      ) : (
        <Button 
          variant="ghost" 
          size="sm" 
          className="w-full mt-2 h-7 text-purple-300 hover:bg-purple-500/20"
          onClick={onRequestInsight}
          disabled={isLoadingInsight}
        >
          {isLoadingInsight ? (
            <>
              <Loader2 className="w-3 h-3 mr-1 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Sparkles className="w-3 h-3 mr-1" />
              Get AI Insight
            </>
          )}
        </Button>
      )}
      
      <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-800">
        <div className="flex items-center gap-1 text-yellow-400">
          <Volume2 className="w-3 h-3" />
          <span className="text-[10px] font-medium" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            Volume: +{battle.marketImpact.volumeIncrease}%
          </span>
        </div>
        <span className="text-[10px] text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif' }}>
          {new Date(battle.timestamp).toLocaleTimeString()}
        </span>
      </div>
    </motion.div>
  );
});

BattleCard.displayName = 'BattleCard';

const RecentBattlesTicker = ({ battles }: { battles: BattleResult[] }) => {
  return (
    <div className="bg-gray-900/50 rounded-lg p-2 mb-3 overflow-hidden">
      <div className="flex items-center gap-2 mb-1">
        <Activity className="w-3 h-3 text-yellow-400" />
        <span className="text-[10px] text-muted-foreground uppercase tracking-wider" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
          Recent Battles
        </span>
      </div>
      <motion.div 
        className="flex gap-3"
        animate={{ x: [0, -100 * battles.length, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
      >
        {[...battles, ...battles].map((battle, idx) => (
          <div key={idx} className="flex items-center gap-2 shrink-0">
            <span className="text-green-400 text-xs font-medium" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              {battle.winner.name}
            </span>
            <Zap className="w-3 h-3 text-yellow-500" />
            <span className="text-red-400 text-xs font-medium" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
              {battle.loser.name}
            </span>
            <span className="text-[10px] text-muted-foreground">•</span>
          </div>
        ))}
      </motion.div>
    </div>
  );
};

const generateBattle = (heroes: SuperheroData[]): BattleResult | null => {
  if (heroes.length < 2) return null;
  
  const shuffled = [...heroes].sort(() => Math.random() - 0.5);
  const fighter1 = shuffled[0];
  const fighter2 = shuffled[1];
  
  const stats = ['intelligence', 'strength', 'speed', 'durability', 'power', 'combat'] as const;
  let score1 = 0;
  let score2 = 0;
  let dominantStat = 'power';
  let maxDiff = 0;
  
  stats.forEach(stat => {
    const val1 = (fighter1[stat] as number) || 50;
    const val2 = (fighter2[stat] as number) || 50;
    if (val1 > val2) score1++;
    else if (val2 > val1) score2++;
    
    const diff = Math.abs(val1 - val2);
    if (diff > maxDiff) {
      maxDiff = diff;
      dominantStat = stat;
    }
  });
  
  const winner = score1 >= score2 ? fighter1 : fighter2;
  const loser = score1 >= score2 ? fighter2 : fighter1;
  const closeMatch = Math.abs(score1 - score2) <= 1;
  
  const baseWinnerChange = 8 + Math.random() * 15;
  const baseLoserChange = -(4 + Math.random() * 10);
  
  return {
    id: `battle_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    winner,
    loser,
    timestamp: Date.now(),
    battleStats: {
      statDiff: Math.abs(winner.totalPower - loser.totalPower),
      dominantStat,
      closeMatch
    },
    marketImpact: {
      winnerPriceChange: closeMatch ? baseWinnerChange * 0.6 : baseWinnerChange,
      loserPriceChange: closeMatch ? baseLoserChange * 0.5 : baseLoserChange,
      volumeIncrease: Math.round(150 + Math.random() * 200)
    }
  };
};

export function BattleAftermathWidget() {
  const [battles, setBattles] = useState<BattleResult[]>([]);
  const [selectedBattleId, setSelectedBattleId] = useState<string | null>(null);

  const { data: heroesResponse, isLoading } = useQuery<{ success: boolean; data: SuperheroData[] }>({
    queryKey: ['/api/kaggle/superheroes/top?limit=20'],
    refetchInterval: 120000
  });

  const getAIInsight = useMutation({
    mutationFn: async (battle: BattleResult) => {
      const response = await fetch('/api/ai/widget-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          widgetType: 'battle_aftermath',
          context: {
            winner: battle.winner.name,
            loser: battle.loser.name,
            winnerPublisher: battle.winner.publisher,
            loserPublisher: battle.loser.publisher,
            battleStats: battle.battleStats,
            marketImpact: battle.marketImpact
          }
        })
      });
      return response.json();
    },
    onSuccess: (data, variables) => {
      if (data.success && data.data?.insight) {
        setBattles(prev => prev.map(b => 
          b.id === variables.id 
            ? { ...b, aiInsight: data.data.insight }
            : b
        ));
      }
    }
  });

  const heroes = useMemo(() => heroesResponse?.data || [], [heroesResponse]);

  useEffect(() => {
    if (heroes.length >= 2 && battles.length === 0) {
      const initialBattles: BattleResult[] = [];
      for (let i = 0; i < 3; i++) {
        const battle = generateBattle(heroes);
        if (battle) {
          battle.timestamp -= (2 - i) * 60000;
          initialBattles.push(battle);
        }
      }
      setBattles(initialBattles);
    }
  }, [heroes, battles.length]);

  useEffect(() => {
    if (heroes.length < 2) return;
    
    const interval = setInterval(() => {
      const newBattle = generateBattle(heroes);
      if (newBattle) {
        setBattles(prev => [newBattle, ...prev.slice(0, 4)]);
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [heroes]);

  const triggerNewBattle = () => {
    if (heroes.length >= 2) {
      const newBattle = generateBattle(heroes);
      if (newBattle) {
        setBattles(prev => [newBattle, ...prev.slice(0, 4)]);
      }
    }
  };

  const totalVolume = useMemo(() => {
    return battles.reduce((sum, b) => sum + b.marketImpact.volumeIncrease, 0);
  }, [battles]);

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] research-rimlight-hover overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Zap className="w-5 h-5 text-yellow-400" />
            Battle Aftermath Shockboard
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-yellow-400" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] research-rimlight-hover overflow-hidden flex flex-col">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Zap className="w-5 h-5 text-yellow-400" />
            Battle Aftermath Shockboard
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-7 px-2 hover:bg-yellow-500/20"
            onClick={triggerNewBattle}
          >
            <RefreshCw className="w-3 h-3 mr-1" />
            New Battle
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-1" style={{ fontFamily: 'Hind, sans-serif' }}>
          Real-time market impact from superhero battles
        </p>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2">
        {battles.length > 0 && <RecentBattlesTicker battles={battles} />}
        
        <div className="flex items-center justify-between mb-3 p-2 bg-gradient-to-r from-yellow-950/40 to-orange-950/40 rounded-lg border border-yellow-800/30">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-yellow-400" />
            <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif' }}>
              Battle-Induced Volume
            </span>
          </div>
          <span className="text-lg font-bold text-yellow-400" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            +{totalVolume}%
          </span>
        </div>

        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {battles.map((battle) => (
              <BattleCard 
                key={battle.id} 
                battle={battle}
                onRequestInsight={() => {
                  setSelectedBattleId(battle.id);
                  getAIInsight.mutate(battle);
                }}
                isLoadingInsight={getAIInsight.isPending && selectedBattleId === battle.id}
              />
            ))}
          </AnimatePresence>
        </div>

        {battles.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <Zap className="w-12 h-12 mb-2 opacity-30" />
            <p className="text-sm" style={{ fontFamily: 'Hind, sans-serif' }}>No battles recorded yet</p>
            <Button 
              variant="outline" 
              size="sm" 
              className="mt-3"
              onClick={triggerNewBattle}
            >
              Trigger First Battle
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
