import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ChevronLeft, ChevronRight, Shield, Zap, Brain, Swords, Target, TrendingUp, TrendingDown, Building2 } from 'lucide-react';
import { Link } from 'wouter';

interface PowerStats {
  intelligence: number;
  strength: number;
  speed: number;
  durability: number;
  power: number;
  combat: number;
}

interface SuperheroCharacter {
  id: string;
  name: string;
  fullName: string;
  aliases: string[];
  publisher: string;
  publisherType: 'DC' | 'Marvel' | 'Indie';
  alignment: string;
  firstAppearance: string;
  imageUrl: string | null;
  powerstats: PowerStats;
  appearance: {
    gender: string;
    race: string;
    height: string;
    weight: string;
    eyeColor: string;
    hairColor: string;
  };
  work: {
    occupation: string;
    base: string;
  };
  connections: {
    groupAffiliation: string;
    relatives: string;
  };
  source: string;
  price: number;
  priceChange: number;
}

const getPublisherColor = (type: string) => {
  switch (type) {
    case 'DC': return { border: 'border-blue-500/50', bg: 'bg-blue-950/40', text: 'text-blue-400', glow: 'shadow-blue-500/30' };
    case 'Marvel': return { border: 'border-red-500/50', bg: 'bg-red-950/40', text: 'text-red-400', glow: 'shadow-red-500/30' };
    default: return { border: 'border-purple-500/50', bg: 'bg-purple-950/40', text: 'text-purple-400', glow: 'shadow-purple-500/30' };
  }
};

const getAlignmentColor = (alignment: string) => {
  switch (alignment?.toLowerCase()) {
    case 'good': return 'text-green-400 bg-green-950/30 border-green-500/30';
    case 'bad': return 'text-red-400 bg-red-950/30 border-red-500/30';
    case 'neutral': return 'text-yellow-400 bg-yellow-950/30 border-yellow-500/30';
    default: return 'text-gray-400 bg-gray-950/30 border-gray-500/30';
  }
};

const PowerStatBar = ({ label, value, icon: Icon, color }: { label: string; value: number; icon: any; color: string }) => (
  <div className="flex items-center gap-2">
    <Icon className={`w-3 h-3 ${color}`} />
    <span className="text-xs text-muted-foreground w-16">{label}</span>
    <div className="flex-1 h-1.5 bg-gray-800 rounded-full overflow-hidden">
      <div 
        className={`h-full rounded-full ${color.replace('text-', 'bg-')}`}
        style={{ width: `${Math.min(value, 100)}%` }}
      />
    </div>
    <span className="text-xs text-muted-foreground w-6 text-right">{value}</span>
  </div>
);

export function DCIndieCharacterWidget() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [searchMode, setSearchMode] = useState<'dc' | 'indie'>('dc');

  const { data: dcData, isLoading: dcLoading } = useQuery<{ success: boolean; data: SuperheroCharacter[] }>({
    queryKey: ['/api/superhero/dc-characters'],
    refetchInterval: 60000,
    staleTime: 30000
  });

  const { data: indieData, isLoading: indieLoading } = useQuery<{ success: boolean; data: SuperheroCharacter[] }>({
    queryKey: ['/api/superhero/indie-characters'],
    refetchInterval: 60000,
    staleTime: 30000
  });

  const isLoading = searchMode === 'dc' ? dcLoading : indieLoading;
  const characters = searchMode === 'dc' ? (dcData?.data || []) : (indieData?.data || []);
  const currentChar = characters[currentIndex];

  const handlePrev = () => {
    setCurrentIndex(prev => prev === 0 ? characters.length - 1 : prev - 1);
  };

  const handleNext = () => {
    setCurrentIndex(prev => prev === characters.length - 1 ? 0 : prev + 1);
  };

  if (isLoading) {
    return (
      <div className="relative bg-[#1A1F2E] border border-blue-900/30 rounded-md overflow-hidden blue-rimlight-hover">
        <div className="absolute inset-0 bg-[url('/newsprint-texture.png')] opacity-5 mix-blend-overlay pointer-events-none" />
        
        <div className="relative p-4 border-b border-blue-900/30">
          <div className="flex items-center gap-2 text-blue-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
            <Building2 className="h-5 w-5 text-blue-500" />
            DC & Indie Universe
          </div>
        </div>

        <div className="relative p-6">
          <div className="flex gap-4">
            <Skeleton className="w-32 h-48 rounded-md flex-shrink-0" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-20 w-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!currentChar) {
    return (
      <div className="relative bg-[#1A1F2E] border border-blue-900/30 rounded-md overflow-hidden blue-rimlight-hover">
        <div className="absolute inset-0 bg-[url('/newsprint-texture.png')] opacity-5 mix-blend-overlay pointer-events-none" />
        
        <div className="relative p-4 border-b border-blue-900/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-blue-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
              <Building2 className="h-5 w-5 text-blue-500" />
              DC & Indie Universe
            </div>
            <div className="flex gap-1">
              <Button 
                size="sm" 
                variant={searchMode === 'dc' ? 'default' : 'ghost'}
                onClick={() => { setSearchMode('dc'); setCurrentIndex(0); }}
                className="text-xs"
              >
                DC
              </Button>
              <Button 
                size="sm" 
                variant={searchMode === 'indie' ? 'default' : 'ghost'}
                onClick={() => { setSearchMode('indie'); setCurrentIndex(0); }}
                className="text-xs"
              >
                Indie
              </Button>
            </div>
          </div>
        </div>

        <div className="relative p-12 flex flex-col items-center justify-center text-center">
          <Building2 className="h-12 w-12 text-blue-500/30 mb-4" />
          <p className="text-blue-300/60 text-sm font-light">
            Loading {searchMode === 'dc' ? 'DC Comics' : 'indie'} characters...
          </p>
        </div>
      </div>
    );
  }

  const pubColors = getPublisherColor(currentChar.publisherType);

  return (
    <div 
      className={`relative bg-[#1A1F2E] border ${pubColors.border} rounded-md overflow-hidden transition-all duration-300 hover:shadow-lg hover:${pubColors.glow}`}
      data-testid="widget-dc-indie-character"
    >
      <div className="absolute inset-0 bg-[url('/newsprint-texture.png')] opacity-5 mix-blend-overlay pointer-events-none" />
      <div className="absolute inset-0 bg-[url('/halftone-pattern.png')] opacity-10 mix-blend-overlay pointer-events-none" />
      
      <div className="relative p-4 border-b border-indigo-900/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-indigo-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
            <Building2 className={`h-5 w-5 ${pubColors.text}`} />
            DC & Indie Universe
          </div>
          <div className="flex gap-1">
            <Button 
              size="sm" 
              variant={searchMode === 'dc' ? 'default' : 'ghost'}
              onClick={() => { setSearchMode('dc'); setCurrentIndex(0); }}
              className="text-xs"
            >
              DC
            </Button>
            <Button 
              size="sm" 
              variant={searchMode === 'indie' ? 'default' : 'ghost'}
              onClick={() => { setSearchMode('indie'); setCurrentIndex(0); }}
              className="text-xs"
            >
              Indie
            </Button>
          </div>
        </div>
      </div>

      <div className="relative p-4">
        <div className="flex gap-4">
          <div className="relative flex-shrink-0">
            {currentChar.imageUrl ? (
              <img 
                src={currentChar.imageUrl} 
                alt={currentChar.name}
                className="w-32 h-48 object-cover rounded-md border border-gray-700"
              />
            ) : (
              <div className={`w-32 h-48 rounded-md ${pubColors.bg} flex items-center justify-center border ${pubColors.border}`}>
                <Shield className={`w-12 h-12 ${pubColors.text}`} />
              </div>
            )}
            <Badge 
              className={`absolute -top-2 -right-2 ${pubColors.bg} ${pubColors.text} border ${pubColors.border}`}
            >
              {currentChar.publisherType}
            </Badge>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between mb-2">
              <div>
                <h3 className="text-lg font-medium text-white truncate" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                  {currentChar.name}
                </h3>
                {currentChar.fullName && currentChar.fullName !== currentChar.name && (
                  <p className="text-xs text-muted-foreground truncate">{currentChar.fullName}</p>
                )}
              </div>
              <Badge className={getAlignmentColor(currentChar.alignment)}>
                {currentChar.alignment}
              </Badge>
            </div>

            <div className="flex items-center gap-2 mb-3">
              <span className="text-lg font-medium text-white">${currentChar.price.toFixed(2)}</span>
              <span className={`text-sm flex items-center gap-1 ${currentChar.priceChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {currentChar.priceChange >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {currentChar.priceChange >= 0 ? '+' : ''}{currentChar.priceChange.toFixed(2)}%
              </span>
            </div>

            <div className="space-y-1.5 mb-3">
              <PowerStatBar label="INT" value={currentChar.powerstats.intelligence} icon={Brain} color="text-blue-400" />
              <PowerStatBar label="STR" value={currentChar.powerstats.strength} icon={Swords} color="text-red-400" />
              <PowerStatBar label="SPD" value={currentChar.powerstats.speed} icon={Zap} color="text-yellow-400" />
              <PowerStatBar label="PWR" value={currentChar.powerstats.power} icon={Target} color="text-purple-400" />
              <PowerStatBar label="CMB" value={currentChar.powerstats.combat} icon={Shield} color="text-green-400" />
            </div>

            {currentChar.connections?.groupAffiliation && currentChar.connections.groupAffiliation !== 'None' && (
              <p className="text-xs text-muted-foreground line-clamp-2">
                <span className="text-gray-500">Teams:</span> {currentChar.connections.groupAffiliation}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-800">
          <Button variant="ghost" size="sm" onClick={handlePrev}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-xs text-muted-foreground">
            {currentIndex + 1} / {characters.length}
          </span>
          <Button variant="ghost" size="sm" onClick={handleNext}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export default DCIndieCharacterWidget;
