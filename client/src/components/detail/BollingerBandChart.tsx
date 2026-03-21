import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { TrendingUp, Info } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

interface BollingerData {
  date: string;
  price: number;
  sma20: number;
  upperBand: number;
  lowerBand: number;
}

interface BollingerBandChartProps {
  assetId: string;
  seriesName?: string;
  title?: string;
}

export function BollingerBandChart({ assetId, seriesName, title = 'Bollinger Bands' }: BollingerBandChartProps) {
  const cleanSeriesName = (name: string): string => {
    return name
      .replace(/^The\s+/i, '')
      .replace(/\s*\(\d{4}[s]?\)\s*/g, '')
      .replace(/\s*\[\d{4}[s]?\]\s*/g, '')
      .replace(/\s*Vol\.\s*\d+/gi, '')
      .trim();
  };

  const { data, isLoading } = useQuery<{ data: BollingerData[] }>({
    queryKey: ['/api/technicals/bollinger-series', seriesName],
    queryFn: async () => {
      const series = cleanSeriesName(seriesName || 'Action Comics');
      const res = await fetch(`/api/technicals/bollinger-series/${encodeURIComponent(series)}?period=90`);
      if (!res.ok) throw new Error('Failed to fetch Bollinger data');
      return res.json();
    },
    enabled: !!seriesName,
  });

  const chartData = data?.data || [];
  const hasMultipleDates = chartData.length > 1 && 
    new Set(chartData.map(d => d.date)).size > 1;

  if (isLoading) {
    return (
      <Card className="bg-[#1A1F2E] border-zinc-800">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <TrendingUp className="w-4 h-4 text-cyan-400" />
            {title}
          </div>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center" style={{ minHeight: '300px' }}>
          <span className="text-zinc-500 text-sm">Loading chart data...</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#1A1F2E] border-zinc-800">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <TrendingUp className="w-4 h-4 text-cyan-400" />
            {title}
          </div>
          <div className="flex items-center gap-1 text-xs text-zinc-500">
            <Info className="w-3 h-3" />
            <span>20-day SMA, 2σ bands</span>
          </div>
        </div>
      </CardHeader>
      <CardContent style={{ height: '300px', minHeight: '300px', minWidth: '300px' }}>
        {chartData.length > 0 && hasMultipleDates ? (
          <ResponsiveContainer width="100%" height={280} minWidth={200}>
            <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis 
                dataKey="date" 
                tick={{ fill: '#888', fontSize: 10 }}
                tickFormatter={(val) => new Date(val).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              />
              <YAxis 
                tick={{ fill: '#888', fontSize: 10 }}
                tickFormatter={(val) => `$${val.toFixed(0)}`}
                domain={['auto', 'auto']}
              />
              <Tooltip
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '6px' }}
                labelStyle={{ color: '#94a3b8' }}
                formatter={(value: number, name: string) => [
                  `$${value.toFixed(2)}`,
                  name === 'price' ? 'Price' : name === 'sma20' ? 'SMA(20)' : name === 'upperBand' ? 'Upper Band' : 'Lower Band'
                ]}
              />
              <Area
                type="monotone"
                dataKey="upperBand"
                stroke="none"
                fill="#22d3ee20"
                fillOpacity={0.3}
              />
              <Area
                type="monotone"
                dataKey="lowerBand"
                stroke="none"
                fill="#1A1F2E"
                fillOpacity={1}
              />
              <Line
                type="monotone"
                dataKey="upperBand"
                stroke="#22d3ee"
                strokeWidth={1}
                strokeDasharray="3 3"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="lowerBand"
                stroke="#22d3ee"
                strokeWidth={1}
                strokeDasharray="3 3"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="sma20"
                stroke="#f59e0b"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="price"
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : chartData.length > 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4">
            <Info className="w-8 h-8 text-zinc-600 mb-3" />
            <div className="text-zinc-400 text-sm mb-2">Single Snapshot Data</div>
            <div className="text-zinc-500 text-xs mb-4">
              Price data from {chartData[0]?.date || 'N/A'} - time series requires multiple dates
            </div>
            <div className="grid grid-cols-3 gap-4 w-full max-w-md">
              <div className="bg-zinc-800/50 rounded p-2">
                <div className="text-xs text-zinc-500">Latest</div>
                <div className="text-green-400 font-medium">${chartData[chartData.length - 1]?.price?.toLocaleString() || '—'}</div>
              </div>
              <div className="bg-zinc-800/50 rounded p-2">
                <div className="text-xs text-zinc-500">SMA(20)</div>
                <div className="text-amber-400 font-medium">${chartData[chartData.length - 1]?.sma20?.toLocaleString() || '—'}</div>
              </div>
              <div className="bg-zinc-800/50 rounded p-2">
                <div className="text-xs text-zinc-500">Band Width</div>
                <div className="text-cyan-400 font-medium">
                  {chartData[chartData.length - 1]?.upperBand && chartData[chartData.length - 1]?.lowerBand 
                    ? `$${(chartData[chartData.length - 1].upperBand - chartData[chartData.length - 1].lowerBand).toFixed(0)}`
                    : '—'}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="h-full flex items-center justify-center text-zinc-500 text-sm">
            No price history available
          </div>
        )}
      </CardContent>
    </Card>
  );
}
