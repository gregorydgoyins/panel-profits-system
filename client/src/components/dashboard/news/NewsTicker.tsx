import { subscribePulse } from "@/utils/timePulse";
import { useQuery } from '@tanstack/react-query';
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Link } from 'wouter';
import { Settings, X } from 'lucide-react';

interface NewsItem {
  id: string;
  headline: string;
  url: string;
  publishedAt: string;
  source: string;
  region?: 'us' | 'uk' | 'global';
}

// ── Comprehensive source palette ─────────────────────────────────────────────
// Each entry: bg = pill background, text = label text color, label = what shows in pill
const SOURCE_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  'CBR':                   { bg: '#c1121f', text: '#fff', label: 'CBR' },
  'Bleeding Cool':         { bg: '#e85d04', text: '#fff', label: 'Bleeding Cool' },
  'The Beat':              { bg: '#7b2d8b', text: '#fff', label: 'The Beat' },
  'AIPT Comics':           { bg: '#1b6b3a', text: '#fff', label: 'AIPT Comics' },
  'AIPT':                  { bg: '#1b6b3a', text: '#fff', label: 'AIPT' },
  'ICv2':                  { bg: '#1d3557', text: '#fff', label: 'ICv2' },
  'Newsarama':             { bg: '#c77d05', text: '#fff', label: 'Newsarama' },
  'CGC':                   { bg: '#2176ae', text: '#fff', label: 'CGC' },
  'Heritage':              { bg: '#264653', text: '#fff', label: 'Heritage' },
  'Multiversity Comics':   { bg: '#0077b6', text: '#fff', label: 'Multiversity' },
  'Multiversity':          { bg: '#0077b6', text: '#fff', label: 'Multiversity' },
  'Major Spoilers':        { bg: '#c9184a', text: '#fff', label: 'Major Spoilers' },
  'Broken Frontier':       { bg: '#9d0208', text: '#fff', label: 'Broken Frontier' },
  'ANN':                   { bg: '#d00060', text: '#fff', label: 'ANN' },
  'Anime News Network':    { bg: '#d00060', text: '#fff', label: 'Anime News' },
  'ComicBook.com':         { bg: '#1565c0', text: '#fff', label: 'ComicBook.com' },
  'Comic Book Herald':     { bg: '#6a0dad', text: '#fff', label: 'CB Herald' },
  'GoCollect':             { bg: '#00796b', text: '#fff', label: 'GoCollect' },
  '13th Dimension':        { bg: '#6d4c41', text: '#fff', label: '13th Dimension' },
  'SuperHeroHype':         { bg: '#b71c1c', text: '#fff', label: 'SHH' },
  'Nerdist':               { bg: '#4527a0', text: '#fff', label: 'Nerdist' },
  'Shelfdust':             { bg: '#558b2f', text: '#fff', label: 'Shelfdust' },
  'The Comics Journal':    { bg: '#37474f', text: '#fff', label: 'TCJ' },
  'NerdSync':              { bg: '#e53935', text: '#fff', label: 'NerdSync' },
  'Weird Science DC':      { bg: '#283593', text: '#fff', label: 'Weird Science' },
  'Key Collector Comics':  { bg: '#e65100', text: '#fff', label: 'Key Collector' },
  'ScreenRant':            { bg: '#880e4f', text: '#fff', label: 'ScreenRant' },
  'DC Comics News':        { bg: '#1565c0', text: '#fff', label: 'DC Comics News' },
  'Hollywood Reporter':    { bg: '#7f1d1d', text: '#fff', label: 'THR' },
  'Deadline':              { bg: '#1c1c1c', text: '#fff', label: 'Deadline' },
  'Variety':               { bg: '#2d3748', text: '#fff', label: 'Variety' },
  'Marvel News':           { bg: '#a50000', text: '#fff', label: 'Marvel News' },
  'IGN Comics':            { bg: '#c0392b', text: '#fff', label: 'IGN Comics' },
  'Comics Beat':           { bg: '#0a3d62', text: '#fff', label: 'Comics Beat' },
  'Weird Science Marvel':  { bg: '#a50000', text: '#fff', label: 'Weird Science' },
};

// Dynamic color generator for unknown sources (deterministic based on name)
function getSourceColor(source: string): { bg: string; text: string; label: string } {
  if (SOURCE_COLORS[source]) return SOURCE_COLORS[source];
  // Deterministic color from source name hash
  const PALETTE = [
    '#1565c0', '#6a0dad', '#00796b', '#c77d05', '#7b2d8b',
    '#1b6b3a', '#9d0208', '#e85d04', '#2176ae', '#c9184a',
    '#4527a0', '#558b2f', '#37474f', '#e65100', '#283593',
  ];
  let hash = 0;
  for (let i = 0; i < source.length; i++) hash = (hash * 31 + source.charCodeAt(i)) & 0xffffffff;
  const bg = PALETTE[Math.abs(hash) % PALETTE.length];
  return { bg, text: '#fff', label: source.length > 16 ? source.slice(0, 14) + '…' : source };
}

const REGION_FLAG: Record<string, string> = { uk: '🇬🇧 ', global: '🌐 ', us: '' };
const PIXELS_PER_SECOND = 28;
const FILTER_STORAGE_KEY = 'pp_news_source_filters';

function loadFilters(): Record<string, boolean> {
  try { const raw = localStorage.getItem(FILTER_STORAGE_KEY); return raw ? JSON.parse(raw) : {}; }
  catch { return {}; }
}
function saveFilters(filters: Record<string, boolean>) {
  try { localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(filters)); } catch {}
}

// ── Injected CSS for animations ───────────────────────────────────────────────
const TICKER_STYLE_ID = 'pp-ticker-style';
if (typeof document !== 'undefined' && !document.getElementById(TICKER_STYLE_ID)) {
  const s = document.createElement('style');
  s.id = TICKER_STYLE_ID;
  s.textContent = `
    @keyframes pp-dot-pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.4; transform: scale(0.7); }
    }
    @keyframes pp-pill-shine {
      0%   { background-position: -200% center; }
      100% { background-position: 300% center; }
    }
    @keyframes pp-pill-enter {
      from { opacity: 0; transform: translateY(3px) scale(0.94); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }
    .pp-live-dot {
      width: 5px; height: 5px; border-radius: 50%;
      background: #fff; display: inline-block;
      animation: pp-dot-pulse 1.4s ease-in-out infinite;
    }
    .pp-news-item:hover .pp-headline-text {
      color: rgba(255,255,255,0.97) !important;
      text-shadow: 0 0 12px rgba(255,255,255,0.18);
    }
    .pp-source-pill {
      position: relative;
      overflow: hidden;
      transition: box-shadow 0.2s, filter 0.2s, transform 0.15s !important;
    }
    .pp-source-pill::after {
      content: '';
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      background: linear-gradient(
        105deg,
        transparent 30%,
        rgba(255,255,255,0.35) 50%,
        transparent 70%
      );
      background-size: 200% 100%;
      background-position: -200% center;
      border-radius: inherit;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.15s;
    }
    .pp-news-item:hover .pp-source-pill::after {
      opacity: 1;
      animation: pp-pill-shine 0.7s ease forwards;
    }
    .pp-news-item:hover .pp-source-pill {
      transform: translateY(-1px) scale(1.04) !important;
    }
  `;
  document.head.appendChild(s);
}

export function NewsTicker() {
  const [, forcePulse] = useState(0);
  useEffect(() => { const unsub = subscribePulse(() => forcePulse(v => v + 1)); return unsub; }, []);

  const trackRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const positionRef = useRef(0);
  const animationFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const initialOffset = useMemo(() => Math.random() * 400, []);

  const [showFilters, setShowFilters] = useState(false);
  const [hiddenSources, setHiddenSources] = useState<Record<string, boolean>>(loadFilters);

  const toggleSource = useCallback((source: string) => {
    setHiddenSources(prev => {
      const next = { ...prev, [source]: !prev[source] };
      saveFilters(next);
      return next;
    });
  }, []);

  const { data: news = [], isLoading } = useQuery<NewsItem[]>({
    queryKey: ['/api/news/rss'],
    queryFn: async () => {
      const response = await fetch('/api/news/rss');
      if (!response.ok) throw new Error('Failed to fetch news');
      const result = await response.json();
      const items = result.data || result || [];
      return items.map((item: any) => ({
        id: item.id,
        headline: item.headline || item.title,
        url: item.url || item.link || '#',
        publishedAt: item.published_at || item.pubDate || item.publishedAt || new Date().toISOString(),
        source: item.source || 'Comic News',
        region: item.region || 'us',
      }));
    },
    refetchInterval: 30000,
    refetchIntervalInBackground: true,
    staleTime: 10000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const allSources = useMemo(() => {
    const seen = new Set<string>();
    news.forEach(n => seen.add(n.source));
    return Array.from(seen).sort();
  }, [news]);

  const filteredNews = useMemo(
    () => news.filter(n => !hiddenSources[n.source]),
    [news, hiddenSources]
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track || filteredNews.length === 0) return;
    positionRef.current = -initialOffset;
    lastTimeRef.current = performance.now();
    const animate = (currentTime: number) => {
      if (track && !isPaused) {
        const deltaTime = currentTime - lastTimeRef.current;
        lastTimeRef.current = currentTime;
        positionRef.current -= (PIXELS_PER_SECOND * deltaTime) / 1000;
        const trackWidth = track.scrollWidth / 2;
        if (Math.abs(positionRef.current) >= trackWidth) positionRef.current = 0;
        track.style.transform = `translateX(${positionRef.current}px)`;
      } else {
        lastTimeRef.current = currentTime;
      }
      animationFrameRef.current = requestAnimationFrame(animate);
    };
    animationFrameRef.current = requestAnimationFrame(animate);
    return () => { if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current); };
  }, [isPaused, initialOffset, filteredNews.length]);

  if (isLoading || news.length === 0) {
    return (
      <div className="bg-card/80 border-b border-border overflow-hidden">
        <div className="flex items-center" style={{ height: '38px' }}>
          <div className="bg-primary px-4 h-full flex items-center text-xs text-primary-foreground shrink-0"
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300, fontSize: '10px', letterSpacing: '0.1em' }}>
            COMIC NEWS
          </div>
          <div className="flex-1 flex items-center justify-center">
            <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Loading comic book news...
            </span>
          </div>
        </div>
      </div>
    );
  }

  const duplicatedNews = [...filteredNews, ...filteredNews];
  const hiddenCount = Object.values(hiddenSources).filter(Boolean).length;

  return (
    <div style={{ backgroundColor: '#0a0f1c', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
      {/* ── Main ticker row ─────────────────────────────────────────────── */}
      <div
        className="flex items-center"
        style={{ height: '38px' }}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        data-testid="news-ticker"
      >
        {/* LIVE label */}
        <div style={{
          padding: '0 12px', height: '100%',
          display: 'flex', alignItems: 'center', gap: '6px',
          background: 'linear-gradient(135deg, #c1121f 0%, #e63946 100%)',
          flexShrink: 0, zIndex: 10,
        }}>
          <span className="pp-live-dot" />
          <span style={{ fontFamily: 'Hind, sans-serif', fontSize: '10px', letterSpacing: '0.12em', color: '#fff', textTransform: 'uppercase' }}>
            Live
          </span>
        </div>

        <div style={{ width: '1px', height: '100%', backgroundColor: 'rgba(255,255,255,0.08)', flexShrink: 0 }} />

        {/* Scroll track */}
        <div className="flex-1 overflow-hidden relative">
          <div
            ref={trackRef}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0', whiteSpace: 'nowrap', willChange: 'transform' }}
          >
            {duplicatedNews.map((item, index) => {
              const cfg = getSourceColor(item.source);
              const flag = REGION_FLAG[item.region || 'us'] || '';

              return (
                <Link
                  key={`${item.id}-${index}`}
                  href={`/news/${encodeURIComponent(item.id)}`}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0', textDecoration: 'none', flexShrink: 0 }}
                  className="pp-news-item"
                  data-testid={`news-item-${item.id}`}
                >
                  {/* Source pill */}
                  <span
                    className="pp-source-pill"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      margin: '0 8px',
                      padding: '0 10px',
                      height: '20px',
                      background: `linear-gradient(135deg, ${cfg.bg} 0%, ${cfg.bg}cc 100%)`,
                      color: cfg.text,
                      fontSize: '9px',
                      fontFamily: 'Hind, sans-serif',
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      flexShrink: 0,
                      gap: '3px',
                      borderRadius: '3px',
                      boxShadow: `0 1px 3px ${cfg.bg}55`,
                      fontWeight: 600,
                    }}
                    onMouseEnter={e => {
                      (e.currentTarget as HTMLElement).style.boxShadow = `0 0 10px ${cfg.bg}bb, 0 0 20px ${cfg.bg}55`;
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLElement).style.boxShadow = `0 1px 3px ${cfg.bg}55`;
                    }}
                  >
                    {flag && <span style={{ fontSize: '10px' }}>{flag.trim()}</span>}
                    {cfg.label}
                  </span>

                  {/* Headline */}
                  <span
                    className="pp-headline-text"
                    style={{
                      padding: '0 14px 0 4px',
                      fontSize: '12.5px',
                      color: 'rgba(255,255,255,0.80)',
                      fontFamily: 'Hind, sans-serif',
                      fontWeight: 400,
                      letterSpacing: '0.01em',
                      transition: 'color 0.15s, text-shadow 0.15s',
                    }}
                  >
                    {item.headline}
                  </span>

                  <span style={{ color: 'rgba(255,255,255,0.15)', fontSize: '10px', marginRight: '6px' }}>·</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* ⚙ Filter toggle */}
        <button
          onClick={() => setShowFilters(v => !v)}
          style={{
            height: '100%', padding: '0 10px',
            backgroundColor: showFilters ? 'rgba(255,255,255,0.08)' : 'transparent',
            border: 'none', borderLeft: '1px solid rgba(255,255,255,0.06)',
            color: hiddenCount > 0 ? '#f59e0b' : 'rgba(255,255,255,0.3)',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px',
            flexShrink: 0, transition: 'background-color 0.15s',
          }}
          title="Filter news sources"
        >
          <Settings size={12} />
          {hiddenCount > 0 && <span style={{ fontSize: '9px', fontFamily: 'Hind, sans-serif', letterSpacing: '0.04em' }}>{hiddenCount}</span>}
        </button>
      </div>

      {/* ── Source filter panel ───────────────────────────────────────────── */}
      {showFilters && (
        <div style={{
          backgroundColor: '#070b15', borderTop: '1px solid rgba(255,255,255,0.06)',
          padding: '8px 12px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap',
        }}>
          <span style={{
            fontSize: '9px', color: 'rgba(255,255,255,0.3)', fontFamily: 'Hind, sans-serif',
            letterSpacing: '0.1em', textTransform: 'uppercase', marginRight: '4px', flexShrink: 0,
          }}>
            Sources
          </span>
          {allSources.map(source => {
            const cfg = getSourceColor(source);
            const isHidden = !!hiddenSources[source];
            return (
              <button
                key={source}
                onClick={() => toggleSource(source)}
                style={{
                  padding: '2px 9px', borderRadius: '3px',
                  border: `1px solid ${isHidden ? 'rgba(255,255,255,0.08)' : cfg.bg}`,
                  backgroundColor: isHidden ? 'transparent' : cfg.bg + '22',
                  color: isHidden ? 'rgba(255,255,255,0.25)' : cfg.bg,
                  fontSize: '9px', fontFamily: 'Hind, sans-serif',
                  letterSpacing: '0.06em', textTransform: 'uppercase',
                  cursor: 'pointer', transition: 'all 0.12s ease',
                  boxShadow: isHidden ? 'none' : `0 0 6px ${cfg.bg}44`,
                  fontWeight: 600,
                }}
              >
                {source}
              </button>
            );
          })}
          {hiddenCount > 0 && (
            <button
              onClick={() => { setHiddenSources({}); saveFilters({}); }}
              style={{
                marginLeft: '4px', padding: '2px 8px', borderRadius: '3px',
                border: '1px solid rgba(255,255,255,0.12)', backgroundColor: 'transparent',
                color: 'rgba(255,255,255,0.4)', fontSize: '9px', fontFamily: 'Hind, sans-serif',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px',
              }}
            >
              <X size={9} />
              Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
}
