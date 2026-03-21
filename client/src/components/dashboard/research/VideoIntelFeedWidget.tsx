import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Youtube, Clock } from 'lucide-react';
import { WidgetInfoButton } from '../shared/WidgetInfoButton';

interface Video {
  videoId: string;
  title: string;
  channel: string;
  timestamp: string | null;
  thumbnailUrl: string | null;
  score: number;
}

export function VideoIntelFeedWidget() {
  const { data, isLoading } = useQuery<{ success: boolean; data: Video[] }>({
    queryKey: ['/api/pinecone/video-feed?limit=6'],
    refetchInterval: 120000
  });

  const videos = data?.data || [];

  const formatDate = (ts: string | null) => {
    if (!ts) return '';
    try {
      const date = new Date(ts);
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch { return ''; }
  };

  return (
    <Card 
      className="h-full !bg-[#1A1F2E] overflow-hidden flex flex-col rounded-lg research-rimlight-hover" 
      data-testid="widget-video-intel-feed"
      data-category="research"
    >
      <CardHeader className="pb-2 pt-3 px-4 space-y-0 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '18pt' }}>
            <WidgetInfoButton widgetId="video-intel-feed" categoryColor="#8B5CF6" />
            <Youtube className="w-5 h-5 text-red-500" />
            Video Intel Feed
          </div>
          <span style={{ 
            fontSize: '12px', 
            backgroundColor: 'rgba(239, 68, 68, 0.2)', 
            color: 'rgb(248, 113, 113)', 
            border: '1px solid rgba(239, 68, 68, 0.5)', 
            padding: '4px 8px', 
            borderRadius: '4px' 
          }}>
            Pinecone AI
          </span>
        </div>
        <p className="text-muted-foreground text-sm mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300' }}>
          Comic analysis videos from embedded content
        </p>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden px-4 pb-4 pt-2">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-20 bg-[#252B3C] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : videos.length === 0 ? (
          <div className="h-full flex items-center justify-center text-muted-foreground">
            No videos available
          </div>
        ) : (
          <div className="space-y-3 h-full overflow-y-auto">
            {videos.map((video) => (
              <div
                key={video.videoId}
                className="flex gap-3 p-2 rounded-lg bg-[#252B3C]"
              >
                <div className="w-28 h-16 shrink-0 rounded overflow-hidden bg-black">
                  {video.thumbnailUrl ? (
                    <img 
                      src={video.thumbnailUrl} 
                      alt={video.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Youtube className="w-8 h-8 text-red-500/50" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm text-foreground line-clamp-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {video.title}
                  </h4>
                  <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                    <span>{video.channel}</span>
                    {video.timestamp && (
                      <>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDate(video.timestamp)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
