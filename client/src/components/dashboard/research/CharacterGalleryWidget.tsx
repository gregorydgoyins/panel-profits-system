import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, TrendingUp, TrendingDown } from 'lucide-react';
import { Link } from 'wouter';

interface Character {
  id: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  price: number;
  priceChange: number;
  tier: string;
}

export function CharacterGalleryWidget() {
  const { data } = useQuery<{ success: boolean; data: Character[] }>({
    queryKey: ['/api/characters/with-images?limit=8'],
    refetchInterval: 60000
  });

  const characters = data?.data || [];

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-character-gallery">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Users className="w-5 h-5 text-green-500" />
            Character Gallery
          </div>
          <Badge variant="outline" className="text-sm px-2 py-1">
            {characters.length} heroes
          </Badge>
        </div>
        <p className="text-muted-foreground text-sm mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Tradeable character assets
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-4 pb-4 pt-2">
        <div className="grid grid-cols-4 grid-rows-2 gap-3 h-full">
          {characters.slice(0, 8).map((char) => (
            <Link key={char.id} href={`/asset/${char.symbol}`}>
              <div className="relative rounded-lg overflow-hidden cursor-pointer group bg-gradient-to-br from-gray-800 to-gray-900 h-full secondary-rimlight secondary-cyan">
                <div className="w-full h-full">
                  {char.imageUrl ? (
                    <img
                      src={char.imageUrl}
                      alt={char.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-purple-900/50 to-blue-900/50">
                      <span className="text-4xl font-bold text-white/60" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {char.name.charAt(0)}
                      </span>
                    </div>
                  )}
                </div>
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent p-3">
                  <p className="text-white text-base font-medium truncate" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {char.name}
                  </p>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-green-400 text-sm font-semibold">
                      ${char.price?.toFixed(0) || '0'}
                    </span>
                    {char.priceChange >= 0 ? (
                      <TrendingUp className="w-4 h-4 text-green-400" />
                    ) : (
                      <TrendingDown className="w-4 h-4 text-red-400" />
                    )}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
