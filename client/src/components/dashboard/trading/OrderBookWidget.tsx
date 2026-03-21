import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BookOpen } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link } from 'wouter';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface OrderLevel {
  price: number;
  quantity: number;
  total: number;
}

export function OrderBookWidget() {
  const { data } = useQuery<{ success: boolean; data: any[] }>({
    queryKey: ['/api/assets/streaming?limit=1'],
    refetchInterval: 5000
  });

  const asset = data?.data?.[0];
  const assetId = asset?.id;
  const basePrice = asset?.currentPrice || 2500;
  const symbol = asset?.symbol || 'ASM#300';

  const { bids, asks } = useMemo(() => {
    const bidLevels: OrderLevel[] = [];
    const askLevels: OrderLevel[] = [];
    
    for (let i = 0; i < 5; i++) {
      const bidPrice = basePrice * (1 - (i + 1) * 0.008 - Math.random() * 0.005);
      const askPrice = basePrice * (1 + (i + 1) * 0.008 + Math.random() * 0.005);
      const bidQty = Math.floor(Math.random() * 15) + 1;
      const askQty = Math.floor(Math.random() * 15) + 1;
      
      bidLevels.push({ price: bidPrice, quantity: bidQty, total: bidPrice * bidQty });
      askLevels.push({ price: askPrice, quantity: askQty, total: askPrice * askQty });
    }
    
    return { bids: bidLevels, asks: askLevels.reverse() };
  }, [basePrice]);

  const maxTotal = Math.max(...bids.map(b => b.total), ...asks.map(a => a.total));

  return (
    <Card className="h-full !bg-[#1A1F2E] trading-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-order-book">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <WidgetInfoButton widgetId="order-book" categoryColor="#6366F1" />
            <BookOpen className="h-4 w-4 text-green-500" />
            Order Book
          </div>
          <Link href={assetId ? `/issue/${assetId}` : '#'}>
            <Badge variant="outline" className="text-xs cursor-pointer hover:border-green-500/50 transition-colors">
              {symbol}
            </Badge>
          </Link>
        </div>
        <p className="text-muted-foreground text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Live bid/ask depth
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="h-full flex flex-col">
          <div className="grid grid-cols-3 text-[10px] text-muted-foreground mb-1 px-1">
            <span>Price</span>
            <span className="text-center">Qty</span>
            <span className="text-right">Total</span>
          </div>
          
          <div className="flex-1 overflow-hidden flex flex-col gap-0.5">
            {asks.map((ask, idx) => (
              <div key={`ask-${idx}`} className="relative">
                <div 
                  className="absolute right-0 top-0 bottom-0 bg-red-500/10"
                  style={{ width: `${(ask.total / maxTotal) * 100}%` }}
                />
                <div className="grid grid-cols-3 text-[10px] relative z-10 px-1 py-0.5">
                  <span className="text-red-500">${ask.price.toFixed(0)}</span>
                  <span className="text-center">{ask.quantity}</span>
                  <span className="text-right text-muted-foreground">${(ask.total / 1000).toFixed(1)}K</span>
                </div>
              </div>
            ))}
            
            <div className="text-center py-1 border-y border-border my-0.5">
              <span className="text-sm text-green-500" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                ${basePrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
            </div>
            
            {bids.map((bid, idx) => (
              <div key={`bid-${idx}`} className="relative">
                <div 
                  className="absolute right-0 top-0 bottom-0 bg-green-500/10"
                  style={{ width: `${(bid.total / maxTotal) * 100}%` }}
                />
                <div className="grid grid-cols-3 text-[10px] relative z-10 px-1 py-0.5">
                  <span className="text-green-500">${bid.price.toFixed(0)}</span>
                  <span className="text-center">{bid.quantity}</span>
                  <span className="text-right text-muted-foreground">${(bid.total / 1000).toFixed(1)}K</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
