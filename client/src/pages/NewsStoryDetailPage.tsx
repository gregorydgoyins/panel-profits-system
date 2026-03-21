import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, Link } from 'wouter';
import { ArrowLeft, ExternalLink, Radio, Newspaper, Mic, Terminal, FlaskConical, TrendingUp, Tag } from 'lucide-react';

import BroadcastSurface from './news/BroadcastSurface';
import NewsprintSurface from './news/NewsprintSurface';
import PodcastSurface from './news/PodcastSurface';
import WireSurface from './news/WireSurface';
import ResearchSurface from './news/ResearchSurface';
import MarketIntelSurface from './news/MarketIntelSurface';

// ── Source brand palette ──────────────────────────────────────────────────────
const SOURCE_MAP: Record<string, { bg: string; text: string; label: string }> = {
  'CBR':                      { bg: '#c1121f', text: '#fff', label: 'CBR' },
  'Bleeding Cool':            { bg: '#e85d04', text: '#fff', label: 'Bleeding Cool' },
  'The Beat':                 { bg: '#7b2d8b', text: '#fff', label: 'The Beat' },
  'AIPT Comics':              { bg: '#1b6b3a', text: '#fff', label: 'AIPT Comics' },
  'AIPT':                     { bg: '#1b6b3a', text: '#fff', label: 'AIPT' },
  'ICv2':                     { bg: '#1d3557', text: '#fff', label: 'ICv2' },
  'Newsarama':                { bg: '#c77d05', text: '#fff', label: 'Newsarama' },
  'CGC':                      { bg: '#2176ae', text: '#fff', label: 'CGC' },
  'Heritage':                 { bg: '#264653', text: '#fff', label: 'Heritage' },
  'Multiversity Comics':      { bg: '#0077b6', text: '#fff', label: 'Multiversity Comics' },
  'Major Spoilers':           { bg: '#c9184a', text: '#fff', label: 'Major Spoilers' },
  'Broken Frontier':          { bg: '#9d0208', text: '#fff', label: 'Broken Frontier' },
  'ANN':                      { bg: '#d00060', text: '#fff', label: 'Anime News Network' },
  'Anime News Network':       { bg: '#d00060', text: '#fff', label: 'Anime News Network' },
  'ComicBook.com':            { bg: '#1565c0', text: '#fff', label: 'ComicBook.com' },
  'Comic Book Herald':        { bg: '#6a0dad', text: '#fff', label: 'Comic Book Herald' },
  'GoCollect':                { bg: '#00796b', text: '#fff', label: 'GoCollect' },
  '13th Dimension':           { bg: '#6d4c41', text: '#fff', label: '13th Dimension' },
  'NerdSync':                 { bg: '#e53935', text: '#fff', label: 'NerdSync' },
  'Weird Science DC':         { bg: '#283593', text: '#fff', label: 'Weird Science DC' },
  'ScreenRant':               { bg: '#880e4f', text: '#fff', label: 'ScreenRant' },
  'DC Comics News':           { bg: '#1565c0', text: '#fff', label: 'DC Comics News' },
  'Comics Beat':              { bg: '#0a3d62', text: '#fff', label: 'Comics Beat' },
  'Nerdist':                  { bg: '#4527a0', text: '#fff', label: 'Nerdist' },
  'Den of Geek':              { bg: '#006d77', text: '#fff', label: 'Den of Geek' },
  'The Mary Sue':             { bg: '#b5179e', text: '#fff', label: 'The Mary Sue' },
  'Looper':                   { bg: '#c62828', text: '#fff', label: 'Looper' },
  'Inverse':                  { bg: '#1b1b2f', text: '#c9a227', label: 'Inverse' },
  'Popverse':                 { bg: '#ff6b6b', text: '#fff', label: 'Popverse' },
  'Gizmodo':                  { bg: '#00b894', text: '#fff', label: 'Gizmodo' },
  'WhatCulture Comics':       { bg: '#2d3436', text: '#74b9ff', label: 'WhatCulture' },
  'Comichron':                { bg: '#2c3e50', text: '#f39c12', label: 'Comichron' },
  'Book Riot Comics':         { bg: '#6c5ce7', text: '#fff', label: 'Book Riot' },
  'Big Comic Page':           { bg: '#c0392b', text: '#fff', label: 'Big Comic Page' },
  'Down the Tubes':           { bg: '#16a085', text: '#fff', label: 'Down the Tubes' },
  'Dark Horse Blog':          { bg: '#1a1a1a', text: '#ffd700', label: 'Dark Horse' },
  'Women Write About Comics': { bg: '#8e44ad', text: '#fff', label: 'WWAC' },
  'Mindless Ones':            { bg: '#2c3e50', text: '#e74c3c', label: 'Mindless Ones' },
  'Deadline':                 { bg: '#212121', text: '#ffd700', label: 'Deadline' },
  'Variety':                  { bg: '#222',    text: '#e8c028', label: 'Variety' },
  'Hollywood Reporter':       { bg: '#b71c1c', text: '#fff',    label: 'THR' },
};

const PALETTE = ['#1565c0','#6a0dad','#00796b','#c77d05','#7b2d8b','#1b6b3a','#9d0208','#e85d04','#2176ae','#c9184a'];
function getSourceCfg(source: string) {
  if (SOURCE_MAP[source]) return SOURCE_MAP[source];
  let hash = 0;
  for (let i = 0; i < source.length; i++) hash = (hash * 31 + source.charCodeAt(i)) & 0xffffffff;
  return { bg: PALETTE[Math.abs(hash) % PALETTE.length], text: '#fff', label: source };
}

// ── Anchor display data (mirrors backend ANCHOR_ROSTER) ───────────────────────
const ANCHOR_COLORS: Record<string, string> = {
  alex: '#ef4444', jordan: '#f59e0b', sam: '#8b5cf6',
  casey: '#22c55e', drew: '#60a5fa',
};
const ANCHOR_INFO: Record<string, { name: string; title: string; specialty: string }> = {
  alex:   { name: 'Alex Morgan',  title: 'Lead Anchor',           specialty: 'Breaking news & confirmed stories' },
  jordan: { name: 'Jordan Blake', title: 'Market Desk',           specialty: 'Market moves, prices & sales data' },
  sam:    { name: 'Sam Rivera',   title: 'Culture Correspondent', specialty: 'Entertainment, releases & creator news' },
  casey:  { name: 'Casey Chen',   title: 'International Desk',    specialty: 'Foreign markets, global & manga news' },
  drew:   { name: 'Drew Hartley', title: 'Vintage Desk',          specialty: 'Grading, census & collectibles' },
};

// ── Surface definitions ───────────────────────────────────────────────────────
type SurfaceKey = 'broadcast' | 'newsprint' | 'podcast' | 'wire' | 'research' | 'market';

const SURFACES: Array<{ key: SurfaceKey; label: string; Icon: React.FC<any>; accentColor: string }> = [
  { key: 'broadcast', label: 'BROADCAST',    Icon: Radio,        accentColor: '#ef4444' },
  { key: 'newsprint', label: 'NEWSPRINT',    Icon: Newspaper,    accentColor: '#94a3b8' },
  { key: 'podcast',   label: 'PODCAST',      Icon: Mic,          accentColor: '#8b5cf6' },
  { key: 'wire',      label: 'WIRE',         Icon: Terminal,     accentColor: '#f59e0b' },
  { key: 'research',  label: 'RESEARCH',     Icon: FlaskConical, accentColor: '#60a5fa' },
  { key: 'market',    label: 'MARKET INTEL', Icon: TrendingUp,   accentColor: '#22c55e' },
];

// ── Injected CSS ──────────────────────────────────────────────────────────────
const STYLE_ID = 'pp-news-detail-v2';
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    @keyframes pp-badge-pulse { 0%,100%{opacity:1} 50%{opacity:0.72} }
    @keyframes pp-surface-in  { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
    .pp-surface-content { animation: pp-surface-in 0.22s ease forwards; }
    .pp-surf-card       { transition: background-color 0.1s; cursor: pointer; }
    .pp-surf-card:hover { background-color: rgba(255,255,255,0.035) !important; }
    .pp-news-panel      { background: #060a12; border: 1px solid rgba(255,255,255,0.07); }
  `;
  document.head.appendChild(s);
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface NewsItem {
  id: string; headline: string; url: string; published_at: string;
  source: string; description: string | null; image_url: string | null;
  keywords: string[]; story_type: string | null; signal_class: string | null;
  anchor_brief: string | null; anchor_video_url: string | null;
  anchor_video_status: string | null; anchor_video_anchor: string | null;
  anchor_video_provider: string | null; assigned_anchor_id: string | null;
}
interface IssueToWatch {
  id: string; series_name: string; issue_number: string; year: number | null;
  asset_class: string | null; cover_image_url: string | null;
  fmv_cents: number | null; grade: string | null;
}

function relativeTime(d: string) {
  const ms = Date.now() - new Date(d).getTime();
  const h = Math.floor(ms / 3600000);
  if (h < 1) return 'Just now';
  if (h < 24) return `${h}h ago`;
  if (h < 48) return 'Yesterday';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ── News Panel wrapper (same aesthetic as equity detail Panel) ─────────────────
function NewsPanel({ icon, label, meta, accent, children }: {
  icon: React.ReactNode; label: string; meta?: string; accent: string; children: React.ReactNode;
}) {
  return (
    <div className="pp-news-panel">
      <div style={{
        display: 'flex', alignItems: 'center', gap: '7px', height: '30px',
        padding: '0 10px', backgroundColor: `${accent}08`, borderBottom: `1px solid ${accent}12`,
      }}>
        <span style={{ color: accent, opacity: 0.85, display: 'flex', alignItems: 'center', flexShrink: 0 }}>{icon}</span>
        <span style={{ fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.18em', textTransform: 'uppercase', color: accent, flex: 1 }}>
          {label}
        </span>
        {meta && (
          <span style={{ fontSize: '8px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.25)', letterSpacing: '0.06em' }}>
            {meta}
          </span>
        )}
      </div>
      <div style={{ padding: '10px' }}>{children}</div>
    </div>
  );
}

// ── Asset class badge ─────────────────────────────────────────────────────────
const AC_COLORS: Record<string, string> = { SOV: '#f59e0b', STD: '#38bdf8', OTC: '#fb923c', UNICORN_CALL: '#f472b6' };
function AssetClassBadge({ cls }: { cls: string | null }) {
  if (!cls) return null;
  const c = AC_COLORS[cls] || '#94a3b8';
  return (
    <span style={{
      fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.1em',
      color: c, border: `1px solid ${c}44`, padding: '1px 5px',
    }}>{cls}</span>
  );
}

// ── Surface Selector — equity card style ──────────────────────────────────────
function SurfaceSelector({ active, onSelect }: { active: SurfaceKey; onSelect: (k: SurfaceKey) => void }) {
  return (
    <div style={{
      display: 'flex', gap: '2px', padding: '6px 16px 0',
      background: '#060a12', borderBottom: '1px solid rgba(255,255,255,0.06)',
      overflowX: 'auto', scrollbarWidth: 'none',
    }}>
      {SURFACES.map(surf => {
        const isActive = surf.key === active;
        const Ic = surf.Icon;
        return (
          <button
            key={surf.key}
            className="pp-surf-card"
            onClick={() => onSelect(surf.key)}
            style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: '5px', padding: '9px 18px 7px', border: 'none', flexShrink: 0,
              minWidth: '95px', outline: 'none',
              background: isActive ? `${surf.accentColor}12` : 'transparent',
              borderTop: `2px solid ${isActive ? surf.accentColor : 'rgba(255,255,255,0.07)'}`,
              boxShadow: isActive ? `0 0 12px ${surf.accentColor}1a` : 'none',
            }}
          >
            <Ic style={{ width: '13px', height: '13px', color: isActive ? surf.accentColor : 'rgba(255,255,255,0.28)' }} />
            <span style={{
              fontSize: '7px', fontFamily: 'monospace', letterSpacing: '0.16em',
              color: isActive ? surf.accentColor : 'rgba(255,255,255,0.28)',
              whiteSpace: 'nowrap',
            }}>{surf.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ── Sidebar ───────────────────────────────────────────────────────────────────
function StorySidebar({ story, issuesToWatch, accent }: { story: NewsItem; issuesToWatch: IssueToWatch[]; accent: string }) {
  const fmtUSD = (c: number) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const assignedId = story.assigned_anchor_id || 'alex';
  const anchorColor = ANCHOR_COLORS[assignedId] || accent;
  const anchorInfo = ANCHOR_INFO[assignedId];
  const initials = anchorInfo ? anchorInfo.name.split(' ').map(n => n[0]).join('') : 'PP';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>

      {/* Story metadata */}
      <NewsPanel icon={<Tag style={{ width: '11px', height: '11px' }} />} label="Story Metadata" accent={accent}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: '8px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em' }}>PUBLISHED</span>
            <span style={{ fontSize: '11px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.7)' }}>{relativeTime(story.published_at)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: '8px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em' }}>SOURCE</span>
            <span style={{ fontSize: '11px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.65)' }}>{story.source}</span>
          </div>
          {story.story_type && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: '8px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em' }}>TYPE</span>
              <span style={{ fontSize: '10px', fontFamily: 'monospace', color: accent, letterSpacing: '0.1em' }}>{story.story_type.toUpperCase()}</span>
            </div>
          )}
          {story.signal_class && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: '8px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em' }}>SIGNAL</span>
              <span style={{ fontSize: '10px', fontFamily: 'monospace', color: '#f59e0b', letterSpacing: '0.1em' }}>{story.signal_class}</span>
            </div>
          )}
          {story.keywords.length > 0 && (
            <div style={{ paddingTop: '7px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ fontSize: '8px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.25)', letterSpacing: '0.1em', marginBottom: '5px' }}>KEYWORDS</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px' }}>
                {story.keywords.slice(0, 8).map(k => (
                  <span key={k} style={{
                    fontSize: '8px', fontFamily: 'monospace', padding: '2px 5px',
                    border: '1px solid rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.4)',
                    letterSpacing: '0.04em',
                  }}>{k}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </NewsPanel>

      {/* Assigned anchor */}
      <NewsPanel icon={<Radio style={{ width: '11px', height: '11px' }} />} label="Assigned Anchor" accent={anchorColor}>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
          <div style={{
            width: '38px', height: '38px', borderRadius: '50%', flexShrink: 0,
            background: `${anchorColor}28`, border: `1px solid ${anchorColor}50`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '12px', fontFamily: 'monospace', color: anchorColor,
          }}>{initials}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '13px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.85)', marginBottom: '2px' }}>
              {anchorInfo?.name}
            </div>
            <div style={{ fontSize: '8px', fontFamily: 'monospace', color: anchorColor, letterSpacing: '0.12em', marginBottom: '5px' }}>
              {anchorInfo?.title?.toUpperCase()}
            </div>
            <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.38)', lineHeight: 1.45 }}>
              {anchorInfo?.specialty}
            </div>
          </div>
        </div>
      </NewsPanel>

      {/* Issues to watch */}
      {issuesToWatch.length > 0 && (
        <NewsPanel icon={<TrendingUp style={{ width: '11px', height: '11px' }} />} label="Issues to Watch" meta={`${issuesToWatch.length} linked`} accent={accent}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            {issuesToWatch.map(issue => (
              <Link key={issue.id} href={`/asset/equity/${issue.id}`}>
                <div style={{
                  padding: '7px 8px', border: '1px solid rgba(255,255,255,0.06)',
                  cursor: 'pointer', transition: 'background 0.1s',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'rgba(255,255,255,0.03)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'; }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '11px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.75)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {issue.series_name} <span style={{ color: accent }}>#{issue.issue_number}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '5px', alignItems: 'center', marginTop: '2px' }}>
                      {issue.year && <span style={{ fontSize: '8px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.28)' }}>{issue.year}</span>}
                      <AssetClassBadge cls={issue.asset_class} />
                    </div>
                  </div>
                  {issue.fmv_cents && (
                    <div style={{ fontSize: '12px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.68)', flexShrink: 0 }}>
                      {fmtUSD(issue.fmv_cents)}
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </NewsPanel>
      )}

      {/* Read at source */}
      <a href={story.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
          padding: '9px', border: `1px solid ${accent}28`, cursor: 'pointer',
          fontSize: '9px', fontFamily: 'monospace', letterSpacing: '0.14em',
          color: 'rgba(255,255,255,0.38)', transition: 'all 0.12s',
        }}
          onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.borderColor = `${accent}55`; el.style.color = 'rgba(255,255,255,0.65)'; }}
          onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.borderColor = `${accent}28`; el.style.color = 'rgba(255,255,255,0.38)'; }}
        >
          READ AT SOURCE <ExternalLink style={{ width: '10px', height: '10px' }} />
        </div>
      </a>
    </div>
  );
}

// ── Top bar ───────────────────────────────────────────────────────────────────
function TopBar({ story, sourceCfg, accent }: { story: NewsItem; sourceCfg: ReturnType<typeof getSourceCfg>; accent: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '12px',
      padding: '7px 16px', borderBottom: '1px solid rgba(255,255,255,0.05)',
      background: '#060a12',
    }}>
      <Link href="/news">
        <button style={{
          display: 'flex', alignItems: 'center', gap: '5px', background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.4)',
          padding: '4px 10px', cursor: 'pointer', fontSize: '9px', fontFamily: 'monospace',
          letterSpacing: '0.1em', outline: 'none',
        }}>
          <ArrowLeft style={{ width: '10px', height: '10px' }} /> COMIC NEWS
        </button>
      </Link>

      <span style={{
        display: 'inline-block', padding: '3px 8px',
        backgroundColor: sourceCfg.bg, color: sourceCfg.text,
        fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.1em',
        animation: 'pp-badge-pulse 3s ease-in-out infinite', flexShrink: 0,
      }}>{sourceCfg.label.toUpperCase()}</span>

      <span style={{
        fontSize: '12px', color: 'rgba(255,255,255,0.62)', flex: 1,
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
      }}>{story.headline}</span>

      <span style={{ fontSize: '9px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.28)', flexShrink: 0 }}>
        {relativeTime(story.published_at)}
      </span>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function NewsStoryDetailPage() {
  const { id } = useParams<{ id: string }>();

  const [surface, setSurface] = useState<SurfaceKey>(() => {
    try { return (localStorage.getItem('pp-news-surface') as SurfaceKey) || 'broadcast'; } catch { return 'broadcast'; }
  });

  const handleSurfaceSelect = (k: SurfaceKey) => {
    setSurface(k);
    try { localStorage.setItem('pp-news-surface', k); } catch {}
  };

  const { data, isLoading, error } = useQuery<{
    story: NewsItem;
    entities: { characters: string[]; creators: string[] };
    relatedStories: NewsItem[];
    issuesToWatch: IssueToWatch[];
  }>({
    queryKey: ['news-story', id],
    queryFn: async () => {
      const r = await fetch(`/api/news/${encodeURIComponent(id!)}`);
      if (!r.ok) throw new Error('Story not found');
      return r.json();
    },
    enabled: !!id,
    staleTime: 300000,
    retry: 1,
  });

  const { data: fullText } = useQuery<{ paragraphs: string[] }>({
    queryKey: ['news-fulltext', id],
    queryFn: async () => {
      const r = await fetch(`/api/news/${encodeURIComponent(id!)}/fulltext`);
      if (!r.ok) throw new Error('fulltext unavailable');
      return r.json();
    },
    enabled: !!id,
    staleTime: 600000,
    retry: 0,
  });

  const { data: anchorData } = useQuery<{ brief: string; generatedAt: string | null; cached: boolean; assignedAnchorId: string }>({
    queryKey: ['anchor-brief', id],
    queryFn: async () => {
      const r = await fetch(`/api/news/${encodeURIComponent(id!)}/anchor-brief`);
      if (!r.ok) throw new Error('unavailable');
      return r.json();
    },
    enabled: !!id,
    staleTime: 3600000,
    retry: 0,
  });

  if (isLoading) {
    return (
      <div style={{ background: '#060a12', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontFamily: 'monospace', fontSize: '10px', color: 'rgba(255,255,255,0.28)', letterSpacing: '0.22em' }}>LOADING STORY…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div style={{ background: '#060a12', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontFamily: 'monospace', fontSize: '10px', color: '#ef4444', letterSpacing: '0.1em' }}>STORY NOT FOUND</span>
      </div>
    );
  }

  const { story, entities, relatedStories, issuesToWatch } = data;
  const sourceCfg = getSourceCfg(story.source);
  const accent = sourceCfg.bg;
  const surfDef = SURFACES.find(s => s.key === surface)!;

  return (
    <div style={{ backgroundColor: '#060a12', minHeight: '100vh', color: '#e2e8f0' }}>
      <TopBar story={story} sourceCfg={sourceCfg} accent={accent} />
      <SurfaceSelector active={surface} onSelect={handleSurfaceSelect} />

      <div style={{
        maxWidth: '1560px', margin: '0 auto', padding: '10px 16px 40px',
        display: 'grid', gridTemplateColumns: '1fr 310px', gap: '10px', alignItems: 'start',
      }}>
        {/* Main surface content */}
        <div key={surface} className="pp-surface-content">
          {surface === 'broadcast' && (
            <BroadcastSurface
              story={story} entities={entities} issuesToWatch={issuesToWatch}
              relatedStories={relatedStories} accent={surfDef.accentColor}
              sourceCfg={sourceCfg} anchorBrief={anchorData?.brief || story.anchor_brief || null}
              onSwitchSurface={handleSurfaceSelect}
            />
          )}
          {surface === 'newsprint' && (
            <NewsprintSurface story={story} entities={entities} issuesToWatch={issuesToWatch}
              fullText={fullText || null} accent={accent} sourceCfg={sourceCfg} />
          )}
          {surface === 'podcast' && (
            <PodcastSurface story={story} entities={entities} issuesToWatch={issuesToWatch}
              fullText={fullText || null} accent={accent} sourceCfg={sourceCfg} />
          )}
          {surface === 'wire' && (
            <WireSurface story={story} entities={entities} issuesToWatch={issuesToWatch}
              anchorBrief={anchorData?.brief || null} sourceCfg={sourceCfg} />
          )}
          {surface === 'research' && (
            <ResearchSurface story={story} entities={entities} issuesToWatch={issuesToWatch}
              relatedStories={relatedStories} accent={surfDef.accentColor} sourceCfg={sourceCfg} />
          )}
          {surface === 'market' && (
            <MarketIntelSurface story={story} entities={entities} issuesToWatch={issuesToWatch}
              relatedStories={relatedStories} accent={surfDef.accentColor} sourceCfg={sourceCfg} />
          )}
        </div>

        {/* Sidebar — always visible, source brand accent */}
        <StorySidebar story={story} issuesToWatch={issuesToWatch} accent={accent} />
      </div>
    </div>
  );
}
