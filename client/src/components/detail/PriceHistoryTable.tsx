import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Calendar, TrendingUp, TrendingDown, Minus, BarChart3, Award } from 'lucide-react';

interface PeriodStats {
  period: string;
  days: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  avg: number | null;
  change: number | null;
  changePercent: number | null;
  volume: number;
  volatility: number | null;
}

interface GradeBreakdown {
  grade: string;
  count: number;
  avg: number;
  high: number;
  low: number;
}

interface PriceHistoryTableProps {
  assetId: string;
  seriesName?: string;
}

export function PriceHistoryTable({ assetId, seriesName }: PriceHistoryTableProps) {
  const cleanSeriesName = (name: string): string => {
    return name
      .replace(/^The\s+/i, '')
      .replace(/\s*\(\d{4}[s]?\)\s*/g, '')
      .replace(/\s*\[\d{4}[s]?\]\s*/g, '')
      .replace(/\s*Vol\.\s*\d+/gi, '')
      .trim();
  };

  const { data, isLoading } = useQuery<{ data: PeriodStats[], gradeBreakdown?: GradeBreakdown[], totalRecords?: number }>({
    queryKey: ['/api/price-stats-all', seriesName],
    queryFn: async () => {
      const series = cleanSeriesName(seriesName || 'Action Comics');
      const res = await fetch(`/api/price-stats-all/${encodeURIComponent(series)}`);
      if (!res.ok) throw new Error('Failed to fetch price stats');
      return res.json();
    },
    enabled: !!seriesName,
  });

  const stats = data?.data || [];
  const gradeBreakdown = data?.gradeBreakdown || [];
  const totalRecords = data?.totalRecords || 0;

  const formatPrice = (price: number | null): string => {
    if (price === null) return '—';
    if (price >= 1000000) return `$${(price / 1000000).toFixed(2)}M`;
    if (price >= 1000) return `$${(price / 1000).toFixed(1)}K`;
    return `$${price.toFixed(2)}`;
  };

  const formatChange = (change: number | null, percent: number | null) => {
    if (change === null || percent === null) return { text: '—', color: 'text-zinc-500', icon: Minus };
    const color = change > 0 ? 'text-green-400' : change < 0 ? 'text-red-400' : 'text-zinc-400';
    const icon = change > 0 ? TrendingUp : change < 0 ? TrendingDown : Minus;
    const sign = change > 0 ? '+' : '';
    const displayChange = Math.abs(change) >= 1000 ? `${sign}${(change / 1000).toFixed(0)}K` : `${sign}${change.toFixed(0)}`;
    return { text: `${displayChange}`, color, icon };
  };

  if (isLoading) {
    return (
      <Card className="bg-[#1A1F2E] border-zinc-800">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <Calendar className="w-4 h-4 text-blue-400" />
            Price History
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-zinc-500 text-sm text-center py-4">Loading price statistics...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#1A1F2E] border-zinc-800">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <Calendar className="w-4 h-4 text-blue-400" />
            Price History
          </div>
          {totalRecords > 0 && (
            <span className="text-xs text-zinc-500">{totalRecords.toLocaleString()} sales</span>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {stats.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-zinc-800/40 rounded-lg p-3">
              <div className="text-xs text-zinc-500 mb-1">High</div>
              <div className="text-green-400 font-medium">{formatPrice(stats[0].high)}</div>
            </div>
            <div className="bg-zinc-800/40 rounded-lg p-3">
              <div className="text-xs text-zinc-500 mb-1">Low</div>
              <div className="text-red-400 font-medium">{formatPrice(stats[0].low)}</div>
            </div>
            <div className="bg-zinc-800/40 rounded-lg p-3">
              <div className="text-xs text-zinc-500 mb-1">Average</div>
              <div className="text-white font-medium">{formatPrice(stats[0].avg)}</div>
            </div>
            <div className="bg-zinc-800/40 rounded-lg p-3">
              <div className="text-xs text-zinc-500 mb-1">Volatility</div>
              <div className="flex items-center gap-1">
                <BarChart3 className="w-3 h-3 text-amber-400" />
                <span className="text-amber-400 font-medium">
                  {stats[0].volatility !== null ? `${(stats[0].volatility * 100).toFixed(0)}%` : '—'}
                </span>
              </div>
            </div>
          </div>
        )}
        
        {gradeBreakdown.length > 0 && (
          <div>
            <div className="flex items-center gap-2 text-sm text-zinc-400 mb-2">
              <Award className="w-4 h-4 text-purple-400" />
              Grade Breakdown
            </div>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {gradeBreakdown.map((grade) => (
                <div key={grade.grade} className="flex items-center justify-between py-1.5 px-2 bg-zinc-800/30 rounded text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-purple-300 font-medium">{grade.grade}</span>
                    <span className="text-zinc-500 text-xs">({grade.count})</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-zinc-400">avg: <span className="text-white">{formatPrice(grade.avg)}</span></span>
                    <span className="text-zinc-500">
                      {formatPrice(grade.low)} - {formatPrice(grade.high)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {stats.length === 0 && gradeBreakdown.length === 0 && (
          <div className="text-zinc-500 text-sm text-center py-4">No price history available</div>
        )}
      </CardContent>
    </Card>
  );
}
