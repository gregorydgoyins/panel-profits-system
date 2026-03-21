import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EyeOff } from 'lucide-react';
import { Link } from 'wouter';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface DarkPoolTrade {
  symbol: string;
  size: number;
  price: number;
  timestamp: string;
  premium: number;
  type: 'buy' | 'sell';
}

export function DarkPoolWidget() {
  const trades: DarkPoolTrade[] = [
    { symbol: 'SPIDEY', size: 250000, price: 118.50, timestamp: '10:34:21', premium: 2.5, type: 'buy' },
    { symbol: 'BATMAN', size: 180000, price: 96.75, timestamp: '10:28:15', premium: 1.8, type: 'sell' },
    { symbol: 'IRONM', size: 320000, price: 142.30, timestamp: '10:22:03', premium: 3.2, type: 'buy' },
    { symbol: 'WWOND', size: 150000, price: 88.90, timestamp: '10:15:47', premium: 1.5, type: 'buy' },
  ];

  return (
    <Card className="h-full !bg-[#1A1F2E] trading-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-dark-pool">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <WidgetInfoButton widgetId="dark-pool" categoryColor="#6366F1" />
            <EyeOff className="h-4 w-4 text-green-500" />
            Dark Pool Activity
          </div>
          <Badge variant="outline" className="text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
            {trades.length} Prints
          </Badge>
        </div>
        <p className="text-muted-foreground text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Off-exchange institutional trades
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="h-full overflow-y-auto space-y-1.5 pr-1">
          {trades.map((trade, idx) => (
            <Link key={idx} href={`/asset/${trade.symbol}`}>
              <div
                className={`p-2 rounded secondary-rimlight ${trade.type === 'buy' ? 'secondary-green bg-green-500/5' : 'secondary-red bg-red-500/5'}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="text-xs px-1.5 py-0" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                      {trade.symbol}
                    </Badge>
                    <Badge className={`text-xs px-1.5 py-0 ${trade.type === 'buy' ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                      {trade.type.toUpperCase()}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">{trade.timestamp}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-muted-foreground">Size</p>
                    <p>{(trade.size / 1000).toFixed(0)}K</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Price</p>
                    <p>${trade.price}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Premium</p>
                    <p className={trade.premium > 2 ? 'text-red-500' : 'text-yellow-500'}>
                      {trade.premium.toFixed(1)}%
                    </p>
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
