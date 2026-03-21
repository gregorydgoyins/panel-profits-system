import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PieChart } from 'lucide-react';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';

interface FranchiseDistributionWidgetProps {
  title?: string;
}

export function FranchiseDistributionWidget({ title = 'Franchise Tiers' }: FranchiseDistributionWidgetProps) {
  const options: Highcharts.Options = {
    chart: { type: 'pie', backgroundColor: 'transparent', style: { fontFamily: 'Hind, sans-serif' }, height: 350 },
    title: { text: '' },
    tooltip: { pointFormat: '<b>{point.percentage:.1f}%</b>' },
    plotOptions: {
      pie: { 
        allowPointSelect: true,
        cursor: 'pointer',
        dataLabels: { enabled: true, format: '{point.name}: {point.percentage:.0f}%' },
        colors: ['#10b981', '#8b5cf6', '#f59e0b', '#ef4444', '#06b6d4']
      }
    },
    series: [{
      type: 'pie',
      name: 'Franchise Share',
      data: [
        { name: 'Marvel', y: 42, color: '#10b981' },
        { name: 'DC', y: 28, color: '#8b5cf6' },
        { name: 'Image', y: 15, color: '#f59e0b' },
        { name: 'Dark Horse', y: 10, color: '#ef4444' },
        { name: 'Other', y: 5, color: '#06b6d4' }
      ]
    } as any]
  };

  return (
    <Card className="h-full !bg-[#1A1F2E] green-rimlight-hover">
      <CardHeader className="pb-2 space-y-0">
        <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '20pt' }}>
          <PieChart className="w-5 h-5 text-green-500" />
          {title}
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <HighchartsReact highcharts={Highcharts} options={options} />
      </CardContent>
    </Card>
  );
}
