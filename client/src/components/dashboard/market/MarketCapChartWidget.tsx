import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart3 } from 'lucide-react';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';

interface MarketCapChartWidgetProps {
  title?: string;
  data?: { name: string; value: number }[];
}

export function MarketCapChartWidget({ 
  title = 'Market Cap by Era',
  data = [
    { name: 'Golden Age', value: 245000 },
    { name: 'Silver Age', value: 198000 },
    { name: 'Bronze Age', value: 312000 },
    { name: 'Modern Age', value: 876000 }
  ]
}: MarketCapChartWidgetProps) {
  const options: Highcharts.Options = {
    chart: { type: 'column', backgroundColor: 'transparent' },
    title: { text: '' },
    xAxis: { categories: data.map(d => d.name) },
    yAxis: { title: { text: '' }, gridLineColor: '#374151' },
    legend: { enabled: false },
    plotOptions: {
      column: {
        dataLabels: { enabled: true },
        colors: ['#10b981']
      }
    },
    series: [{
      type: 'column',
      name: 'Market Cap',
      data: data.map(d => d.value),
      color: '#10b981'
    } as any]
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <BarChart3 className="w-5 h-5 text-green-500" />
          {title}
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <HighchartsReact highcharts={Highcharts} options={options} />
      </CardContent>
    </Card>
  );
}
