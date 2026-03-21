import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

export function CharacterFrequencyWidget() {
  const { data: comics } = useQuery<any>({
    queryKey: ['/api/comic-covers/random?limit=30'],
    refetchInterval: 60000
  });

  const items = comics?.data || [];
  
  const characterCounts: any = {};
  items.forEach((comic: any) => {
    if (comic.characters && Array.isArray(comic.characters)) {
      comic.characters.forEach((char: string) => {
        characterCounts[char] = (characterCounts[char] || 0) + 1;
      });
    }
  });

  const topCharacters = Object.entries(characterCounts)
    .sort(([, a]: any, [, b]: any) => b - a)
    .slice(0, 5);

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <Users className="w-5 h-5 text-cyan-500" />
          Top Characters
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {topCharacters.length > 0 ? (
          topCharacters.map(([char, count]: any, idx: number) => (
            <div key={idx} className="flex items-center justify-between p-2 hover:bg-slate-700/30 rounded-md transition-colors">
              <p className="text-sm truncate" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                {char}
              </p>
              <span className="text-cyan-500 text-sm font-semibold">{count}x</span>
            </div>
          ))
        ) : (
          <div className="text-center text-gray-400 py-8">
            <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '14px' }}>No character data available</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
