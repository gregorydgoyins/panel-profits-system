/**
 * MARGIN UTILIZATION WIDGET
 * 
 * UI LAYER INVARIANT: The frontend is a renderer, not a calculator.
 * This widget displays server-resolved margin data.
 * It NEVER computes, derives, or estimates margin values.
 * 
 * If server data is unavailable, display "—" not placeholder values.
 */

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, DollarSign, TrendingUp, Loader2 } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { useQuery } from '@tanstack/react-query';

interface MarginData {
  accountEquity: number | null;
  marginUsed: number | null;
  marginAvailable: number | null;
  buyingPower: number | null;
  maintenanceMargin: number | null;
  utilizationPercent: number | null;
}

async function fetchMarginData(): Promise<MarginData> {
  const response = await fetch('/api/margin/utilization');
  if (!response.ok) {
    throw new Error('Failed to fetch margin data');
  }
  return response.json();
}

function formatCurrency(value: number | null): string {
  if (value === null) return '—';
  return `$${value.toLocaleString()}`;
}

export function MarginUtilizationWidget() {
  const { data: marginData, isLoading, error } = useQuery<MarginData>({
    queryKey: ['marginUtilization'],
    queryFn: fetchMarginData,
    staleTime: 30000,
    retry: 1,
  });

  const utilizationPercent = marginData?.utilizationPercent ?? null;
  
  const utilizationLevel = 
    utilizationPercent === null ? 'unknown' :
    utilizationPercent >= 80 ? 'danger' :
    utilizationPercent >= 60 ? 'warning' :
    'safe';

  const getUtilizationColor = () => {
    switch (utilizationLevel) {
      case 'danger': return 'text-red-500';
      case 'warning': return 'text-yellow-500';
      case 'safe': return 'text-green-500';
      default: return 'text-muted-foreground';
    }
  };

  if (isLoading) {
    return (
      <Card className="portfolio-rimlight-hover" data-testid="widget-margin-utilization">
        <CardHeader>
          <CardTitle className="text-lg">Margin Utilization</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error || !marginData) {
    return (
      <Card className="portfolio-rimlight-hover" data-testid="widget-margin-utilization">
        <CardHeader>
          <CardTitle className="text-lg">Margin Utilization</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Margin data unavailable</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="portfolio-rimlight-hover" data-testid="widget-margin-utilization">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">Margin Utilization</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Leverage & buying power
            </p>
          </div>
          <Badge variant="outline" className={getUtilizationColor()}>
            {utilizationPercent !== null ? `${utilizationPercent}% Used` : '—'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm ">Margin Usage</span>
            <span className={`text-2xl  ${getUtilizationColor()}`}>
              {utilizationPercent !== null ? `${utilizationPercent}%` : '—'}
            </span>
          </div>
          {utilizationPercent !== null ? (
            <Progress 
              value={utilizationPercent} 
              className="h-3"
              data-testid="progress-margin-utilization"
            />
          ) : (
            <div className="h-3 bg-muted rounded-full" data-testid="progress-margin-utilization" />
          )}
          <div className="flex justify-between text-xs text-muted-foreground mt-1">
            <span>0%</span>
            <span>Safe Zone</span>
            <span>Warning</span>
            <span>Danger</span>
            <span>100%</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-lg border">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="w-4 h-4 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">Account Equity</p>
            </div>
            <p className="text-xl " data-testid="text-account-equity">
              {formatCurrency(marginData.accountEquity)}
            </p>
          </div>

          <div className="p-3 rounded-lg border">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">Buying Power</p>
            </div>
            <p className="text-xl  text-green-500" data-testid="text-buying-power">
              {formatCurrency(marginData.buyingPower)}
            </p>
          </div>

          <div className="p-3 rounded-lg border bg-yellow-500/10">
            <p className="text-xs text-muted-foreground mb-1">Margin Used</p>
            <p className="text-xl  text-yellow-500" data-testid="text-margin-used">
              {formatCurrency(marginData.marginUsed)}
            </p>
          </div>

          <div className="p-3 rounded-lg border bg-green-500/10">
            <p className="text-xs text-muted-foreground mb-1">Margin Available</p>
            <p className="text-xl  text-green-500" data-testid="text-margin-available">
              {formatCurrency(marginData.marginAvailable)}
            </p>
          </div>
        </div>

        {utilizationLevel !== 'safe' && utilizationLevel !== 'unknown' && (
          <div className={`mt-4 p-3 rounded-lg ${utilizationLevel === 'danger' ? 'bg-red-500/10 border border-red-500/30' : 'bg-yellow-500/10 border border-yellow-500/30'}`}>
            <div className="flex items-start gap-2">
              <AlertTriangle className={`w-4 h-4 mt-0.5 ${utilizationLevel === 'danger' ? 'text-red-500' : 'text-yellow-500'}`} />
              <div className="text-xs">
                <p className={` ${utilizationLevel === 'danger' ? 'text-red-500' : 'text-yellow-500'}`}>
                  {utilizationLevel === 'danger' ? 'Margin Call Risk' : 'High Utilization Warning'}
                </p>
                <p className="text-muted-foreground mt-1">
                  {utilizationLevel === 'danger' 
                    ? `Your margin usage is critically high. Maintain equity above ${formatCurrency(marginData.maintenanceMargin)} to avoid liquidation.`
                    : 'Consider reducing positions or adding funds to increase margin safety.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
