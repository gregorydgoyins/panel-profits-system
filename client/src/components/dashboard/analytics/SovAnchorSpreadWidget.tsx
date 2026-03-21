import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { TrendingUp } from 'lucide-react';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';

interface EraSpread {
  era: string;
  n: number;
  avgSovPrice: number;
  avgAnchorPrice: number;
  avgRatio: number;
  medianRatio: number;
  maxRatio: number;
  minRatio: number;
  invertedCount: number;
}

interface SpreadIssue {
  year: number;
  era: string;
  series: string;
  productName: string;
  sovKey: string;
  anchorKey: string;
  anchorGrade: string;
  sovPriceCents: number;
  anchorPriceCents: number;
  ratio: number;
}

interface SpreadData {
  byEra: EraSpread[];
  widestSpreads: SpreadIssue[];
  invertedSpreads: SpreadIssue[];
}

const ERA_COLORS: Record<string, string> = {
  golden: '#f59e0b',
  atomic: '#f97316',
  silver: '#06b6d4',
  bronze: '#a78858',
  copper: '#b87333',
  modern: '#8b5cf6',
  postmodern: '#ec4899',
  independent: '#10b981',
  unknown: '#6b7280',
};

const ERA_ORDER = ['golden', 'atomic', 'silver', 'bronze', 'copper', 'modern', 'postmodern', 'independent'];

function fmt(cents: number) {
  return '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function seriesLabel(series: string, productName: string) {
  const issueNum = productName.match(/#(\d+)/)?.[1];
  return issueNum ? `${series} #${issueNum}` : productName;
}

export function SovAnchorSpreadWidget() {
  const { data, isLoading } = useQuery<SpreadData>({
    queryKey: ['/api/market/sov-anchor-spread'],
    refetchInterval: 5 * 60 * 1000,
  });

  const byEra = data?.byEra ?? [];
  const sortedEras = byEra.sort((a, b) => ERA_ORDER.indexOf(a.era) - ERA_ORDER.indexOf(b.era));

  const chartOptions: Highcharts.Options = {
    chart: {
      type: 'column',
      backgroundColor: 'transparent',
      style: { fontFamily: 'Hind, sans-serif' },
      height: 220,
    },
    title: { text: '' },
    xAxis: {
      categories: sortedEras.map(e => e.era.charAt(0).toUpperCase() + e.era.slice(1)),
      labels: { style: { color: '#9ca3af', fontSize: '11px', fontWeight: '300' } },
      lineColor: '#374151',
      tickColor: '#374151',
    },
    yAxis: {
      title: { text: 'Median ratio (×)', style: { color: '#6b7280', fontSize: '10px', fontWeight: '300' } },
      gridLineColor: '#1f2937',
      labels: { style: { color: '#9ca3af', fontSize: '10px' }, format: '{value}×' },
    },
    tooltip: {
      backgroundColor: '#111827',
      borderColor: '#374151',
      style: { color: '#e5e7eb', fontFamily: 'Hind, sans-serif', fontSize: '12px' },
      formatter: function (this: Highcharts.TooltipFormatterContextObject): string {
        const idx = (this.point as any).index;
        const e = sortedEras[idx];
        if (!e) return '';
        return `<span style="color:${ERA_COLORS[e.era] || '#9ca3af'}">${e.era}</span><br/>
          <span style="color:#9ca3af">n = ${e.n} issue pairs</span><br/>
          Median: <b>${e.medianRatio}×</b><br/>
          Avg SOV: ${fmt(e.avgSovPrice * 100)}<br/>
          Avg Anchor: ${fmt(e.avgAnchorPrice * 100)}<br/>
          Max: ${e.maxRatio}× &nbsp; Min: ${e.minRatio}×` +
          (e.invertedCount > 0 ? `<br/><span style="color:#f87171">${e.invertedCount} inverted</span>` : '');
      },
    },
    legend: { enabled: false },
    plotOptions: {
      column: {
        borderRadius: 2,
        dataLabels: {
          enabled: true,
          format: '{y}×',
          style: { color: '#9ca3af', fontSize: '10px', fontWeight: '300', textOutline: 'none' },
        },
      },
    },
    credits: { enabled: false },
    series: [{
      type: 'column',
      name: 'Median Spread',
      data: sortedEras.map(e => ({
        y: e.medianRatio,
        color: ERA_COLORS[e.era] || '#6b7280',
      })),
    } as Highcharts.SeriesColumnOptions],
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover">
      <CardHeader className="pb-1 space-y-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt', color: '#e5e7eb' }}>
            <TrendingUp className="w-5 h-5 text-amber-500" />
            SOV–ANCHOR Yield Curve
          </div>
          {!isLoading && byEra.length > 0 && (
            <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '11px', color: '#6b7280' }}>
              {byEra.reduce((s, e) => s + e.n, 0)} dual-tier pairs
            </span>
          )}
        </div>
        <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '11px', color: '#6b7280', marginTop: '2px' }}>
          9.8 direct premium vs newsstand best grade — by publication era
        </p>
      </CardHeader>

      <CardContent className="pt-1 space-y-3">
        {isLoading ? (
          <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4b5563', fontSize: '12px' }}>
            computing spread…
          </div>
        ) : byEra.length === 0 ? (
          <div style={{ height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4b5563', fontSize: '12px' }}>
            no dual-tier data
          </div>
        ) : (
          <HighchartsReact highcharts={Highcharts} options={chartOptions} />
        )}

        {/* Widest spreads table */}
        {(data?.widestSpreads?.length ?? 0) > 0 && (
          <div>
            <div style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '11px', color: '#6b7280', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '4px' }}>
              Widest Pristine Premiums
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {data!.widestSpreads.map((item, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontFamily: 'Hind, sans-serif' }}>
                  <span style={{ fontSize: '12px', fontWeight: '300', color: ERA_COLORS[item.era] || '#9ca3af', minWidth: '48px', textAlign: 'right' }}>
                    {item.ratio}×
                  </span>
                  <span style={{ fontSize: '11px', color: '#9ca3af', minWidth: '32px' }}>{item.year}</span>
                  <span style={{ fontSize: '11px', color: '#d1d5db', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {seriesLabel(item.series, item.productName)}
                  </span>
                  <span style={{ fontSize: '11px', color: '#6b7280', whiteSpace: 'nowrap' }}>
                    {fmt(item.sovPriceCents)} / {fmt(item.anchorPriceCents)}@{item.anchorGrade}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Inverted spreads */}
        {(data?.invertedSpreads?.length ?? 0) > 0 && (
          <div>
            <div style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '11px', color: '#6b7280', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '4px' }}>
              Newsstand Premium (inverted)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {data!.invertedSpreads.slice(0, 5).map((item, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontFamily: 'Hind, sans-serif' }}>
                  <span style={{ fontSize: '12px', fontWeight: '300', color: '#f87171', minWidth: '48px', textAlign: 'right' }}>
                    {item.ratio}×
                  </span>
                  <span style={{ fontSize: '11px', color: '#9ca3af', minWidth: '32px' }}>{item.year}</span>
                  <span style={{ fontSize: '11px', color: '#d1d5db', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {seriesLabel(item.series, item.productName)}
                  </span>
                  <span style={{ fontSize: '11px', color: '#6b7280', whiteSpace: 'nowrap' }}>
                    ns {fmt(item.anchorPriceCents)}@{item.anchorGrade}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
