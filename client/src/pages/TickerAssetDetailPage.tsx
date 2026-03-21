import { useState, useMemo } from 'react';
import { useParams } from 'wouter';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Breadcrumbs, BreadcrumbItem } from '@/components/ui/breadcrumbs';
import { 
  TrendingUp, TrendingDown, Activity, Target,
  BarChart3, Flame, DollarSign, Layers, LineChart, CandlestickChart
} from 'lucide-react';
import Highcharts from 'highcharts/highstock';
import HighchartsReact from 'highcharts-react-official';
import { StreetConfidenceScore } from '@/components/StreetConfidenceScore';
import { resolveAssetType, extractTickerPrefix } from '@shared/utils/tickerTypeResolver';

interface PricePoint {
  date: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const KNOWN_ASSET_DETAILS: Record<string, { name: string; description: string }> = {
  'BND-MRVL2030': { name: 'Marvel Comics Bond 2030', description: 'Fixed income security backed by Marvel Comics IP royalties' },
  'BND-DC2030': { name: 'DC Comics Bond 2030', description: 'Fixed income security backed by DC Comics IP royalties' },
  'BND-IMGE2030': { name: 'Image Comics Bond 2030', description: 'Fixed income security backed by Image Comics IP royalties' },
  'ETF-GLDN': { name: 'Golden Age ETF', description: 'Exchange-traded fund tracking Golden Age comics (1938-1956)' },
  'ETF-SLVR': { name: 'Silver Age ETF', description: 'Exchange-traded fund tracking Silver Age comics (1956-1970)' },
  'ETF-MDRN': { name: 'Modern Age ETF', description: 'Exchange-traded fund tracking Modern Age comics (1985-present)' },
  'ETF-BRNZ': { name: 'Bronze Age ETF', description: 'Exchange-traded fund tracking Bronze Age comics (1970-1985)' },
  'OPT-XMEN-C': { name: 'X-Men Call Mar 26', description: 'Call option on X-Men franchise index' },
  'OPT-SPDR-P': { name: 'Spider-Man Put Jun 26', description: 'Put option on Spider-Man franchise index' },
  'OPT-BTMN-C': { name: 'Batman Call Mar 26', description: 'Call option on Batman franchise index' },
  'OPT-AVNG-C': { name: 'Avengers Call Sep 26', description: 'Call option on Avengers franchise index' },
  'IDX-KEY100': { name: 'Key Issue 100 Index', description: 'Composite index of top 100 key comic issues' },
  'FUND-CGC98': { name: 'CGC 9.8 Fund', description: 'Fund tracking CGC 9.8 graded comics market' },
  'TRST-SLAB': { name: 'Slabbed Comics Trust', description: 'Trust holding professionally graded comic assets' },
};

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function generateMockPriceData(symbol: string, days: number): PricePoint[] {
  const data: PricePoint[] = [];
  const baseDate = new Date('2025-01-01').getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  
  const rand = seededRandom(hashString(symbol + days.toString()));
  
  let basePrice = 100 + rand() * 50;
  const volatility = 0.02 + rand() * 0.03;
  const trend = (rand() - 0.5) * 0.002;
  
  for (let i = days; i >= 0; i--) {
    const date = baseDate + ((days - i) * dayMs);
    const change = (rand() - 0.48 + trend) * volatility * basePrice;
    const open = basePrice;
    const close = basePrice + change;
    const high = Math.max(open, close) + rand() * volatility * basePrice;
    const low = Math.min(open, close) - rand() * volatility * basePrice;
    const volume = Math.floor(10000 + rand() * 50000);
    
    data.push({ date, open, high, low, close, volume });
    basePrice = close;
  }
  
  return data;
}

function calculateBollingerBands(data: PricePoint[], period: number = 20, stdDev: number = 2) {
  const bands: { date: number; upper: number; middle: number; lower: number }[] = [];
  
  for (let i = period - 1; i < data.length; i++) {
    const slice = data.slice(i - period + 1, i + 1);
    const closes = slice.map(d => d.close);
    const mean = closes.reduce((a, b) => a + b, 0) / period;
    const variance = closes.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period;
    const std = Math.sqrt(variance);
    
    bands.push({
      date: data[i].date,
      upper: mean + stdDev * std,
      middle: mean,
      lower: mean - stdDev * std
    });
  }
  
  return bands;
}

function calculateRSI(data: PricePoint[], period: number = 14): { date: number; value: number }[] {
  const rsi: { date: number; value: number }[] = [];
  
  for (let i = period; i < data.length; i++) {
    const slice = data.slice(i - period, i + 1);
    let gains = 0, losses = 0;
    
    for (let j = 1; j < slice.length; j++) {
      const change = slice[j].close - slice[j - 1].close;
      if (change > 0) gains += change;
      else losses -= change;
    }
    
    const avgGain = gains / period;
    const avgLoss = losses / period;
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    const rsiValue = 100 - (100 / (1 + rs));
    
    rsi.push({ date: data[i].date, value: rsiValue });
  }
  
  return rsi;
}

function calculateEMA(data: number[], period: number): number[] {
  const ema: number[] = [];
  const k = 2 / (period + 1);
  
  let sum = 0;
  for (let i = 0; i < period && i < data.length; i++) {
    sum += data[i];
  }
  ema[period - 1] = sum / period;
  
  for (let i = period; i < data.length; i++) {
    ema[i] = data[i] * k + ema[i - 1] * (1 - k);
  }
  
  return ema;
}

function calculateMACD(data: PricePoint[], shortPeriod = 12, longPeriod = 26, signalPeriod = 9) {
  const closes = data.map(d => d.close);
  const shortEMA = calculateEMA(closes, shortPeriod);
  const longEMA = calculateEMA(closes, longPeriod);
  
  const macdLine: number[] = [];
  for (let i = longPeriod - 1; i < closes.length; i++) {
    macdLine.push(shortEMA[i] - longEMA[i]);
  }
  
  const signalLine = calculateEMA(macdLine, signalPeriod);
  
  const result: { date: number; macd: number; signal: number; histogram: number }[] = [];
  const startIndex = longPeriod - 1 + signalPeriod - 1;
  
  for (let i = signalPeriod - 1; i < macdLine.length; i++) {
    const dataIndex = longPeriod - 1 + i;
    if (dataIndex < data.length) {
      result.push({
        date: data[dataIndex].date,
        macd: macdLine[i],
        signal: signalLine[i] || 0,
        histogram: macdLine[i] - (signalLine[i] || 0)
      });
    }
  }
  
  return result;
}

export default function TickerAssetDetailPage() {
  const { symbol } = useParams<{ symbol: string }>();
  const [timeframe, setTimeframe] = useState<30 | 60 | 90 | 180 | 365>(90);
  const [showMACD, setShowMACD] = useState(true);
  const [showRSI, setShowRSI] = useState(true);
  const [showBollinger, setShowBollinger] = useState(true);
  const [chartType, setChartType] = useState<'candlestick' | 'ohlc' | 'line'>('candlestick');
  
  const typeInfo = resolveAssetType(symbol || '');
  const knownDetails = KNOWN_ASSET_DETAILS[symbol || ''];
  const assetInfo = {
    name: knownDetails?.name || symbol || 'Unknown Asset',
    category: typeInfo.displayName,
    color: typeInfo.color,
    description: knownDetails?.description || typeInfo.description
  };
  
  const priceData = useMemo(() => 
    generateMockPriceData(symbol || 'DEFAULT', timeframe), 
    [symbol, timeframe]
  );
  
  const bollingerBands = useMemo(() => calculateBollingerBands(priceData), [priceData]);
  const rsiData = useMemo(() => calculateRSI(priceData), [priceData]);
  const macdData = useMemo(() => calculateMACD(priceData), [priceData]);
  
  const currentPrice = priceData[priceData.length - 1]?.close || 0;
  const previousPrice = priceData[priceData.length - 2]?.close || currentPrice;
  const openPrice = priceData[0]?.open || currentPrice;
  const priceChange = currentPrice - previousPrice;
  const priceChangePercent = (priceChange / previousPrice) * 100;
  const periodChange = currentPrice - openPrice;
  const periodChangePercent = (periodChange / openPrice) * 100;
  
  const highPrice = Math.max(...priceData.map(d => d.high));
  const lowPrice = Math.min(...priceData.map(d => d.low));
  const avgPrice = priceData.reduce((a, b) => a + b.close, 0) / priceData.length;
  const totalVolume = priceData.reduce((a, b) => a + b.volume, 0);
  const avgVolume = totalVolume / priceData.length;
  
  const rand = seededRandom(hashString(symbol || 'DEFAULT'));
  const openInterest = Math.floor(50000 + rand() * 200000);
  const impliedVolatility = 15 + rand() * 30;
  const delta = 0.3 + rand() * 0.4;
  const gamma = 0.01 + rand() * 0.05;
  const theta = -(0.01 + rand() * 0.03);
  const vega = 0.1 + rand() * 0.2;
  
  const candlestickData = priceData.map(d => [d.date, d.open, d.high, d.low, d.close]);
  const lineData = priceData.map(d => [d.date, d.close]);
  const volumeData = priceData.map(d => ({
    x: d.date,
    y: d.volume,
    color: d.close >= d.open ? 'rgba(34, 197, 94, 0.6)' : 'rgba(239, 68, 68, 0.6)'
  }));

  const mainChartHeight = showMACD && showRSI ? '55%' : (showMACD || showRSI ? '65%' : '75%');
  const volumeTop = showMACD && showRSI ? '55%' : (showMACD || showRSI ? '65%' : '75%');

  const mainChartOptions: Highcharts.Options = {
    chart: {
      backgroundColor: 'transparent',
      height: 450,
      style: { fontFamily: 'Hind, sans-serif' }
    },
    title: { text: undefined },
    xAxis: {
      type: 'datetime',
      labels: { style: { color: '#9CA3AF' } },
      lineColor: '#374151',
      tickColor: '#374151',
      crosshair: { color: 'rgba(168, 85, 247, 0.3)', dashStyle: 'Dash' }
    },
    yAxis: [{
      title: { text: 'Price ($)', style: { color: '#9CA3AF' } },
      labels: { style: { color: '#9CA3AF' }, format: '${value:.2f}' },
      gridLineColor: '#1F2937',
      height: mainChartHeight,
      crosshair: { color: 'rgba(168, 85, 247, 0.3)', dashStyle: 'Dash' }
    }, {
      title: { text: undefined },
      labels: { enabled: false },
      gridLineWidth: 0,
      top: volumeTop,
      height: '10%'
    }],
    legend: {
      enabled: true,
      align: 'left',
      itemStyle: { color: '#9CA3AF', fontWeight: 'normal' },
      itemHoverStyle: { color: '#FFFFFF' }
    },
    tooltip: {
      backgroundColor: 'rgba(17, 24, 39, 0.95)',
      borderColor: assetInfo.color,
      style: { color: '#FFFFFF' },
      shared: true,
      xDateFormat: '%A, %b %e, %Y',
      valueDecimals: 2,
      valuePrefix: '$'
    },
    plotOptions: {
      candlestick: {
        color: '#EF4444',
        upColor: '#22C55E',
        lineColor: '#EF4444',
        upLineColor: '#22C55E'
      }
    },
    series: [
      chartType === 'candlestick' ? {
        type: 'candlestick',
        name: assetInfo.name,
        data: candlestickData,
        yAxis: 0
      } : {
        type: 'line',
        name: assetInfo.name,
        data: lineData,
        color: assetInfo.color,
        yAxis: 0
      },
      ...(showBollinger ? [
        {
          type: 'line' as const,
          name: 'BB Upper',
          data: bollingerBands.map(b => [b.date, b.upper]),
          color: 'rgba(251, 146, 60, 0.5)',
          dashStyle: 'Dash' as const,
          lineWidth: 1,
          yAxis: 0,
          enableMouseTracking: false
        },
        {
          type: 'line' as const,
          name: 'BB Middle',
          data: bollingerBands.map(b => [b.date, b.middle]),
          color: 'rgba(168, 85, 247, 0.7)',
          lineWidth: 1,
          yAxis: 0,
          enableMouseTracking: false
        },
        {
          type: 'line' as const,
          name: 'BB Lower',
          data: bollingerBands.map(b => [b.date, b.lower]),
          color: 'rgba(251, 146, 60, 0.5)',
          dashStyle: 'Dash' as const,
          lineWidth: 1,
          yAxis: 0,
          enableMouseTracking: false
        }
      ] : []),
      {
        type: 'column',
        name: 'Volume',
        data: volumeData,
        yAxis: 1
      }
    ] as Highcharts.SeriesOptionsType[],
    credits: { enabled: false }
  };

  const rsiChartOptions: Highcharts.Options = {
    chart: {
      backgroundColor: 'transparent',
      height: 120,
      style: { fontFamily: 'Hind, sans-serif' }
    },
    title: { text: 'RSI (14)', style: { color: '#A855F7', fontSize: '12px' }, align: 'left' },
    xAxis: {
      type: 'datetime',
      labels: { enabled: false },
      lineColor: '#374151'
    },
    yAxis: {
      title: { text: undefined },
      labels: { style: { color: '#9CA3AF' } },
      gridLineColor: '#1F2937',
      min: 0,
      max: 100,
      plotLines: [
        { value: 70, color: '#EF4444', width: 1, dashStyle: 'Dash' },
        { value: 30, color: '#22C55E', width: 1, dashStyle: 'Dash' }
      ]
    },
    legend: { enabled: false },
    tooltip: {
      backgroundColor: 'rgba(17, 24, 39, 0.95)',
      borderColor: '#A855F7',
      style: { color: '#FFFFFF' }
    },
    series: [{
      type: 'line',
      name: 'RSI',
      data: rsiData.map(r => [r.date, r.value]),
      color: '#A855F7',
      lineWidth: 2
    }],
    credits: { enabled: false }
  };

  const macdChartOptions: Highcharts.Options = {
    chart: {
      backgroundColor: 'transparent',
      height: 120,
      style: { fontFamily: 'Hind, sans-serif' }
    },
    title: { text: 'MACD (12,26,9)', style: { color: '#3B82F6', fontSize: '12px' }, align: 'left' },
    xAxis: {
      type: 'datetime',
      labels: { enabled: false },
      lineColor: '#374151'
    },
    yAxis: {
      title: { text: undefined },
      labels: { style: { color: '#9CA3AF' } },
      gridLineColor: '#1F2937',
      plotLines: [
        { value: 0, color: '#374151', width: 1 }
      ]
    },
    legend: { enabled: false },
    tooltip: {
      backgroundColor: 'rgba(17, 24, 39, 0.95)',
      borderColor: '#3B82F6',
      style: { color: '#FFFFFF' },
      shared: true
    },
    series: [
      {
        type: 'column',
        name: 'Histogram',
        data: macdData.map(m => ({
          x: m.date,
          y: m.histogram,
          color: m.histogram >= 0 ? 'rgba(34, 197, 94, 0.6)' : 'rgba(239, 68, 68, 0.6)'
        })),
      },
      {
        type: 'line',
        name: 'MACD',
        data: macdData.map(m => [m.date, m.macd]),
        color: '#3B82F6',
        lineWidth: 2
      },
      {
        type: 'line',
        name: 'Signal',
        data: macdData.map(m => [m.date, m.signal]),
        color: '#F59E0B',
        lineWidth: 1
      }
    ],
    credits: { enabled: false }
  };

  const breadcrumbItems: BreadcrumbItem[] = [
    { label: 'Dashboard', href: '/dashboard' },
    { label: 'Trading', href: '/trading' },
    { label: symbol || 'Asset' }
  ];

  return (
    <div className="min-h-screen p-6" style={{ backgroundColor: '#0a0a0f', fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
      <div className="max-w-[1800px] mx-auto">
        <Breadcrumbs items={breadcrumbItems} className="mb-4" />
        
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-3">
                <h1 
                  className="text-3xl text-white"
                  style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
                >
                  {assetInfo.name}
                </h1>
                <Badge 
                  className="text-white text-sm px-3 py-1"
                  style={{ backgroundColor: assetInfo.color, fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
                >
                  {assetInfo.category}
                </Badge>
              </div>
              <span className="text-lg text-gray-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{symbol}</span>
            </div>
            
            <div className="flex items-center gap-6">
              <div className="text-right">
                <div className="text-3xl text-white" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                  ${currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className={`flex items-center gap-2 justify-end ${priceChange >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {priceChange >= 0 ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                  <span className="text-lg" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                    {priceChange >= 0 ? '+' : ''}{priceChange.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({priceChangePercent.toFixed(2)}%)
                  </span>
                </div>
              </div>
            </div>
          </div>
          <p className="text-gray-400 mt-2 text-sm">{assetInfo.description}</p>
        </div>
        
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-9">
            <Card className="trading-rimlight-hover p-4 bg-[#0d1117]">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-blue-500" />
                  <span className="text-white">Advanced Price Analysis</span>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1 bg-gray-800 rounded-md p-1">
                    {[30, 60, 90, 180, 365].map((days) => (
                      <Button
                        key={days}
                        size="sm"
                        variant={timeframe === days ? 'default' : 'ghost'}
                        className={`h-7 px-2 text-xs ${timeframe === days ? 'bg-blue-600' : 'text-gray-400'}`}
                        onClick={() => setTimeframe(days as 30 | 60 | 90 | 180 | 365)}
                      >
                        {days}D
                      </Button>
                    ))}
                  </div>
                  
                  <div className="flex items-center gap-1 bg-gray-800 rounded-md p-1">
                    <Button
                      size="sm"
                      variant={chartType === 'candlestick' ? 'default' : 'ghost'}
                      className={`h-7 px-2 ${chartType === 'candlestick' ? 'bg-blue-600' : 'text-gray-400'}`}
                      onClick={() => setChartType('candlestick')}
                      title="Candlestick"
                    >
                      <CandlestickChart className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant={chartType === 'line' ? 'default' : 'ghost'}
                      className={`h-7 px-2 ${chartType === 'line' ? 'bg-blue-600' : 'text-gray-400'}`}
                      onClick={() => setChartType('line')}
                      title="Line Chart"
                    >
                      <LineChart className="w-4 h-4" />
                    </Button>
                  </div>
                  
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant={showBollinger ? 'default' : 'ghost'}
                      className={`h-7 text-xs ${showBollinger ? 'bg-orange-600' : 'text-gray-400 bg-gray-800'}`}
                      onClick={() => setShowBollinger(!showBollinger)}
                    >
                      BB
                    </Button>
                    <Button
                      size="sm"
                      variant={showRSI ? 'default' : 'ghost'}
                      className={`h-7 text-xs ${showRSI ? 'bg-purple-600' : 'text-gray-400 bg-gray-800'}`}
                      onClick={() => setShowRSI(!showRSI)}
                    >
                      RSI
                    </Button>
                    <Button
                      size="sm"
                      variant={showMACD ? 'default' : 'ghost'}
                      className={`h-7 text-xs ${showMACD ? 'bg-blue-600' : 'text-gray-400 bg-gray-800'}`}
                      onClick={() => setShowMACD(!showMACD)}
                    >
                      MACD
                    </Button>
                  </div>
                </div>
              </div>
              
              <HighchartsReact highcharts={Highcharts} options={mainChartOptions} />
              
              {showRSI && (
                <div className="mt-2 border-t border-gray-800 pt-2">
                  <HighchartsReact highcharts={Highcharts} options={rsiChartOptions} />
                </div>
              )}
              
              {showMACD && (
                <div className="mt-2 border-t border-gray-800 pt-2">
                  <HighchartsReact highcharts={Highcharts} options={macdChartOptions} />
                </div>
              )}
            </Card>
            
            <div className="grid grid-cols-4 gap-4 mt-6">
              <Card className="p-4 bg-[#0d1117] border-gray-800">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp className="w-4 h-4 text-green-500" />
                  <span className="text-xs text-gray-400 uppercase">Period High</span>
                </div>
                <div className="text-xl text-white">${highPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                <div className="text-xs text-gray-500 mt-1">{timeframe}-day high</div>
              </Card>
              
              <Card className="p-4 bg-[#0d1117] border-gray-800">
                <div className="flex items-center gap-2 mb-3">
                  <TrendingDown className="w-4 h-4 text-red-500" />
                  <span className="text-xs text-gray-400 uppercase">Period Low</span>
                </div>
                <div className="text-xl text-white">${lowPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                <div className="text-xs text-gray-500 mt-1">{timeframe}-day low</div>
              </Card>
              
              <Card className="p-4 bg-[#0d1117] border-gray-800">
                <div className="flex items-center gap-2 mb-3">
                  <Activity className="w-4 h-4 text-purple-500" />
                  <span className="text-xs text-gray-400 uppercase">Avg Price</span>
                </div>
                <div className="text-xl text-white">${avgPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                <div className="text-xs text-gray-500 mt-1">{timeframe}-day average</div>
              </Card>
              
              <Card className="p-4 bg-[#0d1117] border-gray-800">
                <div className="flex items-center gap-2 mb-3">
                  <Layers className="w-4 h-4 text-blue-500" />
                  <span className="text-xs text-gray-400 uppercase">Avg Volume</span>
                </div>
                <div className="text-xl text-white">{Math.floor(avgVolume).toLocaleString()}</div>
                <div className="text-xs text-gray-500 mt-1">{timeframe}-day average</div>
              </Card>
            </div>
          </div>
          
          <div className="col-span-3 space-y-4">
            <Card className="p-4 bg-[#0d1117] analytics-rimlight-hover">
              <div className="flex items-center gap-2 mb-4">
                <DollarSign className="w-4 h-4 text-green-500" />
                <span className="text-sm text-white">P&L Summary</span>
              </div>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">Period P&L</span>
                  <span className={`text-sm ${periodChange >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                    {periodChange >= 0 ? '+' : ''}{periodChange.toFixed(2)} ({periodChangePercent.toFixed(2)}%)
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">Today's P&L</span>
                  <span className={`text-sm ${priceChange >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                    {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">Open Price</span>
                  <span className="text-sm text-white">${openPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">Current Price</span>
                  <span className="text-sm text-white">${currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
              </div>
            </Card>
            
            <Card className="p-4 bg-[#0d1117] trading-rimlight-hover">
              <div className="flex items-center gap-2 mb-4">
                <Activity className="w-4 h-4 text-blue-500" />
                <span className="text-sm text-white">Hi/Lo Analysis</span>
              </div>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">{timeframe}D High</span>
                  <span className="text-sm text-green-400">${highPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">{timeframe}D Low</span>
                  <span className="text-sm text-red-400">${lowPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">Range</span>
                  <span className="text-sm text-white">${(highPrice - lowPrice).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">% from High</span>
                  <span className="text-sm text-orange-400">
                    {(((currentPrice - highPrice) / highPrice) * 100).toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">% from Low</span>
                  <span className="text-sm text-cyan-400">
                    +{(((currentPrice - lowPrice) / lowPrice) * 100).toFixed(2)}%
                  </span>
                </div>
                
                <div className="pt-2 mt-2 border-t border-gray-800">
                  <div className="text-xs text-gray-400 mb-2">Price Position</div>
                  <div className="relative h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div 
                      className="absolute top-0 left-0 h-full bg-gradient-to-r from-red-500 via-yellow-500 to-green-500"
                      style={{ width: '100%' }}
                    />
                    <div 
                      className="absolute top-0 h-full w-1 bg-white shadow-lg"
                      style={{ left: `${Math.max(0, Math.min(100, ((currentPrice - lowPrice) / (highPrice - lowPrice)) * 100))}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mt-1">
                    <span>${lowPrice.toFixed(0)}</span>
                    <span>${highPrice.toFixed(0)}</span>
                  </div>
                </div>
              </div>
            </Card>
            
            <Card className="p-4 bg-[#0d1117] portfolio-rimlight-hover">
              <div className="flex items-center gap-2 mb-4">
                <Flame className="w-4 h-4 text-orange-500" />
                <span className="text-sm text-white">Open Interest & Greeks</span>
              </div>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">Open Interest</span>
                  <span className="text-sm text-white">{openInterest.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">Implied Vol</span>
                  <span className="text-sm text-purple-400">{impliedVolatility.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">Total Volume</span>
                  <span className="text-sm text-white">{totalVolume.toLocaleString()}</span>
                </div>
                
                <div className="pt-2 mt-2 border-t border-gray-800">
                  <div className="text-xs text-gray-400 mb-2">Option Greeks</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-gray-900/50 p-2 rounded">
                      <div className="text-xs text-gray-500">Delta (Δ)</div>
                      <div className="text-sm text-white">{delta.toFixed(3)}</div>
                    </div>
                    <div className="bg-gray-900/50 p-2 rounded">
                      <div className="text-xs text-gray-500">Gamma (Γ)</div>
                      <div className="text-sm text-white">{gamma.toFixed(4)}</div>
                    </div>
                    <div className="bg-gray-900/50 p-2 rounded">
                      <div className="text-xs text-gray-500">Theta (Θ)</div>
                      <div className="text-sm text-red-400">{theta.toFixed(4)}</div>
                    </div>
                    <div className="bg-gray-900/50 p-2 rounded">
                      <div className="text-xs text-gray-500">Vega (ν)</div>
                      <div className="text-sm text-white">{vega.toFixed(3)}</div>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
            
            <StreetConfidenceScore symbol={symbol || 'DEFAULT'} />
            
            <Card className="p-4 bg-[#0d1117] community-rimlight-hover">
              <div className="flex items-center gap-2 mb-4">
                <Target className="w-4 h-4 text-yellow-500" />
                <span className="text-sm text-white">Quick Actions</span>
              </div>
              
              <div className="space-y-2">
                <Button className="w-full bg-green-600 hover:bg-green-700 text-white">
                  Buy {symbol}
                </Button>
                <Button className="w-full bg-red-600 hover:bg-red-700 text-white">
                  Sell {symbol}
                </Button>
                <Button variant="outline" className="w-full border-gray-700 text-gray-300 hover:bg-gray-800">
                  Add to Watchlist
                </Button>
                <Button variant="outline" className="w-full border-gray-700 text-gray-300 hover:bg-gray-800">
                  Set Price Alert
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
