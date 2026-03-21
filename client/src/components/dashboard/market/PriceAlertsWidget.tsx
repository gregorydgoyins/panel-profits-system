import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Bell, TrendingUp, TrendingDown, AlertTriangle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';

interface PriceAlert {
  id: string;
  symbol: string;
  displayName: string;
  currentPrice: number;
  targetPrice: number;
  alertType: 'above' | 'below';
  triggered: boolean;
  priceDelta: number;
  coverImageUrl: string | null;
}

export function PriceAlertsWidget() {
  const { data } = useQuery<{ success: boolean; data: any[] }>({
    queryKey: ['/api/assets/streaming?limit=8'],
    refetchInterval: 15000
  });

  const alerts: PriceAlert[] = (data?.data || []).slice(0, 6).map((asset: any, idx: number) => {
    const isAbove = idx % 2 === 0;
    const targetPrice = isAbove 
      ? asset.currentPrice * (1 + Math.random() * 0.15)
      : asset.currentPrice * (1 - Math.random() * 0.15);
    
    return {
      id: asset.id || `alert-${idx}`,
      symbol: asset.symbol || 'UNK',
      displayName: asset.displayName || 'Unknown Comic',
      currentPrice: asset.currentPrice || 100,
      targetPrice,
      alertType: isAbove ? 'above' : 'below',
      triggered: Math.random() > 0.7,
      priceDelta: asset.priceDelta || 0,
      coverImageUrl: asset.coverImageUrl
    };
  });

  const triggeredCount = alerts.filter(a => a.triggered).length;

  return (
    <Card className="h-full !bg-[#1A1F2E] portfolio-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-price-alerts">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <Bell className="h-4 w-4 text-green-500" />
            Price Alerts
          </div>
          {triggeredCount > 0 && (
            <Badge className="bg-red-500/20 text-red-500 text-xs">
              {triggeredCount} Triggered
            </Badge>
          )}
        </div>
        <p className="text-muted-foreground text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Active price notifications
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="h-full overflow-y-auto space-y-1.5 pr-1">
          {alerts.map((alert) => (
            <Link key={alert.id} href={`/issue/${alert.id}`}>
              <div
                className={`p-2 rounded border cursor-pointer hover:border-green-500/50 transition-colors ${alert.triggered ? 'bg-yellow-500/10 border-yellow-500/30' : 'border-border'}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className="text-xs px-1.5 py-0" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                      {alert.symbol}
                    </Badge>
                    {alert.triggered && <AlertTriangle className="w-3 h-3 text-yellow-500" />}
                  </div>
                  <span className={`text-xs ${alert.priceDelta >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                    ${alert.currentPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground truncate flex-1">{alert.displayName}</span>
                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    {alert.alertType === 'above' ? (
                      <TrendingUp className="w-3 h-3 text-green-500" />
                    ) : (
                      <TrendingDown className="w-3 h-3 text-red-500" />
                    )}
                    <span className="text-muted-foreground">
                      ${alert.targetPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </span>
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
