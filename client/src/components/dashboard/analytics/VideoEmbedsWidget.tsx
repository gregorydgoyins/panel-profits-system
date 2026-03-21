import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Play, ExternalLink, Clock } from 'lucide-react';
import { useState } from 'react';

interface Video {
  id: number;
  videoId: string;
  title: string;
  channel: string;
  publishedAt: string;
  description: string;
  thumbnailUrl: string;
  embedUrl: string;
}

export function VideoEmbedsWidget() {
  const [activeVideo, setActiveVideo] = useState<string | null>(null);

  const { data: response, isLoading } = useQuery<{ success: boolean; data: Video[] }>({
    queryKey: ['/api/videos?limit=4'],
    refetchInterval: 300000
  });

  const videos = response?.data || [];

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return date.toLocaleDateString();
  };

  if (isLoading) {
    return (
      <Card className="h-full !bg-[#1A1F2E] news-rimlight-hover">
        <CardHeader className="pb-2 pt-3">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '14pt' }}>
            <Play className="h-4 w-4 text-red-500" />
            Comic Videos
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="aspect-video bg-slate-700/50 rounded animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full !bg-[#1A1F2E] news-rimlight-hover overflow-hidden">
      <CardHeader className="pb-2 pt-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: '300', fontSize: '14pt' }}>
            <Play className="h-4 w-4 text-red-500" />
            Comic Videos
          </div>
          <span className="text-xs text-muted-foreground">{videos.length} videos</span>
        </div>
      </CardHeader>
      <CardContent className="pt-0 pb-2">
        {activeVideo ? (
          <div className="relative">
            <iframe
              src={`https://www.youtube.com/embed/${activeVideo}?autoplay=1`}
              className="w-full aspect-video rounded-lg"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
            <button 
              onClick={() => setActiveVideo(null)}
              className="absolute top-2 right-2 px-2 py-1 bg-black/70 rounded text-xs text-white hover:bg-black"
            >
              Close
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {videos.slice(0, 4).map((video) => (
              <div 
                key={video.id}
                onClick={() => setActiveVideo(video.videoId)}
                className="group relative cursor-pointer rounded-lg overflow-hidden hover:ring-2 hover:ring-emerald-500/50 transition-all"
              >
                <img 
                  src={video.thumbnailUrl} 
                  alt={video.title}
                  className="w-full aspect-video object-cover"
                />
                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-all flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Play className="w-5 h-5 text-white ml-0.5" fill="white" />
                  </div>
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/90 to-transparent">
                  <p className="text-[10px] text-white line-clamp-2 leading-tight">{video.title}</p>
                  <div className="flex items-center gap-1 mt-0.5 text-[9px] text-gray-400">
                    <Clock className="w-2.5 h-2.5" />
                    <span>{formatDate(video.publishedAt)}</span>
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
