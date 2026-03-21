import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Activity, AlertTriangle, TrendingDown, TrendingUp } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';

interface RSIData {
  date: string;
  rsi: number;
  price: number;
}

interface RSIChartProps {
  assetId: string;
  seriesName?: string;
}

export function RSIChart({ assetId, seriesName }: RSIChartProps) {
  const cleanSeriesName = (name: string): string => {
    return name
      .replace(/^The\s+/i, '')
      .replace(/\s*\(\d{4}[s]?\)\s*/g, '')
      .replace(/\s*\[\d{4}[s]?\]\s*/g, '')
      .replace(/\s*Vol\.\s*\d+/gi, '')
      .trim();
  };

  const { data, isLoading } = useQuery<{ data: RSIData[], currentRSI: number }>({
    queryKey: ['/api/technicals/rsi-series', seriesName],
    queryFn: async () => {
      const series = cleanSeriesName(seriesName || 'Action Comics');
      const res = await fetch(`/api/technicals/rsi-series/${encodeURIComponent(series)}?period=14`);
      if (!res.ok) throw new Error('Failed to fetch RSI data');
      return res.json();
    },
    enabled: !!seriesName,
  });

  const chartData = data?.data || [];
  const currentRSI = data?.currentRSI ?? 50;
  const hasMultipleDates = chartData.length > 1 && 
    new Set(chartData.map(d => d.date)).size > 1;

  const getRSIStatus = (rsi: number) => {
    if (rsi >= 70) return { label: 'OVERBOUGHT', color: 'text-red-400', icon: TrendingDown, bg: 'bg-red-500/20' };
    if (rsi <= 30) return { label: 'OVERSOLD', color: 'text-green-400', icon: TrendingUp, bg: 'bg-green-500/20' };
    return { label: 'NEUTRAL', color: 'text-yellow-400', icon: Activity, bg: 'bg-yellow-500/20' };
  };

  const status = getRSIStatus(currentRSI);
  const StatusIcon = status.icon;

  if (isLoading) {
    return (
      <Card className="bg-[#1A1F2E] border-zinc-800">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <Activity className="w-4 h-4 text-purple-400" />
            RSI (14)
          </div>
        </CardHeader>
        <CardContent className="h-[200px] flex items-center justify-center" style={{ minHeight: '200px' }}>
          <span className="text-zinc-500 text-sm">Loading RSI data...</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#1A1F2E] border-zinc-800">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <Activity className="w-4 h-4 text-purple-400" />
            RSI (14-Period)
          </div>
          <div className={`flex items-center gap-1.5 px-2 py-1 rounded ${status.bg}`}>
            <StatusIcon className={`w-3 h-3 ${status.color}`} />
            <span className={`text-xs font-medium ${status.color}`}>{status.label}</span>
            <span className="text-xs text-zinc-400 ml-1">{currentRSI.toFixed(1)}</span>
          </div>
        </div>
      </CardHeader>
      <CardContent style={{ height: '200px', minHeight: '200px', minWidth: '200px' }}>
        {chartData.length > 0 && hasMultipleDates ? (
          <ResponsiveContainer width="100%" height={180} minWidth={200}>
            <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <XAxis 
                dataKey="date" 
                tick={{ fill: '#888', fontSize: 10 }}
                tickFormatter={(val) => new Date(val).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              />
              <YAxis 
                domain={[0, 100]}
                tick={{ fill: '#888', fontSize: 10 }}
                ticks={[0, 30, 50, 70, 100]}
              />
              <Tooltip
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '6px' }}
                labelStyle={{ color: '#94a3b8' }}
                formatter={(value: number) => [`${value.toFixed(1)}`, 'RSI']}
              />
              <ReferenceLine y={70} stroke="#ef4444" strokeDasharray="3 3" label={{ value: 'Overbought', fill: '#ef444480', fontSize: 10 }} />
              <ReferenceLine y={30} stroke="#22c55e" strokeDasharray="3 3" label={{ value: 'Oversold', fill: '#22c55e80', fontSize: 10 }} />
              <ReferenceLine y={50} stroke="#666" strokeDasharray="2 2" />
              <Area
                type="monotone"
                dataKey="rsi"
                stroke="none"
                fill="url(#rsiGradient)"
                fillOpacity={0.3}
              />
              <Line
                type="monotone"
                dataKey="rsi"
                stroke="#a855f7"
                strokeWidth={2}
                dot={false}
              />
              <defs>
                <linearGradient id="rsiGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a855f7" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#a855f7" stopOpacity={0} />
                </linearGradient>
              </defs>
            </ComposedChart>
          </ResponsiveContainer>
        ) : chartData.length > 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4">
            <Activity className="w-6 h-6 text-zinc-600 mb-2" />
            <div className="text-zinc-400 text-sm mb-1">Single Snapshot Data</div>
            <div className="text-zinc-500 text-xs mb-3">
              Price data from {chartData[0]?.date || 'N/A'}
            </div>
            <div className={`text-2xl font-bold ${status.color}`}>
              RSI: {currentRSI.toFixed(1)}
            </div>
            <div className={`text-xs mt-1 ${status.color}`}>{status.label}</div>
          </div>
        ) : (
          <div className="h-full flex items-center justify-center text-zinc-500 text-sm">
            Insufficient data for RSI
          </div>
        )}
      </CardContent>
    </Card>
  );
}
