import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Activity } from 'lucide-react';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

export function FearGreedWidget() {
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
    <Card className="h-full !bg-[#1A1F2E] analytics-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-fear-greed">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <WidgetInfoButton widgetId="fear-greed-index" categoryColor="#3B82F6" />
            <Activity className="h-4 w-4 text-green-500" />
            Fear & Greed Index
          </div>
          <Badge className={color}>{sentiment}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="flex items-center gap-4">
          <div className="flex-1 text-center">
            <p className={`text-4xl font-bold ${color}`} data-testid="text-fear-greed-score">{fearGreedScore}</p>
            <p className="text-xs text-muted-foreground">out of 100</p>
          </div>
          <div className="relative w-6 h-20 bg-muted rounded-full overflow-hidden border border-border">
            <div className="absolute bottom-0 left-0 right-0 transition-all duration-500" style={{ height: `${fearGreedScore}%` }}>
              <div className="absolute inset-0 bg-gradient-to-t from-indigo-500 via-yellow-500 to-red-500" />
            </div>
          </div>
          <div className="flex-1 space-y-0.5 text-[10px]">
            <div className="flex justify-between"><span className="text-red-400">Extreme Greed</span><span className="text-muted-foreground">75+</span></div>
            <div className="flex justify-between"><span className="text-orange-400">Greed</span><span className="text-muted-foreground">55-75</span></div>
            <div className="flex justify-between"><span className="text-yellow-400">Neutral</span><span className="text-muted-foreground">45-55</span></div>
            <div className="flex justify-between"><span className="text-blue-400">Fear</span><span className="text-muted-foreground">25-45</span></div>
            <div className="flex justify-between"><span className="text-indigo-400">Extreme Fear</span><span className="text-muted-foreground">0-25</span></div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
