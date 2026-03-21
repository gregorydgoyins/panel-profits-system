import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart3 } from 'lucide-react';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';

export function VolumeAnalysisWidget() {
  const options: Highcharts.Options = {
    chart: { type: 'bar', backgroundColor: 'transparent', style: { fontFamily: 'Hind, sans-serif' }, height: 200 },
    title: { text: '' },
    xAxis: { categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] },
    yAxis: { title: { text: '' }, gridLineColor: '#374151' },
    legend: { enabled: false },
    plotOptions: { bar: { dataLabels: { enabled: true, format: '{point.y}' } } },
    series: [{
      type: 'bar',
      name: 'Volume',
      data: [450, 320, 380, 520, 410, 280],
      color: '#06b6d4'
    } as any]
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <BarChart3 className="w-5 h-5 text-cyan-500" />
          Trading Volume
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <HighchartsReact highcharts={Highcharts} options={options} />
      </CardContent>
    </Card>
  );
}
