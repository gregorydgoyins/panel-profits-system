import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Loader2, AlertTriangle, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";
import { Link } from "wouter";

interface Anomaly {
  id: string;
  assetId: number;
  symbol: string;
  assetName: string;
  currentPrice: number;
  anomalyType: "volume_spike" | "price_discontinuity" | "pattern_break" | "volatility_surge";
  severity: "low" | "medium" | "high" | "critical";
  deviationScore: number;
  expectedValue: number;
  actualValue: number;
  probability: number;
  detectedAt: string;
  description: string;
}

export default function AnomalyDetectorWidget() {
  const { data: anomalies, isLoading, error } = useQuery<Anomaly[]>({
    queryKey: ["/api/analytics/anomalies"],
    refetchInterval: 10000,
  });

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical": return "bg-red-500/20 text-red-400 border-red-500/30";
      case "high": return "bg-orange-500/20 text-orange-400 border-orange-500/30";
      case "medium": return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
      default: return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    }
  };

  const getTypeLabel = (type: string) => {
    return type.replace(/_/g, ' ').toUpperCase();
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] analytics-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-anomaly-detector">
      <CardHeader className="pb-1 pt-2 px-3 space-y-0 shrink-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '16pt' }}>
          <AlertTriangle className="h-5 w-5 text-green-500" />
          Time-Series Anomaly Detector
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-3 pb-3 pt-1">
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-red-400" />
        </div>
      ) : error ? (
        <div className="flex items-center justify-center py-8 text-red-400 text-sm">
          Failed to load anomaly detection data
        </div>
      ) : (
        <div className="space-y-2">
          {anomalies?.slice(0, 8).map((anomaly) => (
            <Link
              key={anomaly.id}
              href={`/market-action`}
              className="inner-clickable inner-clickable-analytics block p-0"
              data-testid={`anomaly-${anomaly.id}`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-red-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{anomaly.symbol}</span>
                  <Badge variant="secondary" className={`text-xs h-5 ${getSeverityColor(anomaly.severity)}`} style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                    {anomaly.severity.toUpperCase()}
                  </Badge>
                </div>
                <div className="text-xs text-gray-500">
                  {formatDistanceToNow(new Date(anomaly.detectedAt), { addSuffix: true })}
                </div>
              </div>

              <p className="text-xs text-gray-400 mb-2 truncate">{anomaly.assetName}</p>

              <div className="p-2 rounded bg-black/30 border border-red-900/30 mb-2">
                <div className="text-xs text-gray-400 mb-1">{getTypeLabel(anomaly.anomalyType)}</div>
                <p className="text-xs text-gray-300">{anomaly.description}</p>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-gray-500">Deviation</span>
                  <div className="text-red-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{anomaly.deviationScore.toFixed(2)}σ</div>
                </div>
                <div>
                  <span className="text-gray-500">Expected</span>
                  <div className="text-gray-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{anomaly.expectedValue.toFixed(2)}</div>
                </div>
                <div>
                  <span className="text-gray-500">Actual</span>
                  <div className="text-gray-100" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{anomaly.actualValue.toFixed(2)}</div>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-gray-500">Probability</span>
                <div className="flex items-center gap-2">
                  <div className="w-16 h-1 rounded-full bg-gray-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-red-500 to-orange-500"
                      style={{ width: `${Math.min(100, anomaly.probability * 100)}%` }}
                    />
                  </div>
                  <span className="text-xs text-red-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
                    {(anomaly.probability * 100).toFixed(0)}%
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-gray-800/50 flex items-center justify-between text-xs">
        <span className="text-gray-500">Real-time ML detection</span>
        <span className="text-red-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>{anomalies?.length || 0} anomalies</span>
      </div>
      </CardContent>
    </Card>
  );
}
