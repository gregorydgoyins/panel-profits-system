import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Zap } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';

interface MarvelMap {
  id: string;
  name: string;
  universe: string;
  connectionCount: number;
  keyCharacters: string[];
  significance: number;
}

export function MarvelMapsWidget() {
  const { data: marvelmaps } = useQuery<{ data: MarvelMap[] }>({
    queryKey: ['/api/marvelmaps/top?limit=8'],
    refetchInterval: 60000
  });

  const items = marvelmaps?.data || [];

  return (
    <Card className="h-full !bg-[#1A1F2E] analytics-rimlight-hover overflow-hidden flex flex-col">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
          <Zap className="w-5 h-5 text-yellow-500" />
          Marvel Universe Connections
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1 space-y-3">
        {items.length > 0 ? (
          items.map((map) => (
            <div key={map.id} className="p-3 bg-gray-900/40 rounded-lg secondary-rimlight secondary-yellow">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h4 className="font-semibold text-sm text-white" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                    {map.name}
                  </h4>
                  <p className="text-xs text-gray-400 mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                    {map.universe}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-yellow-500" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                    {map.connectionCount}
                  </p>
                  <p className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                    connections
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {map.keyCharacters.slice(0, 3).map((char, idx) => (
                  <span key={idx} className="px-2 py-1 text-xs bg-purple-900/40 text-purple-200 rounded" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                    {char}
                  </span>
                ))}
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-8 text-gray-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
            Loading Marvel connections...
          </div>
        )}
      </CardContent>
    </Card>
  );
}
