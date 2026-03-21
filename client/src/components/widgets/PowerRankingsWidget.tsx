import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Crown, Zap, Brain, Swords, Shield, Target, TrendingUp, TrendingDown } from 'lucide-react';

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

type SortBy = 'totalPower' | 'intelligence' | 'strength' | 'speed' | 'combat' | 'power';

const getPublisherColor = (publisher: string) => {
  const lower = publisher.toLowerCase();
  if (lower.includes('marvel')) return { bg: 'bg-red-950/40', text: 'text-red-400', border: 'border-red-500/30' };
  if (lower.includes('dc')) return { bg: 'bg-blue-950/40', text: 'text-blue-400', border: 'border-blue-500/30' };
  if (lower.includes('image')) return { bg: 'bg-orange-950/40', text: 'text-orange-400', border: 'border-orange-500/30' };
  if (lower.includes('dark horse')) return { bg: 'bg-gray-950/40', text: 'text-gray-400', border: 'border-gray-500/30' };
  return { bg: 'bg-purple-950/40', text: 'text-purple-400', border: 'border-purple-500/30' };
};

const StatBar = ({ value, max = 100, color }: { value: number; max?: number; color: string }) => (
  <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden flex-1">
    <div 
      className={`h-full rounded-full ${color}`}
      style={{ width: `${Math.min((value / max) * 100, 100)}%` }}
    />
  </div>
);

export function PowerRankingsWidget() {
  const [sortBy, setSortBy] = useState<SortBy>('totalPower');
  const [showCount, setShowCount] = useState(10);

  const { data, isLoading } = useQuery<{ success: boolean; data: SuperheroData[] }>({
    queryKey: ['/api/kaggle/superheroes/top', 50],
    refetchInterval: 60000,
  });

  const heroes = data?.data || [];
  
  const sortedHeroes = [...heroes].sort((a, b) => {
    switch (sortBy) {
      case 'intelligence': return b.intelligence - a.intelligence;
      case 'strength': return b.strength - a.strength;
      case 'speed': return b.speed - a.speed;
      case 'combat': return b.combat - a.combat;
      case 'power': return b.power - a.power;
      default: return b.totalPower - a.totalPower;
    }
  }).slice(0, showCount);

  if (isLoading) {
    return (
      <div className="relative bg-[#1A1F2E] border border-yellow-900/30 rounded-md overflow-hidden">
        <div className="relative p-4 border-b border-yellow-900/30">
          <div className="flex items-center gap-2 text-yellow-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
            <Crown className="h-5 w-5 text-yellow-500" />
            Power Rankings
          </div>
        </div>
        <div className="p-4 space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative bg-[#1A1F2E] border border-yellow-900/30 rounded-md overflow-hidden transition-all duration-300 hover:shadow-lg hover:shadow-yellow-500/20">
      <div className="absolute inset-0 bg-[url('/newsprint-texture.png')] opacity-5 mix-blend-overlay pointer-events-none" />
      
      <div className="relative p-4 border-b border-yellow-900/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-yellow-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
            <Crown className="h-5 w-5 text-yellow-500" />
            Power Rankings
          </div>
          <span className="text-xs text-muted-foreground">{heroes.length} heroes</span>
        </div>
        
        <div className="flex flex-wrap gap-1 mt-3">
          {[
            { key: 'totalPower', label: 'Total', icon: Zap },
            { key: 'intelligence', label: 'INT', icon: Brain },
            { key: 'strength', label: 'STR', icon: Swords },
            { key: 'speed', label: 'SPD', icon: Zap },
            { key: 'combat', label: 'CMB', icon: Shield },
          ].map(({ key, label, icon: Icon }) => (
            <Button
              key={key}
              size="sm"
              variant={sortBy === key ? 'default' : 'ghost'}
              onClick={() => setSortBy(key as SortBy)}
              className="text-xs px-2"
            >
              <Icon className="w-3 h-3 mr-1" />
              {label}
            </Button>
          ))}
        </div>
      </div>

      <div className="relative p-3 space-y-2 max-h-[450px] overflow-y-auto">
        {sortedHeroes.map((hero, index) => {
          const colors = getPublisherColor(hero.publisher);
          return (
            <div 
              key={hero.id}
              className={`p-3 rounded-md ${colors.bg} border ${colors.border} transition-all duration-200 hover:scale-[1.01]`}
            >
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-yellow-500/20 flex items-center justify-center text-yellow-400 font-bold">
                  {index + 1}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-medium text-white truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {hero.name}
                    </h4>
                    <Badge className={`${colors.bg} ${colors.text} border ${colors.border}`} variant="outline">
                      {hero.publisher.replace(' Comics', '')}
                    </Badge>
                  </div>
                  
                  {hero.fullName && hero.fullName !== hero.name && (
                    <p className="text-xs text-muted-foreground truncate">{hero.fullName}</p>
                  )}
                  
                  <div className="grid grid-cols-5 gap-2 mt-2">
                    <div className="flex items-center gap-1">
                      <Brain className="w-3 h-3 text-blue-400" />
                      <StatBar value={hero.intelligence} color="bg-blue-400" />
                      <span className="text-xs text-muted-foreground w-6">{hero.intelligence}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Swords className="w-3 h-3 text-red-400" />
                      <StatBar value={hero.strength} color="bg-red-400" />
                      <span className="text-xs text-muted-foreground w-6">{hero.strength}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Zap className="w-3 h-3 text-yellow-400" />
                      <StatBar value={hero.speed} color="bg-yellow-400" />
                      <span className="text-xs text-muted-foreground w-6">{hero.speed}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Target className="w-3 h-3 text-purple-400" />
                      <StatBar value={hero.power} color="bg-purple-400" />
                      <span className="text-xs text-muted-foreground w-6">{hero.power}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Shield className="w-3 h-3 text-green-400" />
                      <StatBar value={hero.combat} color="bg-green-400" />
                      <span className="text-xs text-muted-foreground w-6">{hero.combat}</span>
                    </div>
                  </div>
                </div>
                
                <div className="text-right flex-shrink-0">
                  <div className="text-sm font-medium text-yellow-400">{hero.totalPower}</div>
                  <div className="text-xs text-muted-foreground">power</div>
                  <div className="text-sm font-medium text-white mt-1">${hero.price.toFixed(0)}</div>
                  <div className={`text-xs flex items-center justify-end gap-1 ${hero.priceChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {hero.priceChange >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {hero.priceChange >= 0 ? '+' : ''}{hero.priceChange.toFixed(1)}%
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative p-3 border-t border-yellow-900/30 flex justify-center gap-2">
        {[10, 25, 50].map(count => (
          <Button
            key={count}
            size="sm"
            variant={showCount === count ? 'default' : 'ghost'}
            onClick={() => setShowCount(count)}
            className="text-xs"
          >
            Top {count}
          </Button>
        ))}
      </div>
    </div>
  );
}

export default PowerRankingsWidget;
