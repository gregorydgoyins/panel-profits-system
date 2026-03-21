import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Crown } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';

export function RarityLeaderWidget() {
  const { data: comics } = useQuery<any>({
    queryKey: ['/api/comic-covers/key-issues?limit=20'],
    refetchInterval: 60000
  });

  const items = (comics?.data || [])
    .sort((a: any, b: any) => (b.estimatedValue || 0) - (a.estimatedValue || 0))
    .slice(0, 5);

  return (
    <Card className="h-full !bg-[#1A1F2E] research-rimlight-hover overflow-hidden flex flex-col">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
          <Crown className="w-5 h-5 text-yellow-500" />
          Rarest Comics
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1 space-y-2">
        {items.map((comic: any, idx: number) => (
          <Link key={idx} href={`/issue/${comic.id}`}>
            <div className="flex items-center justify-between p-2 rounded-md transition-colors cursor-pointer secondary-rimlight secondary-green">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <span className="text-yellow-500 font-bold text-lg w-6 text-center">#{idx + 1}</span>
                <div className="min-w-0">
                  <p className="text-sm truncate" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                    {comic.title}
                  </p>
                  <p className="text-xs text-gray-400 truncate" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                    {comic.series}
                  </p>
                </div>
              </div>
              <span className="text-yellow-500 text-sm font-semibold ml-2 flex-shrink-0">${comic.estimatedValue?.toLocaleString()}</span>
            </div>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
