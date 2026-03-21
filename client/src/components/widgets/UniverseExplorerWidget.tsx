import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Globe, TrendingUp, TrendingDown, Users, Eye, Sparkles } from 'lucide-react';

interface KaggleCharacter {
  id: string;
  name: string;
  identity: string;
  alignment: string;
  eyes: string;
  hair: string;
  sex: string;
  alive: string;
  appearances: number;
  firstAppeared: string;
  planet: string;
  universe: string;
  publisher: string;
  price: number;
  priceChange: number;
}

type Publisher = 'Marvel' | 'DC' | 'All';

const getPublisherColor = (publisher: string) => {
  if (publisher === 'Marvel' || publisher === 'Marvel Comics') {
    return { border: 'border-red-500/50', bg: 'bg-red-950/40', text: 'text-red-400', badge: 'bg-red-500/20 text-red-400 border-red-500/30' };
  }
  if (publisher === 'DC' || publisher === 'DC Comics') {
    return { border: 'border-blue-500/50', bg: 'bg-blue-950/40', text: 'text-blue-400', badge: 'bg-blue-500/20 text-blue-400 border-blue-500/30' };
  }
  return { border: 'border-purple-500/50', bg: 'bg-purple-950/40', text: 'text-purple-400', badge: 'bg-purple-500/20 text-purple-400 border-purple-500/30' };
};

const getAlignmentStyle = (alignment: string) => {
  switch (alignment?.toLowerCase()) {
    case 'good': return 'text-green-400 bg-green-950/30 border-green-500/30';
    case 'bad': return 'text-red-400 bg-red-950/30 border-red-500/30';
    case 'neutral': return 'text-yellow-400 bg-yellow-950/30 border-yellow-500/30';
    default: return 'text-gray-400 bg-gray-950/30 border-gray-500/30';
  }
};

export function UniverseExplorerWidget() {
  const [selectedPublisher, setSelectedPublisher] = useState<Publisher>('All');
  const [page, setPage] = useState(0);
  const pageSize = 8;

  const { data: marvelData, isLoading: marvelLoading } = useQuery<{ success: boolean; data: KaggleCharacter[] }>({
    queryKey: ['/api/kaggle/characters/marvel', 50],
    refetchInterval: 60000,
  });

  const { data: dcData, isLoading: dcLoading } = useQuery<{ success: boolean; data: KaggleCharacter[] }>({
    queryKey: ['/api/kaggle/characters/dc', 50],
    refetchInterval: 60000,
  });

  const { data: statsData } = useQuery<{ success: boolean; data: { totalCharacters: number; marvelCount: number; dcCount: number; superheroCount: number } }>({
    queryKey: ['/api/kaggle/stats'],
    refetchInterval: 120000,
  });

  const isLoading = marvelLoading || dcLoading;
  
  const allCharacters = [
    ...(marvelData?.data || []),
    ...(dcData?.data || [])
  ].sort((a, b) => b.appearances - a.appearances);

  const filteredCharacters = selectedPublisher === 'All' 
    ? allCharacters 
    : allCharacters.filter(c => c.universe === selectedPublisher);

  const paginatedCharacters = filteredCharacters.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.ceil(filteredCharacters.length / pageSize);

  if (isLoading) {
    return (
      <div className="relative bg-[#1A1F2E] border border-purple-900/30 rounded-md overflow-hidden">
        <div className="relative p-4 border-b border-purple-900/30">
          <div className="flex items-center gap-2 text-purple-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
            <Globe className="h-5 w-5 text-purple-500" />
            Universe Explorer
          </div>
        </div>
        <div className="p-4 space-y-3">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative bg-[#1A1F2E] border border-purple-900/30 rounded-md overflow-hidden transition-all duration-300 hover:shadow-lg hover:shadow-purple-500/20">
      <div className="absolute inset-0 bg-[url('/newsprint-texture.png')] opacity-5 mix-blend-overlay pointer-events-none" />
      
      <div className="relative p-4 border-b border-purple-900/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-purple-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
            <Globe className="h-5 w-5 text-purple-500" />
            Universe Explorer
          </div>
          <div className="flex items-center gap-2">
            {statsData?.data && (
              <span className="text-xs text-muted-foreground">
                {statsData.data.totalCharacters.toLocaleString()} characters
              </span>
            )}
          </div>
        </div>
        
        <div className="flex gap-1 mt-3">
          {(['All', 'Marvel', 'DC'] as Publisher[]).map(pub => (
            <Button
              key={pub}
              size="sm"
              variant={selectedPublisher === pub ? 'default' : 'ghost'}
              onClick={() => { setSelectedPublisher(pub); setPage(0); }}
              className="text-xs"
            >
              {pub}
              {pub !== 'All' && statsData?.data && (
                <span className="ml-1 opacity-60">
                  ({pub === 'Marvel' ? statsData.data.marvelCount : statsData.data.dcCount})
                </span>
              )}
            </Button>
          ))}
        </div>
      </div>

      <div className="relative p-3 space-y-2 max-h-[400px] overflow-y-auto">
        {paginatedCharacters.map((char) => {
          const colors = getPublisherColor(char.publisher);
          return (
            <div 
              key={char.id}
              className={`p-3 rounded-md ${colors.bg} border ${colors.border} transition-all duration-200 hover:scale-[1.02] cursor-pointer`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-medium text-white truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {char.name}
                    </h4>
                    <Badge className={colors.badge} variant="outline">
                      {char.universe}
                    </Badge>
                    <Badge className={getAlignmentStyle(char.alignment)} variant="outline">
                      {char.alignment}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {char.appearances} appearances
                    </span>
                    <span>{char.firstAppeared}</span>
                    <span className="capitalize">{char.sex}</span>
                  </div>
                </div>
                <div className="text-right flex-shrink-0 ml-3">
                  <div className="text-lg font-medium text-white">${char.price.toFixed(2)}</div>
                  <div className={`text-sm flex items-center justify-end gap-1 ${char.priceChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {char.priceChange >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {char.priceChange >= 0 ? '+' : ''}{char.priceChange.toFixed(2)}%
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative p-3 border-t border-purple-900/30 flex items-center justify-between">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => setPage(p => Math.max(0, p - 1))}
          disabled={page === 0}
        >
          Previous
        </Button>
        <span className="text-xs text-muted-foreground">
          Page {page + 1} of {totalPages}
        </span>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
          disabled={page >= totalPages - 1}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

export default UniverseExplorerWidget;
