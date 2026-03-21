import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Zap } from 'lucide-react';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';

export function EraPerformanceWidget() {
  const options: Highcharts.Options = {
    chart: { type: 'line', backgroundColor: 'transparent', style: { fontFamily: 'Hind, sans-serif' }, height: 280 },
    title: { text: '' },
    xAxis: { categories: ['Week 1', 'Week 2', 'Week 3', 'Week 4'] },
    yAxis: { title: { text: '' }, gridLineColor: '#374151' },
    legend: { enabled: true },
    plotOptions: { line: { marker: { enabled: true, radius: 4 } } },
    series: [
      {
        type: 'line',
        name: 'Golden Age',
        data: [100, 105, 108, 110],
        color: '#f59e0b'
      },
      {
        type: 'line',
        name: 'Silver Age',
        data: [100, 110, 125, 135],
        color: '#10b981'
      },
      {
        type: 'line',
        name: 'Modern Age',
        data: [100, 112, 128, 145],
        color: '#8b5cf6'
      }
    ] as any
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <Zap className="w-5 h-5 text-amber-500" />
          Era Performance
        </div>
        <p className="text-muted-foreground text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Indexed to 100
        </p>
      </CardHeader>
      <CardContent className="pt-2">
        <HighchartsReact highcharts={Highcharts} options={options} />
      </CardContent>
    </Card>
  );
}
