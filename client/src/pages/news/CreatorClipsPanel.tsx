import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Play, ExternalLink } from 'lucide-react';

interface Clip {
  id: string;
  channel: string;
  title: string;
  series?: string | null;
  part?: string | null;
  dur?: string | null;
  tags: string[];
  score: number;
}

interface Props {
  storyKeywords: string[];
  surface: 'market' | 'research';
  accent: string;
  storyCharacters?: string[];
}

const CHANNEL_META: Record<string, { color: string; url: string; short: string }> = {
  'Key Collector Comics': { color: '#f59e0b', url: 'https://www.youtube.com/@KeyCollectorComics',  short: 'KEY COLLECTOR' },
  'NerdSync':             { color: '#38bdf8', url: 'https://www.youtube.com/@NerdSync',            short: 'NERDSYNC'     },
  'ComicBookGirl19':      { color: '#a78bfa', url: 'https://www.youtube.com/@ComicBookGirl19',     short: 'CBG19'        },
};

function channelMeta(name: string) {
  return CHANNEL_META[name] || { color: 'rgba(255,255,255,0.4)', url: '#', short: name.toUpperCase().slice(0, 12) };
}

const STYLE_ID = 'pp-creator-clips';
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    @keyframes cc-in { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:none} }
    .cc-card { animation: cc-in 0.28s ease forwards; cursor: pointer; transition: border-color 0.12s, background-color 0.12s; }
    .cc-card:hover { border-color: rgba(255,255,255,0.2) !important; background-color: rgba(255,255,255,0.035) !important; }
    .cc-play-btn { transition: opacity 0.1s, transform 0.1s; }
    .cc-card:hover .cc-play-btn { opacity: 1 !important; transform: scale(1.1); }
  `;
  document.head.appendChild(s);
}

function ClipEmbed({ clip, accent, onClose }: { clip: Clip; accent: string; onClose: () => void }) {
  const meta = channelMeta(clip.channel);
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.88)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px' }}
      onClick={onClose}>
      <div style={{ width: '860px', maxWidth: '96vw', background: '#060a12', border: `1px solid ${accent}33` }}
        onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', borderBottom: `1px solid ${accent}18` }}>
          {clip.series && <span style={{ fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.14em', color: accent, border: `1px solid ${accent}44`, padding: '2px 7px' }}>{clip.series}{clip.part ? ` · ${clip.part}` : ''}</span>}
          <span style={{ fontSize: '11px', fontFamily: 'Hind, sans-serif', color: 'rgba(255,255,255,0.8)', flex: 1 }}>{clip.title}</span>
          {clip.dur && <span style={{ fontSize: '10px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.4)' }}>{clip.dur}</span>}
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: '0 2px' }}>×</button>
        </div>
        <div style={{ position: 'relative', paddingBottom: '56.25%' }}>
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${clip.id}?autoplay=1&rel=0&modestbranding=1`}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
            title={clip.title}
          />
        </div>
        <div style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <a href={meta.url} target="_blank" rel="noopener noreferrer"
            style={{ fontSize: '9px', fontFamily: 'monospace', color: meta.color, letterSpacing: '0.12em', textDecoration: 'none', border: `1px solid ${meta.color}44`, padding: '2px 8px' }}>
            {meta.short}
          </a>
          <a href={`https://www.youtube.com/watch?v=${clip.id}`} target="_blank" rel="noopener noreferrer"
            style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '9px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.35)', letterSpacing: '0.1em', textDecoration: 'none' }}>
            <ExternalLink style={{ width: '9px', height: '9px' }} /> OPEN ON YOUTUBE
          </a>
        </div>
      </div>
    </div>
  );
}

function ClipCard({ clip, accent, onPlay, idx }: { clip: Clip; accent: string; onPlay: () => void; idx: number }) {
  const thumb = `https://i.ytimg.com/vi/${clip.id}/mqdefault.jpg`;
  const meta  = channelMeta(clip.channel);
  return (
    <div className="cc-card" style={{ border: '1px solid rgba(255,255,255,0.07)', borderRadius: '2px', overflow: 'hidden', animationDelay: `${idx * 0.06}s` }} onClick={onPlay}>
      <div style={{ position: 'relative', aspectRatio: '16/9', background: '#000', overflow: 'hidden' }}>
        <img src={thumb} alt={clip.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: 0.85 }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, transparent 50%)' }} />
        <div className="cc-play-btn" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.7 }}>
          <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: `${accent}cc`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Play style={{ width: '14px', height: '14px', color: '#fff', marginLeft: '2px' }} />
          </div>
        </div>
        {/* Duration badge */}
        {clip.dur && (
          <div style={{ position: 'absolute', bottom: '6px', right: '6px', background: 'rgba(0,0,0,0.8)', padding: '2px 5px', fontSize: '10px', fontFamily: 'monospace', color: '#fff', letterSpacing: '0.04em' }}>{clip.dur}</div>
        )}
        {/* Channel badge — top left, colored per channel */}
        <div style={{ position: 'absolute', top: '6px', left: '6px', background: `${meta.color}dd`, padding: '2px 7px', fontSize: '8px', fontFamily: 'monospace', color: '#000', letterSpacing: '0.1em', fontWeight: 600 }}>
          {meta.short}
        </div>
      </div>
      <div style={{ padding: '8px 10px', background: 'rgba(255,255,255,0.018)' }}>
        {clip.series && (
          <div style={{ fontSize: '7px', fontFamily: 'monospace', letterSpacing: '0.1em', color: accent, marginBottom: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {clip.series}{clip.part ? ` · ${clip.part}` : ''}
          </div>
        )}
        <div style={{ fontSize: '11px', fontFamily: 'Hind, sans-serif', color: 'rgba(255,255,255,0.82)', lineHeight: 1.35, marginBottom: '5px', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
          {clip.title}
        </div>
        <div style={{ fontSize: '9px', fontFamily: 'monospace', color: meta.color, letterSpacing: '0.08em', opacity: 0.85 }}>{clip.channel}</div>
      </div>
    </div>
  );
}

export default function CreatorClipsPanel({ storyKeywords, surface, accent, storyCharacters = [] }: Props) {
  const [playing, setPlaying] = useState<Clip | null>(null);
  const [expanded, setExpanded] = useState(false);

  const allKeywords = [...storyKeywords, ...storyCharacters].join(',');

  const { data: clips = [], isLoading } = useQuery<Clip[]>({
    queryKey: ['creator-clips', surface, allKeywords],
    queryFn: async () => {
      const r = await fetch(`/api/news/creator-clips?surface=${surface}&keywords=${encodeURIComponent(allKeywords)}`);
      if (!r.ok) throw new Error('unavailable');
      return r.json();
    },
    staleTime: 3600000, retry: 0,
  });

  const sectionLabel = surface === 'market' ? 'VIDEO INTELLIGENCE' : 'CREATOR ANALYSIS';

  const displayClips = expanded ? clips : clips.slice(0, 4);

  if (isLoading) return null;
  if (clips.length === 0) return null;

  const channels = [...new Set(clips.map(c => c.channel))];

  return (
    <>
      {playing && <ClipEmbed clip={playing} accent={accent} onClose={() => setPlaying(null)} />}

      <section>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '9px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', letterSpacing: '0.2em', marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <span>{sectionLabel}</span>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
            {channels.map(ch => {
              const meta = channelMeta(ch);
              return (
                <a key={ch} href={meta.url} target="_blank" rel="noopener noreferrer"
                  style={{ color: meta.color, textDecoration: 'none', fontSize: '8px', letterSpacing: '0.12em', border: `1px solid ${meta.color}44`, padding: '2px 7px', fontFamily: 'monospace' }}>
                  {meta.short} <ExternalLink style={{ width: '7px', height: '7px', display: 'inline', verticalAlign: 'middle' }} />
                </a>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
          {displayClips.map((clip, i) => (
            <ClipCard key={clip.id} clip={clip} accent={accent} onPlay={() => setPlaying(clip)} idx={i} />
          ))}
        </div>

        {clips.length > 4 && (
          <button onClick={() => setExpanded(v => !v)} style={{ marginTop: '10px', background: 'none', border: `1px solid rgba(255,255,255,0.1)`, padding: '5px 14px', fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.14em', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', width: '100%', transition: 'border-color 0.1s, color 0.1s' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = `${accent}66`; (e.currentTarget as HTMLElement).style.color = accent; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,255,255,0.1)'; (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.4)'; }}>
            {expanded ? `SHOW LESS` : `+ ${clips.length - 4} MORE CLIPS`}
          </button>
        )}
      </section>
    </>
  );
}
