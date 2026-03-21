import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { TrendingUp, ExternalLink } from 'lucide-react';
import CreatorClipsPanel from './CreatorClipsPanel';

interface MarketIntelProps {
  story: any;
  entities: { characters: string[]; creators: string[] };
  issuesToWatch: any[];
  relatedStories: any[];
  accent: string;
  sourceCfg: { bg: string; text: string; label: string };
}

const MI_STYLE_ID = 'pp-mi-style';
if (typeof document !== 'undefined' && !document.getElementById(MI_STYLE_ID)) {
  const s = document.createElement('style');
  s.id = MI_STYLE_ID;
  s.textContent = `
    @keyframes mi-in { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
    .mi-in { animation: mi-in 0.35s ease forwards; }
    .mi-card:hover { border-color: rgba(255,255,255,0.18) !important; }
  `;
  document.head.appendChild(s);
}

const SIGNAL_MAP: Record<string, { label: string; color: string; desc: string }> = {
  CONFIRMED: { label: 'CONFIRMED', color: '#22c55e', desc: 'Verified market signal — high confidence' },
  ANNOUNCED: { label: 'ANNOUNCED', color: '#38bdf8', desc: 'Official announcement — price-sensitive' },
  RUMORED: { label: 'RUMORED', color: '#fb923c', desc: 'Unconfirmed — discount appropriately' },
  DENIED: { label: 'DENIED', color: '#ef4444', desc: 'Denied by official source' },
  SPECULATIVE: { label: 'SPECULATIVE', color: '#a78bfa', desc: 'Analyst speculation — monitor closely' },
  RESOLVED: { label: 'RESOLVED', color: '#64748b', desc: 'Event has concluded' },
};

const AC_COLOR: Record<string, { fg: string; bg: string }> = {
  SOV: { fg: '#f59e0b', bg: 'rgba(245,158,11,0.10)' },
  STD: { fg: '#38bdf8', bg: 'rgba(56,189,248,0.08)' },
  OTC: { fg: '#fb923c', bg: 'rgba(251,146,60,0.08)' },
};

function IssueCard({ issue }: { issue: any }) {
  const ac = AC_COLOR[issue.asset_class || ''] || { fg: '#64748b', bg: 'transparent' };
  const fmtUSD = (c: number) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (
    <Link href={`/asset/equity/${issue.id}`}>
      <div className="mi-card" style={{
        border: '1px solid rgba(255,255,255,0.07)',
        backgroundColor: 'rgba(255,255,255,0.018)',
        borderRadius: '2px', overflow: 'hidden', cursor: 'pointer',
        transition: 'border-color 0.12s',
      }}>
        <div style={{ display: 'flex', gap: '0' }}>
          {issue.cover_image_url
            ? <img src={issue.cover_image_url} alt="" style={{ width: '60px', height: '84px', objectFit: 'cover', flexShrink: 0 }} onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            : <div style={{ width: '60px', height: '84px', backgroundColor: 'rgba(255,255,255,0.03)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', color: 'rgba(255,255,255,0.08)' }}>📚</div>
          }
          <div style={{ padding: '10px 12px', flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.75)', fontFamily: 'Hind, sans-serif', marginBottom: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {issue.series_name}
            </div>
            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.35)', fontFamily: 'Hind, sans-serif', marginBottom: '6px' }}>
              #{issue.issue_number}{issue.year ? ` · ${issue.year}` : ''}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              {issue.fmv_cents
                ? <span style={{ fontSize: '13px', color: '#e2e8f0', fontFamily: 'Hind, sans-serif' }}>{fmtUSD(issue.fmv_cents)}</span>
                : <span />
              }
              {issue.asset_class && (
                <span style={{
                  fontSize: '8px', color: ac.fg, backgroundColor: ac.bg,
                  fontFamily: 'monospace', letterSpacing: '0.06em',
                  padding: '2px 6px', border: `1px solid ${ac.fg}44`,
                }}>{issue.asset_class}</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

function MarketHypothesis({ storyId, headline, summary, signalClass }: { storyId: string; headline: string; summary: string | null; signalClass: string | null }) {
  const { data, isLoading } = useQuery<{ brief: string }>({
    queryKey: ['market-hypothesis', storyId],
    queryFn: async () => {
      const r = await fetch(`/api/news/${encodeURIComponent(storyId)}/anchor-brief`);
      if (!r.ok) throw new Error('unavailable');
      return r.json();
    },
    staleTime: 3600000, retry: 0,
  });

  return (
    <div style={{
      border: '1px solid rgba(245,158,11,0.25)', borderLeft: '3px solid #f59e0b',
      backgroundColor: 'rgba(245,158,11,0.04)', padding: '16px 18px', borderRadius: '2px',
    }}>
      <div style={{ fontSize: '8px', color: '#f59e0b', fontFamily: 'monospace', letterSpacing: '0.2em', marginBottom: '10px' }}>
        AI MARKET ANALYSIS · {signalClass || 'ANNOUNCED'}
      </div>
      {isLoading ? (
        <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }}>
          {[0,1,2].map(i => (
            <div key={i} style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: '#f59e0b', opacity: 0.6, animation: `mi-in 0.6s ease-in-out ${i*0.2}s infinite alternate` }} />
          ))}
          <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.3)', fontFamily: 'Hind, sans-serif', marginLeft: '6px' }}>Analyzing market implications…</span>
        </div>
      ) : data?.brief ? (
        <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.75)', fontFamily: 'Hind, sans-serif', lineHeight: '1.6', margin: 0 }}>
          {data.brief}
        </p>
      ) : (
        <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.35)', fontFamily: 'Hind, sans-serif', margin: 0, fontStyle: 'italic' }}>
          {summary || headline}
        </p>
      )}
    </div>
  );
}

export default function MarketIntelSurface({ story, entities, issuesToWatch, relatedStories, accent, sourceCfg }: MarketIntelProps) {
  const signal = SIGNAL_MAP[story.signal_class || 'ANNOUNCED'] || SIGNAL_MAP.ANNOUNCED;
  const keywords: string[] = story.keywords || [];

  return (
    <div style={{ backgroundColor: '#070b13', color: '#e2e8f0', padding: '0' }}>
      {/* Signal header */}
      <div style={{
        padding: '16px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)',
        display: 'flex', alignItems: 'center', gap: '16px',
        background: `linear-gradient(90deg, ${signal.color}0d 0%, transparent 80%)`,
      }}>
        <div style={{
          backgroundColor: signal.color, color: signal.color === '#22c55e' || signal.color === '#38bdf8' ? '#080c14' : '#fff',
          fontSize: '9px', fontFamily: 'monospace', letterSpacing: '0.18em',
          padding: '4px 10px',
        }}>{signal.label}</div>
        <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.45)', fontFamily: 'Hind, sans-serif' }}>{signal.desc}</div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace' }}>
          <TrendingUp style={{ width: '12px', height: '12px' }} />
          MARKET INTEL
        </div>
      </div>

      <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Market hypothesis */}
        <section>
          <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', letterSpacing: '0.2em', marginBottom: '12px' }}>IMPACT ANALYSIS</div>
          <MarketHypothesis storyId={story.id} headline={story.headline} summary={story.description} signalClass={story.signal_class} />
        </section>

        {/* Issues to Watch */}
        {issuesToWatch.length > 0 && (
          <section>
            <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', letterSpacing: '0.2em', marginBottom: '12px' }}>INSTRUMENTS TO WATCH</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '10px' }}>
              {issuesToWatch.map((issue, i) => (
                <div key={issue.id} className="mi-in" style={{ animationDelay: `${i * 0.07}s` }}>
                  <IssueCard issue={issue} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Video Intelligence — Key Collector Comics */}
        <CreatorClipsPanel
          surface="market"
          storyKeywords={[...(story.keywords || []), story.story_type, story.signal_class].filter(Boolean) as string[]}
          storyCharacters={[]}
          accent={signal.color}
        />

        {/* Keywords as market tags */}
        {keywords.length > 0 && (
          <section>
            <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', letterSpacing: '0.2em', marginBottom: '12px' }}>MARKET TAGS</div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {keywords.map(kw => (
                <Link key={kw} href={`/news?tag=${encodeURIComponent(kw)}`}>
                  <span style={{
                    display: 'inline-block', padding: '4px 10px',
                    border: `1px solid ${accent}44`, borderRadius: '2px',
                    fontSize: '11px', color: accent, fontFamily: 'Hind, sans-serif',
                    cursor: 'pointer', transition: 'background-color 0.12s',
                    backgroundColor: `${accent}0a`,
                  }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.backgroundColor = `${accent}18`; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.backgroundColor = `${accent}0a`; }}
                  >
                    {kw}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Related signals */}
        {relatedStories.length > 0 && (
          <section>
            <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', letterSpacing: '0.2em', marginBottom: '12px', paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              RELATED SIGNALS
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {relatedStories.map((s: any, i) => (
                <Link key={s.id} href={`/news/${encodeURIComponent(s.id)}`}>
                  <div className="mi-in" style={{
                    display: 'flex', alignItems: 'center', gap: '12px',
                    padding: '10px 14px', border: '1px solid rgba(255,255,255,0.06)',
                    cursor: 'pointer', transition: 'background-color 0.12s',
                    animationDelay: `${i * 0.05}s`,
                  }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'rgba(255,255,255,0.03)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'; }}
                  >
                    <div style={{ flexShrink: 0, width: '8px', height: '8px', borderRadius: '50%', backgroundColor: `${sourceCfg.bg}99` }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.75)', fontFamily: 'Hind, sans-serif', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.headline}
                      </div>
                      <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', marginTop: '2px' }}>
                        {s.source} · {new Date(s.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                    <ExternalLink style={{ width: '10px', height: '10px', color: 'rgba(255,255,255,0.15)', flexShrink: 0 }} />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
