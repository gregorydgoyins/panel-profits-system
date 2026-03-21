import { useState, useMemo, useEffect } from 'react';
import { useParams, Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { TrendingUp, TrendingDown, Activity, Target, Star, BarChart3, BookOpen, Shield, Users, Pen, Sparkles } from 'lucide-react';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';
import { StreetConfidenceScore } from '@/components/StreetConfidenceScore';

interface PricePoint {
  date: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface MarketAssetData {
  id: string;
  name: string;
  type: string;
  category: string;
  color: string;
  coverUrl?: string;
  hasRealCover?: boolean;
  currentPrice: number;
  publisher?: string;
  series?: string;
  issueNumber?: number;
  era?: string;
  grade?: string;
  gradeValue?: number;
  storyline?: string;
  significance?: string;
  plotSummary?: string;
  creators?: Array<{ name: string; role: string }>;
  characters?: string[];
  isKeyIssue?: boolean;
  keyCategory?: string;
  scarcityBand?: string;
  volume24h?: number;
  changePercent?: number;
}

interface ItemInfo {
  name: string;
  type: string;
  category: string;
  color: string;
  coverUrl?: string;
  hasRealCover?: boolean;
  currentPrice?: number;
  creators?: Array<{ name: string; role: string }>;
  characters?: string[];
  storyline?: string;
  significance?: string;
  publisher?: string;
  era?: string;
  grade?: string;
  scarcityBand?: string;
}

const FALLBACK_ITEMS: Record<string, ItemInfo> = {
  'asm-129': { name: 'Amazing Spider-Man #129', type: 'Key Issue', category: 'First Punisher', color: '#EC4899' },
  'xmen-1': { name: 'X-Men #1 (1963)', type: 'Key Issue', category: 'First X-Men', color: '#EC4899' },
  'hulk-181': { name: 'Incredible Hulk #181', type: 'Key Issue', category: 'First Wolverine', color: '#EC4899' },
  'ff-1': { name: 'Fantastic Four #1', type: 'Key Issue', category: 'First FF', color: '#EC4899' },
  'spider-man': { name: 'Spider-Man Franchise', type: 'Franchise', category: 'Marvel', color: '#3B82F6' },
  'x-men': { name: 'X-Men Franchise', type: 'Franchise', category: 'Marvel', color: '#3B82F6' },
  'batman': { name: 'Batman Franchise', type: 'Franchise', category: 'DC', color: '#3B82F6' },
  'wolverine': { name: 'Wolverine', type: 'Character', category: 'Mutant', color: '#FB923C' },
  'deadpool': { name: 'Deadpool', type: 'Character', category: 'Anti-Hero', color: '#EF4444' },
  'venom': { name: 'Venom', type: 'Character', category: 'Villain', color: '#8B0000' },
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

function generateMockPriceData(id: string, days: number): PricePoint[] {
  const data: PricePoint[] = [];
  const baseDate = new Date('2025-01-01').getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  
  const rand = seededRandom(hashString(id + days.toString()));
  const idHash = hashString(id);
  
  let basePrice = 500 + (idHash % 5000);
  const volatility = 0.015 + (idHash % 30) * 0.001;
  
  for (let i = days; i >= 0; i--) {
    const date = baseDate + ((days - i) * dayMs);
    const change = (rand() - 0.47) * volatility * basePrice;
    const open = basePrice;
    const close = basePrice + change;
    const high = Math.max(open, close) + rand() * volatility * basePrice;
    const low = Math.min(open, close) - rand() * volatility * basePrice;
    const volume = Math.floor(50 + rand() * 200);
    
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

export default function MarketTickerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [timeframe, setTimeframe] = useState<30 | 60 | 90>(30);
  const [showBollinger, setShowBollinger] = useState(true);
  const [chartType, setChartType] = useState<'candlestick' | 'line'>('candlestick');
  
  const { data: assetResponse, isLoading: assetLoading } = useQuery<{ success: boolean; data: MarketAssetData }>({
    queryKey: ['/api/market/detail', id],
    queryFn: async () => {
      const res = await fetch(`/api/market/detail/${id}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
    enabled: !!id,
  });
  
  const assetData = assetResponse?.data;
  
  const itemInfo: ItemInfo = assetData ? {
    name: assetData.name,
    type: assetData.type,
    category: assetData.category,
    color: assetData.color,
    coverUrl: assetData.coverUrl,
    hasRealCover: assetData.hasRealCover,
    currentPrice: assetData.currentPrice,
    creators: assetData.creators,
    characters: assetData.characters,
    storyline: assetData.storyline,
    significance: assetData.significance,
    publisher: assetData.publisher,
    era: assetData.era,
    grade: assetData.grade,
    scarcityBand: assetData.scarcityBand
  } : FALLBACK_ITEMS[id || ''] || { 
    name: id || 'Unknown Item', 
    type: 'Asset',
    category: 'Unknown', 
    color: '#A855F7' 
  };
  
  const priceData = useMemo(() => 
    generateMockPriceData(id || 'DEFAULT', timeframe), 
    [id, timeframe]
  );
  
  const bollingerBands = useMemo(() => 
    calculateBollingerBands(priceData), 
    [priceData]
  );
  
  const rsiData = useMemo(() => 
    calculateRSI(priceData), 
    [priceData]
  );
  
  const currentPrice = priceData[priceData.length - 1]?.close || 0;
  const previousPrice = priceData[priceData.length - 2]?.close || currentPrice;
  const priceChange = currentPrice - previousPrice;
  const priceChangePercent = (priceChange / previousPrice) * 100;
  
  const candlestickData = priceData.map(d => [d.date, d.open, d.high, d.low, d.close]);
  const lineData = priceData.map(d => [d.date, d.close]);
  const volumeData = priceData.map(d => [d.date, d.volume]);

  const getRimlightClass = () => {
    if (itemInfo.type === 'Key Issue') return 'research-rimlight-hover';
    if (itemInfo.type === 'Franchise') return 'trading-rimlight-hover';
    if (itemInfo.type === 'Character') return 'markets-rimlight-hover';
    return 'dashboard-rimlight-hover';
  };
  
  const mainChartOptions: Highcharts.Options = {
    chart: {
      backgroundColor: 'transparent',
      height: 400,
      style: { fontFamily: 'Hind, sans-serif' }
    },
    title: { text: undefined },
    xAxis: {
      type: 'datetime',
      labels: { style: { color: '#9CA3AF' } },
      lineColor: '#374151',
      tickColor: '#374151'
    },
    yAxis: [{
      title: { text: 'Price ($)', style: { color: '#9CA3AF' } },
      labels: { style: { color: '#9CA3AF' }, format: '${value:,.0f}' },
      gridLineColor: '#1F2937',
      height: '70%'
    }, {
      title: { text: 'Volume', style: { color: '#9CA3AF' } },
      labels: { style: { color: '#9CA3AF' } },
      gridLineColor: '#1F2937',
      top: '75%',
      height: '25%',
      offset: 0
    }],
    legend: {
      enabled: true,
      itemStyle: { color: '#9CA3AF' },
      itemHoverStyle: { color: '#FFFFFF' }
    },
    tooltip: {
      backgroundColor: 'rgba(17, 24, 39, 0.95)',
      borderColor: itemInfo.color,
      style: { color: '#FFFFFF' },
      shared: true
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
        name: itemInfo.name,
        data: candlestickData,
        yAxis: 0
      } : {
        type: 'line',
        name: itemInfo.name,
        data: lineData,
        color: itemInfo.color,
        yAxis: 0
      },
      ...(showBollinger ? [
        {
          type: 'line' as const,
          name: 'Upper Band',
          data: bollingerBands.map(b => [b.date, b.upper]),
          color: 'rgba(251, 146, 60, 0.5)',
          dashStyle: 'Dash' as const,
          lineWidth: 1,
          yAxis: 0,
          enableMouseTracking: false
        },
        {
          type: 'line' as const,
          name: 'Middle Band',
          data: bollingerBands.map(b => [b.date, b.middle]),
          color: 'rgba(168, 85, 247, 0.7)',
          lineWidth: 1,
          yAxis: 0,
          enableMouseTracking: false
        },
        {
          type: 'line' as const,
          name: 'Lower Band',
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
        color: 'rgba(236, 72, 153, 0.4)',
        yAxis: 1
      }
    ] as Highcharts.SeriesOptionsType[],
    credits: { enabled: false }
  };
  
  const rsiChartOptions: Highcharts.Options = {
    chart: {
      backgroundColor: 'transparent',
      height: 150,
      style: { fontFamily: 'Hind, sans-serif' }
    },
    title: { text: 'RSI (14)', style: { color: '#9CA3AF', fontSize: '12px' }, align: 'left' },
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
      borderColor: '#EC4899',
      style: { color: '#FFFFFF' }
    },
    series: [{
      type: 'line',
      name: 'RSI',
      data: rsiData.map(r => [r.date, r.value]),
      color: '#EC4899',
      lineWidth: 2
    }],
    credits: { enabled: false }
  };

  return (
    <div className="min-h-screen p-6" style={{ backgroundColor: '#0a0a0f', fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
      <div className="max-w-[1600px] mx-auto">
        <div className="mb-6">
          <Breadcrumbs 
            items={[
              { label: 'Markets', href: '/markets' },
              { label: id || 'Unknown' }
            ]}
          />
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h1 
                className="text-2xl text-white"
                style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
              >
                {itemInfo.name}
              </h1>
              <Badge 
                className="text-white"
                style={{ backgroundColor: itemInfo.color, fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
              >
                {itemInfo.type}
              </Badge>
              <Badge variant="outline" className="text-gray-400 border-gray-600">
                {itemInfo.category}
              </Badge>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-2xl text-white" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                  ${currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className={`flex items-center gap-1 ${priceChange >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {priceChange >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                    {priceChange >= 0 ? '+' : ''}${priceChange.toFixed(2)} ({priceChangePercent.toFixed(2)}%)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-9">
            <Card className={`${getRimlightClass()} p-4 bg-[#0d1117]`}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5" style={{ color: itemInfo.color }} />
                  <span className="text-white">Price Chart</span>
                </div>
                
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1 bg-gray-800 rounded-md p-1">
                    {[30, 60, 90].map((days) => (
                      <Button
                        key={days}
                        size="sm"
                        variant={timeframe === days ? 'default' : 'ghost'}
                        className={`h-7 px-3 ${timeframe === days ? '' : 'text-gray-400'}`}
                        style={timeframe === days ? { backgroundColor: itemInfo.color } : {}}
                        onClick={() => setTimeframe(days as 30 | 60 | 90)}
                      >
                        {days}D
                      </Button>
                    ))}
                  </div>
                  
                  <div className="flex items-center gap-1 bg-gray-800 rounded-md p-1">
                    <Button
                      size="sm"
                      variant={chartType === 'candlestick' ? 'default' : 'ghost'}
                      className={`h-7 px-3 ${chartType === 'candlestick' ? '' : 'text-gray-400'}`}
                      style={chartType === 'candlestick' ? { backgroundColor: itemInfo.color } : {}}
                      onClick={() => setChartType('candlestick')}
                    >
                      Candles
                    </Button>
                    <Button
                      size="sm"
                      variant={chartType === 'line' ? 'default' : 'ghost'}
                      className={`h-7 px-3 ${chartType === 'line' ? '' : 'text-gray-400'}`}
                      style={chartType === 'line' ? { backgroundColor: itemInfo.color } : {}}
                      onClick={() => setChartType('line')}
                    >
                      Line
                    </Button>
                  </div>
                  
                  <Button
                    size="sm"
                    variant={showBollinger ? 'default' : 'ghost'}
                    className={`h-7 ${showBollinger ? '' : 'text-gray-400 bg-gray-800'}`}
                    style={showBollinger ? { backgroundColor: '#FB923C' } : {}}
                    onClick={() => setShowBollinger(!showBollinger)}
                  >
                    Bollinger
                  </Button>
                </div>
              </div>
              
              <HighchartsReact highcharts={Highcharts} options={mainChartOptions} />
              
              <div className="mt-4 border-t border-gray-800 pt-4">
                <HighchartsReact highcharts={Highcharts} options={rsiChartOptions} />
              </div>
            </Card>
          </div>
          
          <div className="col-span-3 space-y-4">
            <StreetConfidenceScore symbol={id || 'DEFAULT'} />
            
            <Card className="analytics-rimlight-hover p-4 bg-[#0d1117]">
              <div className="flex items-center gap-2 mb-4">
                <Activity className="w-4 h-4 text-green-500" />
                <span className="text-sm text-white">Key Metrics</span>
              </div>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">52W High</span>
                  <span className="text-sm text-white">
                    ${(Math.max(...priceData.map(d => d.high))).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">52W Low</span>
                  <span className="text-sm text-white">
                    ${(Math.min(...priceData.map(d => d.low))).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">Avg Volume</span>
                  <span className="text-sm text-white">
                    {Math.floor(priceData.reduce((a, b) => a + b.volume, 0) / priceData.length)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">Volatility</span>
                  <span className="text-sm text-white">
                    {((bollingerBands[bollingerBands.length - 1]?.upper - bollingerBands[bollingerBands.length - 1]?.lower) / bollingerBands[bollingerBands.length - 1]?.middle * 100 || 0).toFixed(1)}%
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">RSI (14)</span>
                  <span className={`text-sm ${
                    (rsiData[rsiData.length - 1]?.value || 50) > 70 ? 'text-red-500' :
                    (rsiData[rsiData.length - 1]?.value || 50) < 30 ? 'text-green-500' : 'text-white'
                  }`}>
                    {(rsiData[rsiData.length - 1]?.value || 50).toFixed(1)}
                  </span>
                </div>
              </div>
            </Card>
            
            {itemInfo.coverUrl && (
              <Card className="research-rimlight-hover p-4 bg-[#0d1117]">
                <div className="flex items-center gap-2 mb-3">
                  <BookOpen className="w-4 h-4 text-pink-500" />
                  <span className="text-sm text-white">Cover</span>
                  {itemInfo.hasRealCover && (
                    <Badge className="text-xs bg-green-900/50 text-green-400 ml-auto">Live</Badge>
                  )}
                </div>
                <div className="aspect-[2/3] w-full rounded-lg overflow-hidden border border-gray-800">
                  <img 
                    src={itemInfo.coverUrl} 
                    alt={itemInfo.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
                {itemInfo.publisher && (
                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-xs text-gray-500">Publisher:</span>
                    <span className="text-xs text-gray-300">{itemInfo.publisher}</span>
                  </div>
                )}
                {itemInfo.era && (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-gray-500">Era:</span>
                    <span className="text-xs text-gray-300">{itemInfo.era}</span>
                  </div>
                )}
                {itemInfo.grade && (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs text-gray-500">Grade:</span>
                    <span className="text-xs text-gray-300">{itemInfo.grade}</span>
                  </div>
                )}
              </Card>
            )}
            
            {itemInfo.creators && itemInfo.creators.length > 0 && (
              <Card className="creator-rimlight-hover p-4 bg-[#0d1117]">
                <div className="flex items-center gap-2 mb-3">
                  <Pen className="w-4 h-4 text-purple-500" />
                  <span className="text-sm text-white">Creators</span>
                </div>
                <div className="space-y-2">
                  {itemInfo.creators.slice(0, 5).map((creator: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between">
                      <span className="text-xs text-gray-300">{creator.name}</span>
                      <Badge variant="outline" className="text-xs border-gray-700 text-gray-500">
                        {creator.role}
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>
            )}
            
            {itemInfo.characters && itemInfo.characters.length > 0 && (
              <Card className="markets-rimlight-hover p-4 bg-[#0d1117]">
                <div className="flex items-center gap-2 mb-3">
                  <Users className="w-4 h-4 text-orange-500" />
                  <span className="text-sm text-white">Characters</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {itemInfo.characters.slice(0, 8).map((char: string, idx: number) => (
                    <Badge key={idx} variant="outline" className="text-xs border-gray-700 text-gray-400">
                      {char}
                    </Badge>
                  ))}
                </div>
              </Card>
            )}
            
            <Card className="learn-rimlight-hover p-4 bg-[#0d1117]">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-4 h-4 text-cyan-500" />
                <span className="text-sm text-white">About</span>
              </div>
              
              <p className="text-xs text-gray-400 leading-relaxed mb-4">
                {itemInfo.storyline || itemInfo.significance || (
                  itemInfo.type === 'Key Issue' 
                    ? `${itemInfo.name} is a historically significant comic representing ${itemInfo.category}. Key issues like this are highly sought after by collectors and investors.`
                    : itemInfo.type === 'Franchise'
                    ? `The ${itemInfo.name} encompasses a wide range of comics, characters, and media. This index tracks the overall market performance of related assets.`
                    : `${itemInfo.name} is a popular character whose appearances drive significant collector interest and market activity.`
                )}
              </p>
              
              <div className="flex flex-wrap gap-2">
                {itemInfo.scarcityBand && (
                  <Badge 
                    className="text-xs"
                    style={{ 
                      backgroundColor: itemInfo.scarcityBand === 'MYTHIC' ? '#9333ea' : 
                                       itemInfo.scarcityBand === 'LEGENDARY' ? '#f97316' :
                                       itemInfo.scarcityBand === 'EPIC' ? '#a855f7' :
                                       itemInfo.scarcityBand === 'RARE' ? '#3b82f6' : '#6b7280',
                      color: 'white'
                    }}
                  >
                    {itemInfo.scarcityBand}
                  </Badge>
                )}
                <Badge variant="outline" className="text-xs border-gray-700 text-gray-400">
                  <Star className="w-3 h-3 mr-1" />
                  Popular
                </Badge>
                <Badge variant="outline" className="text-xs border-gray-700 text-gray-400">
                  <Shield className="w-3 h-3 mr-1" />
                  Blue Chip
                </Badge>
              </div>
            </Card>
            
            <Card className="portfolio-rimlight-hover p-4 bg-[#0d1117]">
              <div className="flex items-center gap-2 mb-4">
                <Target className="w-4 h-4 text-orange-500" />
                <span className="text-sm text-white">Quick Actions</span>
              </div>
              
              <div className="space-y-2">
                <Button className="w-full bg-green-600 hover:bg-green-700 text-white">
                  Buy
                </Button>
                <Button className="w-full bg-red-600 hover:bg-red-700 text-white">
                  Sell
                </Button>
                <Button variant="outline" className="w-full border-gray-700 text-gray-300">
                  Add to Watchlist
                </Button>
                <Link href={`/research`}>
                  <Button variant="outline" className="w-full border-pink-800 text-pink-400 hover:bg-pink-900/20">
                    Deep Research
                  </Button>
                </Link>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
