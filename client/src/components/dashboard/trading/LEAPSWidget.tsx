import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar, TrendingUp } from 'lucide-react';

interface LEAPSOption {
  symbol: string;
  strike: number;
  expiry: string;
  type: 'CALL' | 'PUT';
  premium: number;
  delta: number;
  iv: number;
  daysToExpiry: number;
}

export function LEAPSWidget() {
  const leaps: LEAPSOption[] = [
    {
      symbol: 'SPIDEY',
      strike: 120,
      expiry: 'Jan 26',
      type: 'CALL',
      premium: 1850,
      delta: 0.68,
      iv: 32.4,
      daysToExpiry: 456
    },
    {
      symbol: 'BATMAN',
      strike: 95,
      expiry: 'Jun 26',
      type: 'CALL',
      premium: 2340,
      delta: 0.72,
      iv: 28.9,
      daysToExpiry: 638
    },
    {
      symbol: 'IRONM',
      strike: 80,
      expiry: 'Dec 25',
      type: 'PUT',
      premium: 980,
      delta: -0.42,
      iv: 35.1,
      daysToExpiry: 365
    },
    {
      symbol: 'WWOND',
      strike: 110,
      expiry: 'Mar 26',
      type: 'CALL',
      premium: 1620,
      delta: 0.61,
      iv: 30.7,
      daysToExpiry: 547
    }
  ];

  return (
    <Card className="!bg-[#1A1F2E] green-rimlight-hover" data-testid="widget-leaps">
      <CardHeader className="pb-3 space-y-0">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
              <Calendar className="h-5 w-5 text-green-500" />
              LEAPS Trading
            </div>
            <p className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '15pt' }}>
              Long-term equity options (1+ year)
            </p>
          </div>
          <Badge variant="outline" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
            <Calendar className="w-3 h-3 mr-1" />
            {leaps.length} Contracts
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {leaps.map((leap, idx) => (
            <div
              key={idx}
              className="p-3 rounded-lg border hover-elevate"
              data-testid={`leaps-${leap.symbol}-${idx}`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                    {leap.symbol}
                  </Badge>
                  <Badge className={leap.type === 'CALL' ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}>
                    {leap.type}
                  </Badge>
                  <span className="text-sm ">${leap.strike}</span>
                </div>
                <div className="text-right">
                  <p className="text-lg ">${leap.premium}</p>
                  <p className="text-xs text-muted-foreground">Premium</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-4">
                  <div>
                    <span className="text-muted-foreground">Expiry:</span>{' '}
                    <span className="">{leap.expiry}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">DTE:</span>{' '}
                    <span className="">{leap.daysToExpiry}d</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div>
                    <span className="text-muted-foreground">Δ:</span>{' '}
                    <span className="">{leap.delta.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">IV:</span>{' '}
                    <span className="">{leap.iv}%</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* LEAPS Info */}
        <div className="mt-4 p-3 rounded-lg bg-blue-500/10 border border-blue-500/30">
          <div className="flex items-start gap-2">
            <TrendingUp className="w-4 h-4 text-blue-500 mt-0.5" />
            <div className="text-xs">
              <p className=" text-blue-500">Long-Term Strategy</p>
              <p className="text-muted-foreground mt-1">
                LEAPS provide leverage for directional plays with reduced time decay. 
                Average DTE: {Math.round(leaps.reduce((sum, l) => sum + l.daysToExpiry, 0) / leaps.length)} days.
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
