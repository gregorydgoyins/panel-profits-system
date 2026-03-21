import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Activity, TrendingUp, TrendingDown, Minus } from 'lucide-react';

function FearGreedMini() {
  const fearGreedScore = 68;
  const sentiment = fearGreedScore >= 75 ? 'Extreme Greed' :
                   fearGreedScore >= 55 ? 'Greed' :
                   fearGreedScore >= 45 ? 'Neutral' :
                   fearGreedScore >= 25 ? 'Fear' : 'Extreme Fear';
  
  const color = fearGreedScore >= 75 ? 'text-red-500' :
                fearGreedScore >= 55 ? 'text-orange-500' :
                fearGreedScore >= 45 ? 'text-yellow-500' :
                fearGreedScore >= 25 ? 'text-blue-500' : 'text-indigo-500';

  return (
    <Card className="flex-1 !bg-[#1A1F2E] analytics-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-fear-greed-mini">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '14pt' }}>
            <Activity className="h-4 w-4 text-green-500" />
            Fear & Greed
          </div>
          <Badge className={`text-xs ${color}`}>{sentiment}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-2 pt-1">
        <div className="flex items-center gap-3">
          <div className="flex-1 text-center">
            <p className={`text-3xl font-bold ${color}`}>{fearGreedScore}</p>
            <p className="text-[10px] text-muted-foreground">/ 100</p>
          </div>
          <div className="relative w-4 h-16 bg-muted rounded-full overflow-hidden border border-border">
            <div className="absolute bottom-0 left-0 right-0 transition-all duration-500" style={{ height: `${fearGreedScore}%` }}>
              <div className="absolute inset-0 bg-gradient-to-t from-indigo-500 via-yellow-500 to-red-500" />
            </div>
          </div>
          <div className="flex-1 space-y-0 text-[9px]">
            <div className="flex justify-between"><span className="text-red-400">Extreme Greed</span></div>
            <div className="flex justify-between"><span className="text-orange-400">Greed</span></div>
            <div className="flex justify-between"><span className="text-yellow-400">Neutral</span></div>
            <div className="flex justify-between"><span className="text-blue-400">Fear</span></div>
            <div className="flex justify-between"><span className="text-indigo-400">Extreme Fear</span></div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MarketMomentumMini() {
  const momentum = 72;
  const trend = momentum >= 60 ? 'Bullish' : momentum >= 40 ? 'Neutral' : 'Bearish';
  const TrendIcon = momentum >= 60 ? TrendingUp : momentum >= 40 ? Minus : TrendingDown;
  const trendColor = momentum >= 60 ? 'text-green-500' : momentum >= 40 ? 'text-yellow-500' : 'text-red-500';

  return (
    <Card className="flex-1 !bg-[#1A1F2E] analytics-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-market-momentum-mini">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '14pt' }}>
            <TrendIcon className={`h-4 w-4 ${trendColor}`} />
            Market Momentum
          </div>
          <Badge className={`text-xs ${trendColor}`}>{trend}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-2 pt-1">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="flex items-baseline gap-1">
              <span className={`text-2xl font-bold ${trendColor}`}>{momentum}%</span>
              <span className="text-[10px] text-muted-foreground">strength</span>
            </div>
            <div className="mt-1 h-2 bg-muted rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-500 ${momentum >= 60 ? 'bg-green-500' : momentum >= 40 ? 'bg-yellow-500' : 'bg-red-500'}`}
                style={{ width: `${momentum}%` }}
              />
            </div>
          </div>
          <div className="text-right space-y-0.5 text-[9px]">
            <div className="text-muted-foreground">24h: <span className="text-green-400">+2.4%</span></div>
            <div className="text-muted-foreground">7d: <span className="text-green-400">+8.1%</span></div>
            <div className="text-muted-foreground">30d: <span className="text-red-400">-1.2%</span></div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function FearGreedStackWidget() {
  return (
    <div className="h-full flex flex-col gap-1.5">
      <FearGreedMini />
      <MarketMomentumMini />
    </div>
  );
}
