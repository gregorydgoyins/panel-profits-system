import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Crown, TrendingUp, TrendingDown } from 'lucide-react';
import { Link } from 'wouter';

interface HouseData {
  rank: number;
  name: string;
  performance: number;
  avgReturn: number;
  assets: number;
  volume: string;
  trend: 'up' | 'down' | 'neutral';
}

export function HousePowerRankingsWidget() {
  const houses: HouseData[] = [
    { rank: 1, name: 'House Valor', performance: 12.4, avgReturn: 8.7, assets: 23, volume: '$2.8B', trend: 'up' },
    { rank: 2, name: 'House Industry', performance: 9.8, avgReturn: 7.2, assets: 18, volume: '$2.1B', trend: 'up' },
    { rank: 3, name: 'House Shadow', performance: 6.2, avgReturn: 5.1, assets: 15, volume: '$1.9B', trend: 'down' },
    { rank: 4, name: 'House Wonder', performance: 5.9, avgReturn: 4.8, assets: 12, volume: '$1.4B', trend: 'up' },
    { rank: 5, name: 'House Speed', performance: 3.1, avgReturn: 2.9, assets: 10, volume: '$890M', trend: 'down' },
  ];

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Crown className="w-3 h-3 text-yellow-500" />;
    if (rank === 2) return <Crown className="w-3 h-3 text-gray-400" />;
    if (rank === 3) return <Crown className="w-3 h-3 text-amber-700" />;
    return <span className="text-xs text-muted-foreground">#{rank}</span>;
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-house-rankings">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <Crown className="h-4 w-4 text-green-500" />
            House Power Rankings
          </div>
          <Badge variant="outline" className="text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
            {houses.length} Houses
          </Badge>
        </div>
        <p className="text-muted-foreground text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Inter-house performance comparison
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="h-full overflow-y-auto space-y-1.5 pr-1">
          {houses.map((house) => (
            <Link key={house.name} href={`/house/${house.name.toLowerCase().replace(' ', '-')}`}>
              <div
                className={`flex items-center gap-2 p-2 rounded secondary-rimlight secondary-cyan ${house.rank <= 3 ? 'bg-indigo-500/5' : ''}`}
              >
                <div className="flex items-center justify-center w-5">
                  {getRankIcon(house.rank)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <p className="text-sm truncate">{house.name}</p>
                    {house.trend === 'up' && <TrendingUp className="w-3 h-3 text-green-500 shrink-0" />}
                    {house.trend === 'down' && <TrendingDown className="w-3 h-3 text-red-500 shrink-0" />}
                  </div>
                  <p className="text-xs text-muted-foreground">{house.assets} assets • {house.volume}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-sm ${house.performance >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                    {house.performance >= 0 ? '+' : ''}{house.performance}%
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Avg: {house.avgReturn >= 0 ? '+' : ''}{house.avgReturn}%
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
