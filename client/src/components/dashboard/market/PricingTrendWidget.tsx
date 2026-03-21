import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp } from 'lucide-react';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';

interface PricingTrendWidgetProps {
  title?: string;
}

export function PricingTrendWidget({ title = 'Value Trends' }: PricingTrendWidgetProps) {
  const options: Highcharts.Options = {
    chart: { type: 'area', backgroundColor: 'transparent', style: { fontFamily: 'Hind, sans-serif' }, height: 300 },
    title: { text: '' },
    xAxis: { categories: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'] },
    yAxis: { title: { text: '' }, gridLineColor: '#374151' },
    legend: { enabled: false },
    plotOptions: {
      area: { fillColor: { linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 }, stops: [[0, '#10b98133'], [1, '#10b98100']] } }
    },
    series: [{
      type: 'area',
      name: 'Value',
      data: [150, 165, 172, 198, 210, 225, 240, 268],
      color: '#10b981'
    } as any]
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <TrendingUp className="w-5 h-5 text-green-500" />
          {title}
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <HighchartsReact highcharts={Highcharts} options={options} />
      </CardContent>
    </Card>
  );
}
