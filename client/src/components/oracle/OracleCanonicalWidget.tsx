/**
 * Oracle Canonical Widget
 * 
 * CANON ALIGNMENT: Displays real Oracle data from Supabase.
 * NO PLACEHOLDERS - if data empty, shows explicit "no data" message.
 * 
 * Sources:
 * - /api/oracle/status - System status
 * - /api/oracle/alerts - Active alerts
 * - /api/oracle/confidence - Confidence snapshots
 * - /api/oracle/creators - Creator data
 */

import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, CheckCircle, Activity, Eye, User, AlertCircle, XCircle } from 'lucide-react';

interface OracleStatus {
  success: boolean;
  configured: boolean;
  status?: {
    alerts: { count: number; latest: string | null };
    confidence_snapshots: { count: number; latest: string | null };
    correlations: { count: number; latest: string | null };
  };
  message: string;
}

interface OracleAlert {
  id: string;
  asset_id: string;
  alert_type: string;
  severity: string;
  message: string;
  metadata: Record<string, any> | null;
  created_at: string;
  resolved_at: string | null;
}

interface Creator {
  id: string;
  name: string;
  role: string;
  bio: string | null;
  birth_year: number | null;
}

export function OracleStatusWidget() {
  const { data: status, isLoading } = useQuery<OracleStatus>({
    queryKey: ['oracle-status'],
    queryFn: async () => {
      const res = await fetch('/api/oracle/status');
      return res.json();
    },
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <Card className="bg-black/60 border-white/10">
        <CardContent className="p-4">
          <div className="animate-pulse flex items-center gap-2">
            <Activity className="w-4 h-4 text-white/30" />
            <span className="text-white/30 text-sm">Loading Oracle status...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!status?.success || !status?.configured) {
    return (
      <Card className="bg-black/60 border-yellow-600/30">
        <CardContent className="p-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
            <span className="text-yellow-500 text-sm">Oracle not configured</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  const totalRecords = (status.status?.alerts.count || 0) + 
                       (status.status?.confidence_snapshots.count || 0) + 
                       (status.status?.correlations.count || 0);

  return (
    <Card className="bg-black/60 border-white/10">
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-sm font-medium text-white/80 flex items-center gap-2">
          <Eye className="w-4 h-4" />
          Oracle Status
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-1">
            <div className="text-2xl font-bold text-white">{status.status?.alerts.count || 0}</div>
            <div className="text-xs text-white/40">Alerts</div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-bold text-white">{status.status?.confidence_snapshots.count || 0}</div>
            <div className="text-xs text-white/40">Confidence</div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-bold text-white">{status.status?.correlations.count || 0}</div>
            <div className="text-xs text-white/40">Correlations</div>
          </div>
        </div>
        <div className="mt-3 pt-3 border-t border-white/5">
          <div className="flex items-center gap-2">
            {totalRecords > 0 ? (
              <>
                <CheckCircle className="w-3 h-3 text-green-500" />
                <span className="text-xs text-green-500">Oracle producing data</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3 h-3 text-amber-500" />
                <span className="text-xs text-amber-500">Oracle tables empty - daemons may not be writing yet</span>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function OracleAlertsWidget({ limit = 5 }: { limit?: number }) {
  const { data, isLoading } = useQuery<{ success: boolean; data: OracleAlert[]; count: number }>({
    queryKey: ['oracle-alerts', limit],
    queryFn: async () => {
      const res = await fetch(`/api/oracle/alerts?limit=${limit}`);
      return res.json();
    },
    refetchInterval: 30000,
  });

  if (isLoading) {
    return <div className="animate-pulse h-20 bg-white/5 rounded" />;
  }

  if (!data?.data?.length) {
    return (
      <Card className="bg-black/60 border-white/10">
        <CardContent className="p-4">
          <div className="text-center text-white/40 text-sm">
            No active alerts
          </div>
        </CardContent>
      </Card>
    );
  }

  const getSeverityColor = (severity: string) => {
    switch (severity?.toLowerCase()) {
      case 'critical': return 'bg-red-500/20 text-red-400 border-red-500/30';
      case 'high': return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
      case 'medium': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      default: return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    }
  };

  return (
    <Card className="bg-black/60 border-white/10">
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-sm font-medium text-white/80 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          Oracle Alerts ({data.count})
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0 space-y-2">
        {data.data.map(alert => (
          <div key={alert.id} className="p-2 border border-white/5 rounded bg-black/30">
            <div className="flex items-start gap-2">
              <Badge className={`text-[10px] ${getSeverityColor(alert.severity)}`}>
                {alert.severity}
              </Badge>
              <span className="text-xs text-white/50">{alert.alert_type}</span>
            </div>
            <p className="text-xs text-white/70 mt-1">{alert.message}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function CreatorsWidget({ limit = 10, search }: { limit?: number; search?: string }) {
  const { data, isLoading } = useQuery<{ success: boolean; data: Creator[]; count: number }>({
    queryKey: ['oracle-creators', limit, search],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: String(limit) });
      if (search) params.append('search', search);
      const res = await fetch(`/api/oracle/creators?${params}`);
      return res.json();
    },
  });

  if (isLoading) {
    return <div className="animate-pulse h-40 bg-white/5 rounded" />;
  }

  if (!data?.data?.length) {
    return (
      <Card className="bg-black/60 border-white/10">
        <CardContent className="p-4">
          <div className="text-center text-white/40 text-sm">
            Creator: Unknown (not yet resolved)
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-black/60 border-white/10">
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-sm font-medium text-white/80 flex items-center gap-2">
          <User className="w-4 h-4" />
          Creators ({data.count})
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="space-y-2">
          {data.data.map(creator => (
            <div key={creator.id} className="flex items-start gap-3 p-2 border border-white/5 rounded bg-black/30">
              <div className="w-8 h-8 rounded bg-white/10 flex items-center justify-center text-white/60 text-xs font-bold">
                {creator.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-white/90 truncate">{creator.name}</span>
                  <Badge variant="outline" className="text-[10px] text-white/50 border-white/20">
                    {creator.role}
                  </Badge>
                </div>
                {creator.birth_year && (
                  <span className="text-xs text-white/40">b. {creator.birth_year}</span>
                )}
                {creator.bio && (
                  <p className="text-xs text-white/40 mt-1 line-clamp-2">{creator.bio}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function CanonicalPricesWidget({ limit = 10 }: { limit?: number }) {
  const { data, isLoading } = useQuery<{ success: boolean; data: any[]; count: number; source: string }>({
    queryKey: ['oracle-canonical-prices', limit],
    queryFn: async () => {
      const res = await fetch(`/api/oracle/canonical-prices?limit=${limit}`);
      return res.json();
    },
    refetchInterval: 60000,
  });

  if (isLoading) {
    return <div className="animate-pulse h-40 bg-white/5 rounded" />;
  }

  if (!data?.data?.length) {
    return (
      <Card className="bg-black/60 border-white/10">
        <CardContent className="p-4">
          <div className="text-center text-white/40 text-sm">
            No Hammer-validated prices available
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-black/60 border-white/10">
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-sm font-medium text-white/80 flex items-center gap-2">
          <Activity className="w-4 h-4" />
          Canonical Prices ({data.count})
          <Badge variant="outline" className="text-[10px] text-green-400 border-green-500/30 ml-auto">
            Hammer-validated
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <div className="space-y-1">
          {data.data.slice(0, 10).map(price => (
            <div key={price.id} className="flex items-center justify-between py-1 border-b border-white/5 last:border-0">
              <span className="text-xs text-white/60 font-mono truncate max-w-[200px]">
                {price.asset_id}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-white">
                  ${Number(price.current_price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                {price.day_change_percent !== null && (
                  <span className={`text-[10px] ${price.day_change_percent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {price.day_change_percent >= 0 ? '+' : ''}{Number(price.day_change_percent).toFixed(2)}%
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 pt-2 border-t border-white/5 text-center">
          <span className="text-[10px] text-white/30">Source: {data.source}</span>
        </div>
      </CardContent>
    </Card>
  );
}

export default {
  OracleStatusWidget,
  OracleAlertsWidget,
  CreatorsWidget,
  CanonicalPricesWidget
};
