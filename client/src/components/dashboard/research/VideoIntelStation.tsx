import { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Youtube, Clock, Radio, TrendingUp, Star, Zap, DollarSign, Eye } from 'lucide-react';

interface Video {
  videoId: string;
  title: string;
  channel: string;
  timestamp: string | null;
  thumbnailUrl: string | null;
  score?: number;
  signalType?: string;
  relevanceScore?: number;
}

const SIGNAL_COLORS: Record<string, { text: string; bg: string; border: string }> = {
  SPECULATION: { text: '#fb923c', bg: 'rgba(249,115,22,0.15)', border: 'rgba(249,115,22,0.4)' },
  KEY_ISSUE:   { text: '#facc15', bg: 'rgba(234,179,8,0.15)',  border: 'rgba(234,179,8,0.4)' },
  GRADING:     { text: '#c084fc', bg: 'rgba(168,85,247,0.15)', border: 'rgba(168,85,247,0.4)' },
  VALUATION:   { text: '#4ade80', bg: 'rgba(34,197,94,0.15)',  border: 'rgba(34,197,94,0.4)' },
  REVIEW:      { text: '#60a5fa', bg: 'rgba(59,130,246,0.15)', border: 'rgba(59,130,246,0.4)' },
  ANALYSIS:    { text: '#22d3ee', bg: 'rgba(6,182,212,0.15)',  border: 'rgba(6,182,212,0.4)' },
};

const SIGNAL_ICONS: Record<string, any> = {
  SPECULATION: TrendingUp,
  KEY_ISSUE: Star,
  GRADING: Zap,
  VALUATION: DollarSign,
  REVIEW: Eye,
  ANALYSIS: Radio,
};

const ALL_SIGNAL_TYPES = ['ALL', 'SPECULATION', 'KEY_ISSUE', 'GRADING', 'VALUATION', 'REVIEW', 'ANALYSIS'];

function formatDate(ts: string | null): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch { return ''; }
}

function deduplicateVideos(lists: Video[][]): Video[] {
  const seen = new Set<string>();
  const result: Video[] = [];
  for (const list of lists) {
    for (const v of list) {
      if (!seen.has(v.videoId)) {
        seen.add(v.videoId);
        result.push(v);
      }
    }
  }
  return result;
}

export function VideoIntelStation() {
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('ALL');
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const { data: feedData, isLoading: feedLoading } = useQuery<{ success: boolean; data: Video[] }>({
    queryKey: ['/api/pinecone/video-feed?limit=12'],
    refetchInterval: 120000,
  });

  const { data: signalData, isLoading: signalLoading } = useQuery<{ success: boolean; data: Video[] }>({
    queryKey: ['/api/pinecone/market-signals?limit=10'],
    refetchInterval: 180000,
  });

  const isLoading = feedLoading || signalLoading;

  const allVideos = deduplicateVideos([
    feedData?.data || [],
    signalData?.data || [],
  ]);

  const filtered = activeFilter === 'ALL'
    ? allVideos
    : allVideos.filter(v => v.signalType === activeFilter);

  useEffect(() => {
    if (allVideos.length > 0 && !selectedVideoId) {
      setSelectedVideoId(allVideos[0].videoId);
    }
  }, [allVideos.length]);

  const selected = allVideos.find(v => v.videoId === selectedVideoId) || allVideos[0] || null;

  const signalTypesPresent = ['ALL', ...Array.from(new Set(allVideos.map(v => v.signalType).filter(Boolean) as string[]))];

  return (
    <div
      className="h-full w-full flex rounded-lg overflow-hidden"
      style={{ backgroundColor: '#0d1117', border: '1px solid rgba(255,255,255,0.08)' }}
    >
      {/* LEFT: Player */}
      <div className="flex flex-col" style={{ width: '62%', borderRight: '1px solid rgba(255,255,255,0.08)' }}>
        {/* Player area */}
        <div className="relative bg-black" style={{ paddingTop: '56.25%', flexShrink: 0 }}>
          {isLoading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-[#0a0f1a]">
              <div className="w-10 h-10 rounded-full animate-pulse" style={{ backgroundColor: 'rgba(255,255,255,0.06)' }} />
            </div>
          ) : selected ? (
            <iframe
              ref={iframeRef}
              className="absolute inset-0 w-full h-full"
              src={`https://www.youtube-nocookie.com/embed/${selected.videoId}?rel=0&modestbranding=1&color=white`}
              title={selected.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              style={{ border: 'none' }}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ backgroundColor: '#0a0f1a' }}>
              <Youtube className="w-10 h-10 mb-2" style={{ color: 'rgba(255,255,255,0.2)' }} />
              <span className="text-xs" style={{ color: 'rgba(255,255,255,0.3)', fontFamily: 'Hind, sans-serif' }}>No video intel available</span>
            </div>
          )}
        </div>

        {/* Attribution block below player */}
        {selected && (
          <div className="px-4 py-3 flex-1" style={{ backgroundColor: '#111827' }}>
            <div className="flex items-start gap-2 mb-1">
              <Youtube className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: '#ef4444' }} />
              <div className="flex-1 min-w-0">
                <p
                  className="leading-snug line-clamp-2"
                  style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300, fontSize: '13px', color: 'rgba(255,255,255,0.85)' }}
                >
                  {selected.title}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span style={{ fontFamily: 'Hind, sans-serif', fontSize: '11px', color: 'rgba(255,255,255,0.45)' }}>
                    {selected.channel}
                  </span>
                  {selected.timestamp && (
                    <>
                      <span style={{ color: 'rgba(255,255,255,0.2)', fontSize: '11px' }}>·</span>
                      <span className="flex items-center gap-1" style={{ fontSize: '11px', color: 'rgba(255,255,255,0.35)', fontFamily: 'Hind, sans-serif' }}>
                        <Clock className="w-2.5 h-2.5" />
                        {formatDate(selected.timestamp)}
                      </span>
                    </>
                  )}
                  <span
                    className="ml-auto"
                    style={{
                      fontSize: '9px',
                      fontFamily: 'Hind, sans-serif',
                      color: 'rgba(255,255,255,0.2)',
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                    }}
                  >
                    via YouTube
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT: Playlist */}
      <div className="flex flex-col" style={{ width: '38%', backgroundColor: '#0d1117' }}>
        {/* Header */}
        <div className="px-3 pt-3 pb-2 shrink-0">
          <div className="flex items-center gap-2 mb-2">
            <Radio className="w-4 h-4" style={{ color: '#22d3ee' }} />
            <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300, fontSize: '14px', color: 'rgba(255,255,255,0.8)' }}>
              Video Intel
            </span>
            <span
              style={{
                marginLeft: 'auto',
                fontSize: '10px',
                fontFamily: 'Hind, sans-serif',
                color: 'rgba(255,255,255,0.3)',
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
              }}
            >
              {allVideos.length} feeds
            </span>
          </div>

          {/* Signal type filter pills */}
          <div className="flex gap-1 flex-wrap">
            {signalTypesPresent.map(type => {
              const colors = SIGNAL_COLORS[type];
              const isActive = activeFilter === type;
              return (
                <button
                  key={type}
                  onClick={() => setActiveFilter(type)}
                  style={{
                    fontFamily: 'Hind, sans-serif',
                    fontSize: '9px',
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    padding: '2px 6px',
                    borderRadius: '3px',
                    border: isActive
                      ? `1px solid ${colors?.border || 'rgba(255,255,255,0.5)'}`
                      : '1px solid rgba(255,255,255,0.1)',
                    backgroundColor: isActive
                      ? (colors?.bg || 'rgba(255,255,255,0.1)')
                      : 'transparent',
                    color: isActive
                      ? (colors?.text || '#fff')
                      : 'rgba(255,255,255,0.35)',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                  }}
                >
                  {type === 'ALL' ? 'All' : type.replace('_', ' ')}
                </button>
              );
            })}
          </div>
        </div>

        {/* Divider */}
        <div style={{ height: '1px', backgroundColor: 'rgba(255,255,255,0.06)', flexShrink: 0 }} />

        {/* Scrollable playlist */}
        <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.1) transparent' }}>
          {isLoading ? (
            <div className="p-3 space-y-2">
              {[1,2,3,4,5].map(i => (
                <div key={i} className="flex gap-2 animate-pulse">
                  <div className="w-20 h-11 rounded shrink-0" style={{ backgroundColor: 'rgba(255,255,255,0.05)' }} />
                  <div className="flex-1 space-y-1">
                    <div className="h-2.5 rounded" style={{ backgroundColor: 'rgba(255,255,255,0.05)', width: '85%' }} />
                    <div className="h-2 rounded" style={{ backgroundColor: 'rgba(255,255,255,0.04)', width: '60%' }} />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <span style={{ color: 'rgba(255,255,255,0.25)', fontSize: '12px', fontFamily: 'Hind, sans-serif' }}>
                No signals for this filter
              </span>
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {filtered.map((video) => {
                const isSelected = video.videoId === selectedVideoId;
                const colors = video.signalType ? SIGNAL_COLORS[video.signalType] : null;
                const Icon = video.signalType ? (SIGNAL_ICONS[video.signalType] || Radio) : null;

                return (
                  <button
                    key={video.videoId}
                    onClick={() => setSelectedVideoId(video.videoId)}
                    className="w-full text-left flex gap-2 rounded p-1.5 transition-all duration-150"
                    style={{
                      backgroundColor: isSelected ? 'rgba(255,255,255,0.07)' : 'transparent',
                      border: isSelected
                        ? '1px solid rgba(255,255,255,0.15)'
                        : '1px solid transparent',
                      boxShadow: isSelected ? '0 0 8px rgba(255,255,255,0.05)' : 'none',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={e => {
                      if (!isSelected) {
                        (e.currentTarget as HTMLElement).style.backgroundColor = 'rgba(255,255,255,0.04)';
                      }
                    }}
                    onMouseLeave={e => {
                      if (!isSelected) {
                        (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent';
                      }
                    }}
                  >
                    {/* Thumbnail */}
                    <div
                      className="shrink-0 rounded overflow-hidden bg-black"
                      style={{ width: '80px', height: '45px' }}
                    >
                      {video.thumbnailUrl ? (
                        <img
                          src={video.thumbnailUrl}
                          alt={video.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Youtube className="w-5 h-5" style={{ color: 'rgba(239,68,68,0.4)' }} />
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p
                        className="line-clamp-2 leading-tight mb-1"
                        style={{
                          fontFamily: 'Hind, sans-serif',
                          fontWeight: 300,
                          fontSize: '11px',
                          color: isSelected ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.65)',
                        }}
                      >
                        {video.title}
                      </p>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="truncate"
                          style={{ fontFamily: 'Hind, sans-serif', fontSize: '9px', color: 'rgba(255,255,255,0.3)' }}
                        >
                          {video.channel}
                        </span>
                        {video.signalType && colors && (
                          <span
                            className="flex items-center gap-0.5 shrink-0"
                            style={{
                              fontSize: '8px',
                              fontFamily: 'Hind, sans-serif',
                              letterSpacing: '0.04em',
                              textTransform: 'uppercase',
                              padding: '1px 4px',
                              borderRadius: '2px',
                              backgroundColor: colors.bg,
                              color: colors.text,
                              border: `1px solid ${colors.border}`,
                            }}
                          >
                            {Icon && <Icon className="w-2 h-2 mr-0.5" />}
                            {video.signalType.replace('_', ' ')}
                          </span>
                        )}
                        {video.relevanceScore != null && (
                          <span style={{ fontSize: '9px', color: 'rgba(255,255,255,0.25)', fontFamily: 'Hind, sans-serif' }}>
                            {video.relevanceScore}%
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
