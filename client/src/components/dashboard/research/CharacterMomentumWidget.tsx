import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Users, TrendingUp, TrendingDown, Zap, Activity } from 'lucide-react';

interface Character {
  id: string;
  name: string;
  appearances: number;
  isFirstAppearance: boolean;
  coverUrl: string;
  momentum: number;
  volume24h: number;
}

export function CharacterMomentumWidget() {
  const { data } = useQuery<{ success: boolean; data: Character[] }>({
    queryKey: ['/api/characters/momentum?limit=8'],
    refetchInterval: 60000
  });

  const characters = data?.data || [];

  return (
    <Card 
      className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col rounded-lg markets-rimlight-hover" 
      data-testid="widget-character-momentum"
      data-category="markets"
    >
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Users className="w-5 h-5 text-blue-500" />
            Character Momentum
          </div>
          <span style={{ 
            fontSize: '12px', 
            backgroundColor: 'rgba(59, 130, 246, 0.2)', 
            color: 'rgb(96, 165, 250)', 
            border: '1px solid rgba(59, 130, 246, 0.5)', 
            padding: '4px 8px', 
            borderRadius: '4px',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}>
            <Activity className="w-3 h-3" />Live
          </span>
        </div>
        <p className="text-muted-foreground text-sm mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Trending character appearances
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-4 pb-4 pt-2">
        <div 
          className="h-full rounded-md p-2"
          style={{
            border: '2px solid rgba(16, 185, 129, 0.4)',
            transition: 'box-shadow 0.15s, border-color 0.15s'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'rgb(16, 185, 129)';
            e.currentTarget.style.boxShadow = '0 0 0 2px rgb(16, 185, 129)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.4)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        >
          <div className="grid grid-cols-4 gap-2 h-full">
            {characters.slice(0, 8).map((char, idx) => (
              <div 
                key={char.id}
                className="relative rounded-lg overflow-hidden bg-[#252B3C] hover:bg-[#2A3042] transition-colors cursor-pointer group flex flex-col"
                style={{
                  border: '2px solid rgba(251, 113, 133, 0.4)',
                  transition: 'box-shadow 0.15s, border-color 0.15s'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'rgb(251, 113, 133)';
                  e.currentTarget.style.boxShadow = '0 0 0 2px rgb(251, 113, 133)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(251, 113, 133, 0.4)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <div className="aspect-square relative overflow-hidden">
                  {char.coverUrl ? (
                    <img
                      src={char.coverUrl}
                      alt={char.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-blue-900/30 to-blue-800/30 flex items-center justify-center">
                      <Users className="w-8 h-8 text-blue-500/50" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                  
                  <div className="absolute top-1 left-1 bg-blue-600/90 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
                    {idx + 1}
                  </div>
                  
                  {char.isFirstAppearance && (
                    <div className="absolute top-1 right-1">
                      <Zap className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                    </div>
                  )}
                </div>
                
                <div className="p-2 flex-1 flex flex-col justify-between">
                  <p className="text-white text-xs font-medium truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {char.name}
                  </p>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-muted-foreground text-[10px]">
                      {char.appearances} apps
                    </span>
                    <div className={`flex items-center gap-0.5 text-[10px] font-semibold ${char.momentum >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {char.momentum >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      {Math.abs(char.momentum).toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
