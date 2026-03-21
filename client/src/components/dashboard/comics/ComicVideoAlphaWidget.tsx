import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Play, Sparkles, RefreshCw, TrendingUp, Clock, Users, Target, Eye, Zap, ChevronRight, Star, X } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface VideoItem {
  id: string;
  title: string;
  channel: string;
  channelIcon: string;
  thumbnailUrl: string;
  publishedAt: string;
  duration: string;
  viewCount: string;
  aiAnalysis: {
    investmentScore: number;
    topMentions: string[];
    keyAction: { action: string; target: string; urgency: string };
    summary: string;
  };
}

interface FeaturedChannel {
  name: string;
  specialty: string;
  subscriberCount: string;
  reliability: number;
}

interface VideoIntelData {
  videos: VideoItem[];
  featuredChannels: FeaturedChannel[];
  trendingTopics: string[];
  weeklyPicks: string[];
}

export function ComicVideoAlphaWidget() {
  const [activeTab, setActiveTab] = useState<'feed' | 'channels' | 'insights'>('feed');
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);

  const { data, isLoading, refetch, isFetching } = useQuery<{ success: boolean; data: VideoIntelData }>({
    queryKey: ['/api/ai/video-intel-feed'],
    queryFn: async () => {
      const response = await fetch('/api/ai/video-intel-feed');
      if (!response.ok) throw new Error('Failed to fetch');
      return response.json();
    },
    staleTime: 300000
  });

  const intel = data?.data;

  const getActionColor = (action: string) => {
    const colors: Record<string, string> = {
      'buy': 'bg-green-500/20 text-green-400 border-green-500/50',
      'sell': 'bg-red-500/20 text-red-400 border-red-500/50',
      'watch': 'bg-blue-500/20 text-blue-400 border-blue-500/50',
      'research': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50'
    };
    return colors[action] || colors['watch'];
  };

  const getUrgencyColor = (urgency: string) => {
    const colors: Record<string, string> = {
      'immediate': 'text-red-400 animate-pulse',
      'soon': 'text-orange-400',
      'monitor': 'text-blue-400'
    };
    return colors[urgency] || colors['monitor'];
  };

  const getScoreGradient = (score: number) => {
    if (score >= 85) return 'from-green-500 to-emerald-400';
    if (score >= 70) return 'from-yellow-500 to-amber-400';
    return 'from-orange-500 to-red-400';
  };

  const getReliabilityColor = (reliability: number) => {
    if (reliability >= 80) return 'text-green-400';
    if (reliability >= 60) return 'text-yellow-400';
    return 'text-orange-400';
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col">
        <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Play className="w-5 h-5 text-red-500" />
            Comic Video Alpha
          </div>
        </CardHeader>
        <CardContent className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <motion.div 
              className="w-14 h-14 rounded-full bg-gradient-to-br from-red-500/30 to-orange-500/30 flex items-center justify-center"
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              <Play className="w-7 h-7 text-red-400" />
            </motion.div>
            <span className="text-sm text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>AI curating video intelligence...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] dashboard-rimlight-hover overflow-hidden flex flex-col" data-testid="widget-video-alpha">
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <Play className="w-5 h-5 text-red-500" />
            Comic Video Alpha
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-red-500/20 text-red-400 border-red-500/50 text-sm px-2 py-1">
              <Sparkles className="w-3 h-3 mr-1" />AI Curated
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

        <div className="flex gap-1 mt-2">
          {(['feed', 'channels', 'insights'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${activeTab === tab ? 'bg-red-500/30 text-red-300' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
              style={{ fontFamily: 'Hind, sans-serif' }}
            >
              {tab === 'feed' ? 'Video Feed' : tab === 'channels' ? 'Channels' : 'Insights'}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1 overflow-auto px-4 pb-4 pt-2">
        <AnimatePresence mode="wait">
          {activeTab === 'feed' && intel?.videos && (
            <motion.div
              key="feed"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              {intel.videos.map((video, i) => (
                <motion.div
                  key={video.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  onClick={() => { setSelectedVideo(video); setShowAnalysis(true); }}
                  className="bg-[#252B3C] rounded-lg p-3 border border-white/5 cursor-pointer hover:border-red-500/30 transition-all group"
                >
                  <div className="flex gap-3">
                    <div className="relative w-24 h-14 bg-gray-700 rounded-md overflow-hidden shrink-0">
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-8 h-8 rounded-full bg-red-600/80 flex items-center justify-center group-hover:scale-110 transition-transform">
                          <Play className="w-4 h-4 text-white ml-0.5" fill="white" />
                        </div>
                      </div>
                      <div className="absolute bottom-1 right-1 bg-black/70 px-1 rounded text-[10px] text-white">
                        {video.duration}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm text-white font-medium line-clamp-2 leading-tight mb-1" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {video.title}
                      </h4>
                      <div className="flex items-center gap-2 text-xs text-gray-400">
                        <span>{video.channelIcon}</span>
                        <span style={{ fontFamily: 'Hind, sans-serif' }}>{video.channel}</span>
                        <span>•</span>
                        <span style={{ fontFamily: 'Hind, sans-serif' }}>{video.publishedAt}</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <div className={`text-lg font-bold bg-gradient-to-r ${getScoreGradient(video.aiAnalysis.investmentScore)} bg-clip-text text-transparent`}>
                        {video.aiAnalysis.investmentScore}
                      </div>
                      <span className="text-[10px] text-gray-500">Score</span>
                    </div>
                  </div>
                  
                  <div className="mt-2 pt-2 border-t border-white/5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge className={`text-xs ${getActionColor(video.aiAnalysis.keyAction.action)}`}>
                          <Target className="w-3 h-3 mr-1" />
                          {video.aiAnalysis.keyAction.action.toUpperCase()}
                        </Badge>
                        <span className={`text-xs ${getUrgencyColor(video.aiAnalysis.keyAction.urgency)}`} style={{ fontFamily: 'Hind, sans-serif' }}>
                          {video.aiAnalysis.keyAction.urgency}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-500 group-hover:text-red-400 transition-colors" />
                    </div>
                    <p className="text-xs text-gray-400 mt-1 line-clamp-1" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {video.aiAnalysis.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1 mt-2">
                    {video.aiAnalysis.topMentions.slice(0, 3).map((mention, j) => (
                      <span key={j} className="text-xs px-1.5 py-0.5 bg-white/5 rounded text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {mention}
                      </span>
                    ))}
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}

          {activeTab === 'channels' && intel?.featuredChannels && (
            <motion.div
              key="channels"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-3"
            >
              <p className="text-xs text-gray-400 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                AI-curated channels trusted for comic market insights:
              </p>
              {intel.featuredChannels.map((channel, i) => (
                <div key={i} className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-red-500/30 to-orange-500/30 flex items-center justify-center">
                        <Play className="w-5 h-5 text-red-400" />
                      </div>
                      <div>
                        <h4 className="text-sm text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>{channel.name}</h4>
                        <span className="text-xs text-gray-400 flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          <span style={{ fontFamily: 'Hind, sans-serif' }}>{channel.subscriberCount}</span>
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-lg font-bold ${getReliabilityColor(channel.reliability)}`}>{channel.reliability}%</div>
                      <span className="text-[10px] text-gray-500">Reliability</span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>{channel.specialty}</p>
                </div>
              ))}
            </motion.div>
          )}

          {activeTab === 'insights' && intel && (
            <motion.div
              key="insights"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <div className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="w-4 h-4 text-yellow-400" />
                  <h4 className="text-sm text-gray-300" style={{ fontFamily: 'Hind, sans-serif' }}>Trending Topics</h4>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {intel.trendingTopics.map((topic, i) => (
                    <span key={i} className="text-xs px-2 py-1 bg-yellow-500/10 text-yellow-300 rounded-full" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {topic}
                    </span>
                  ))}
                </div>
              </div>

              <div className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 rounded-lg p-3 border border-green-500/20">
                <div className="flex items-center gap-2 mb-2">
                  <Star className="w-4 h-4 text-green-400" />
                  <h4 className="text-sm text-green-300" style={{ fontFamily: 'Hind, sans-serif' }}>Weekly Creator Picks</h4>
                </div>
                <p className="text-xs text-gray-400 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                  Comics highlighted by creators as undervalued:
                </p>
                <div className="space-y-1.5">
                  {intel.weeklyPicks.map((pick, i) => (
                    <div key={i} className="flex items-center gap-2 bg-white/5 rounded p-2">
                      <TrendingUp className="w-4 h-4 text-green-400" />
                      <span className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>{pick}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#252B3C] rounded-lg p-3 border border-white/5">
                <h4 className="text-sm text-gray-300 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>How to Use Video Intel</h4>
                <div className="space-y-2 text-xs text-gray-400" style={{ fontFamily: 'Hind, sans-serif' }}>
                  <p><strong className="text-white">Investment Score:</strong> Higher scores indicate videos with more actionable market insights.</p>
                  <p><strong className="text-white">Key Action:</strong> AI-recommended move based on video content (BUY/SELL/WATCH/RESEARCH).</p>
                  <p><strong className="text-white">Urgency:</strong> Timing importance - immediate, soon, or monitor status.</p>
                  <p><strong className="text-white">Top Mentions:</strong> Comics and characters discussed in the video.</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>

      <AnimatePresence>
        {showAnalysis && selectedVideo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowAnalysis(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#1A1F2E] rounded-xl border border-white/10 max-w-lg w-full max-h-[80vh] overflow-auto"
            >
              <div className="p-4 border-b border-white/10">
                <div className="flex items-start justify-between">
                  <div className="flex-1 pr-4">
                    <h3 className="text-lg text-white font-medium" style={{ fontFamily: 'Hind, sans-serif' }}>
                      {selectedVideo.title}
                    </h3>
                    <div className="flex items-center gap-2 mt-1 text-sm text-gray-400">
                      <span>{selectedVideo.channelIcon}</span>
                      <span style={{ fontFamily: 'Hind, sans-serif' }}>{selectedVideo.channel}</span>
                      <span>•</span>
                      <span style={{ fontFamily: 'Hind, sans-serif' }}>{selectedVideo.viewCount}</span>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowAnalysis(false)}
                    className="p-2 rounded-full hover:bg-white/10 transition-colors"
                  >
                    <X className="w-5 h-5 text-gray-400" />
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`text-3xl font-bold bg-gradient-to-r ${getScoreGradient(selectedVideo.aiAnalysis.investmentScore)} bg-clip-text text-transparent`}>
                      {selectedVideo.aiAnalysis.investmentScore}
                    </div>
                    <div>
                      <div className="text-sm text-gray-400">Investment Score</div>
                      <Badge className={`text-xs ${getActionColor(selectedVideo.aiAnalysis.keyAction.action)}`}>
                        {selectedVideo.aiAnalysis.keyAction.action.toUpperCase()} - {selectedVideo.aiAnalysis.keyAction.target}
                      </Badge>
                    </div>
                  </div>
                  <Badge className={`${getUrgencyColor(selectedVideo.aiAnalysis.keyAction.urgency)} bg-white/5`}>
                    <Clock className="w-3 h-3 mr-1" />
                    {selectedVideo.aiAnalysis.keyAction.urgency}
                  </Badge>
                </div>

                <div className="bg-[#252B3C] rounded-lg p-3">
                  <h4 className="text-sm text-gray-300 mb-2 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                    <Eye className="w-4 h-4 text-cyan-400" />
                    AI Summary
                  </h4>
                  <p className="text-sm text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {selectedVideo.aiAnalysis.summary}
                  </p>
                </div>

                <div className="bg-[#252B3C] rounded-lg p-3">
                  <h4 className="text-sm text-gray-300 mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>Comics & Characters Mentioned</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedVideo.aiAnalysis.topMentions.map((mention, i) => (
                      <span key={i} className="text-sm px-2 py-1 bg-red-500/10 text-red-300 rounded" style={{ fontFamily: 'Hind, sans-serif' }}>
                        {mention}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button 
                    onClick={() => setShowAnalysis(false)}
                    className="flex-1 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-gray-300 text-sm transition-colors"
                    style={{ fontFamily: 'Hind, sans-serif' }}
                  >
                    Close
                  </button>
                  <button 
                    className="flex-1 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 rounded-lg text-red-300 text-sm transition-colors flex items-center justify-center gap-2"
                    style={{ fontFamily: 'Hind, sans-serif' }}
                  >
                    <Play className="w-4 h-4" />
                    Watch Video
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}