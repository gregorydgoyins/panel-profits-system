import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Newspaper, TrendingUp, TrendingDown, Minus, Sparkles, Zap, Clock, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface Headline {
  title: string;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  impact: 'high' | 'medium' | 'low';
  category: string;
  summary: string;
  affectedAssets: string[];
}

interface CulturalPulseData {
  headlines: Headline[];
  overallSentiment: number;
  trendingTopics: string[];
  marketMood: string;
}

export function CulturalPulseWidget() {
  const [activeHeadline, setActiveHeadline] = useState(0);

  const { data, isLoading, refetch, isFetching } = useQuery<{ success: boolean; data: CulturalPulseData }>({
    queryKey: ['/api/ai/cultural-pulse'],
    refetchInterval: 120000,
    staleTime: 60000
  });

  const pulse = data?.data;
  const headlines = pulse?.headlines || [];
  const trendingTopics = pulse?.trendingTopics || [];

  const getSentimentIcon = (sentiment: string) => {
    if (sentiment === 'bullish') return <TrendingUp className="w-4 h-4 text-green-400" />;
    if (sentiment === 'bearish') return <TrendingDown className="w-4 h-4 text-red-400" />;
    return <Minus className="w-4 h-4 text-yellow-400" />;
  };

  const getImpactColor = (impact: string) => {
    if (impact === 'high') return 'bg-red-500/20 text-red-400 border-red-500/50';
    if (impact === 'medium') return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50';
    return 'bg-blue-500/20 text-blue-400 border-blue-500/50';
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      'Movie/TV': 'bg-purple-500/20 text-purple-400',
      'Auction': 'bg-green-500/20 text-green-400',
      'Creator': 'bg-blue-500/20 text-blue-400',
      'Industry': 'bg-orange-500/20 text-orange-400',
      'Speculation': 'bg-pink-500/20 text-pink-400'
    };
    return colors[category] || 'bg-gray-500/20 text-gray-400';
  };

  const getSentimentGradient = (sentiment: number) => {
    if (sentiment >= 70) return 'from-green-500 to-emerald-600';
    if (sentiment >= 50) return 'from-yellow-500 to-amber-600';
    return 'from-red-500 to-rose-600';
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="cultural-pulse-chronicle" categoryColor="#EC4899" />
            <Newspaper className="w-5 h-5 text-cyan-500" />
            Cultural Pulse Chronicle
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
            <span className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>AI analyzing market culture...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-cultural-pulse">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="cultural-pulse-chronicle" categoryColor="#EC4899" />
            <Newspaper className="w-5 h-5 text-cyan-500" />
            Cultural Pulse Chronicle
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/50 text-sm px-2 py-1">
              <Sparkles className="w-3 h-3 mr-1" />AI Live
            </Badge>
            <button 
              onClick={() => refetch()} 
              className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
              disabled={isFetching}
            >
              <RefreshCw className={`w-4 h-4 text-gray-400 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-4 mt-2">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>Market Sentiment</span>
              <span className="text-lg text-white" style={{ fontFamily: 'Hind, sans-serif' }}>{pulse?.overallSentiment || 50}%</span>
            </div>
            <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
              <motion.div 
                className={`h-full bg-gradient-to-r ${getSentimentGradient(pulse?.overallSentiment || 50)}`}
                initial={{ width: 0 }}
                animate={{ width: `${pulse?.overallSentiment || 50}%` }}
                transition={{ duration: 1, ease: 'easeOut' }}
              />
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-hidden px-4 pb-4 pt-2">
        <div className="h-full flex flex-col gap-3">
          <AnimatePresence mode="wait">
            {headlines.length > 0 && headlines[activeHeadline] ? (
              <motion.div 
                key={activeHeadline}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="flex-1 bg-gradient-to-br from-[#252B3C] to-[#1E2433] rounded-lg p-4 border border-white/5"
              >
                <div className="flex items-start gap-3 mb-3">
                  {getSentimentIcon(headlines[activeHeadline]?.sentiment || 'neutral')}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge className={`text-xs ${getCategoryColor(headlines[activeHeadline]?.category || 'Industry')}`}>
                        {headlines[activeHeadline]?.category || 'News'}
                      </Badge>
                      <Badge className={`text-xs ${getImpactColor(headlines[activeHeadline]?.impact || 'medium')}`}>
                        <Zap className="w-3 h-3 mr-0.5" />
                        {(headlines[activeHeadline]?.impact || 'medium').toUpperCase()}
                      </Badge>
                    </div>
                    <h3 className="text-white text-base leading-tight mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {headlines[activeHeadline]?.title || 'Loading...'}
                    </h3>
                    <p className="text-gray-400 text-sm leading-relaxed" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {headlines[activeHeadline]?.summary || ''}
                    </p>
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-white/10">
                  {(headlines[activeHeadline]?.affectedAssets || []).map((asset, i) => (
                    <span key={i} className="text-xs px-2 py-0.5 bg-white/5 rounded text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {asset}
                    </span>
                  ))}
                </div>
              </motion.div>
            ) : (
              <div className="flex-1 flex items-center justify-center bg-[#252B3C] rounded-lg p-4">
                <span className="text-gray-500 text-sm" style={{ fontFamily: 'Hind, sans-serif' }}>No headlines available</span>
              </div>
            )}
          </AnimatePresence>
          
          {headlines.length > 1 && (
            <div className="flex gap-1.5 justify-center">
              {headlines.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setActiveHeadline(i)}
                  className={`w-2 h-2 rounded-full transition-all ${
                    i === activeHeadline ? 'bg-cyan-500 w-6' : 'bg-gray-600 hover:bg-gray-500'
                  }`}
                />
              ))}
            </div>
          )}

          {trendingTopics.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
              <span className="text-xs text-gray-500 mr-2" style={{ fontFamily: 'Hind, sans-serif' }}>Trending:</span>
              {trendingTopics.map((topic, i) => (
                <Badge key={i} variant="outline" className="text-xs border-cyan-500/30 text-cyan-400">
                  #{topic}
                </Badge>
              ))}
            </div>
          )}
          
          <p className="text-xs text-gray-500 italic" style={{ fontFamily: 'Hind, sans-serif' }}>
            {pulse?.marketMood}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
