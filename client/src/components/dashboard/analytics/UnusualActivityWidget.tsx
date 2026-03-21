import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, TrendingUp, Volume2 } from 'lucide-react';
import { Link } from 'wouter';

interface UnusualActivity {
  symbol: string;
  type: 'options' | 'volume' | 'price';
  description: string;
  severity: 'high' | 'medium' | 'low';
  timestamp: string;
  details: string;
}

export function UnusualActivityWidget() {
  const activities: UnusualActivity[] = [
    { symbol: 'SPIDEY', type: 'options', description: 'Massive call buying detected', severity: 'high', timestamp: '2m ago', details: '5,000 calls @ $120 strike' },
    { symbol: 'BATMAN', type: 'volume', description: '10x average volume spike', severity: 'high', timestamp: '5m ago', details: '2.5M shares traded' },
    { symbol: 'IRONM', type: 'price', description: 'Unusual price movement', severity: 'medium', timestamp: '8m ago', details: '+12% in 5 minutes' },
    { symbol: 'WWOND', type: 'options', description: 'Put/Call ratio spike', severity: 'medium', timestamp: '12m ago', details: 'P/C ratio: 3.2' },
  ];

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high': return 'bg-red-500/10 border-red-500/30';
      case 'medium': return 'bg-yellow-500/10 border-yellow-500/30';
      case 'low': return 'bg-blue-500/10 border-blue-500/30';
      default: return 'bg-muted';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'options': return <TrendingUp className="w-3 h-3" />;
      case 'volume': return <Volume2 className="w-3 h-3" />;
      case 'price': return <AlertTriangle className="w-3 h-3" />;
      default: return null;
    }
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] markets-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-unusual-activity">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
            <AlertTriangle className="h-4 w-4 text-green-500" />
            Unusual Activity Scanner
          </div>
          <Badge variant="outline" className="text-xs text-red-500" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
            {activities.filter(a => a.severity === 'high').length} Alerts
          </Badge>
        </div>
        <p className="text-muted-foreground text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Real-time anomaly detection
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
        <div className="h-full overflow-y-auto space-y-1.5 pr-1">
          {activities.map((activity, idx) => (
            <Link key={idx} href={`/asset/${activity.symbol}`}>
              <div
                className={`p-2 rounded border cursor-pointer hover:border-green-500/50 transition-colors ${getSeverityColor(activity.severity)}`}
              >
                <div className="flex items-start gap-2">
                  <div className="shrink-0 mt-0.5">
                    {getTypeIcon(activity.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <Badge variant="outline" className="text-xs px-1.5 py-0" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                        {activity.symbol}
                      </Badge>
                      <Badge className="text-xs px-1.5 py-0 capitalize">
                        {activity.type}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{activity.timestamp}</span>
                    </div>
                    <p className="text-xs mb-0.5">{activity.description}</p>
                    <p className="text-xs text-muted-foreground">{activity.details}</p>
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
