import { useState, useEffect } from 'react';
import { Link } from 'wouter';
import { ExternalLink } from 'lucide-react';
import CreatorClipsPanel from './CreatorClipsPanel';

interface ResearchProps {
  story: any;
  entities: { characters: string[]; creators: string[] };
  issuesToWatch: any[];
  relatedStories: any[];
  accent: string;
  sourceCfg: { bg: string; text: string; label: string };
}

const RES_STYLE_ID = 'pp-research-style';
if (typeof document !== 'undefined' && !document.getElementById(RES_STYLE_ID)) {
  const s = document.createElement('style');
  s.id = RES_STYLE_ID;
  s.textContent = `
    @keyframes res-in { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
    .res-card { animation: res-in 0.35s ease forwards; }
    .res-entity-card:hover { border-color: rgba(255,255,255,0.2) !important; }
  `;
  document.head.appendChild(s);
}

interface WikiData {
  title: string;
  extract: string;
  thumbnail?: { source: string };
  content_urls?: { desktop: { page: string } };
}

function EntityProfile({ name, type, accent }: { name: string; type: 'character' | 'creator'; accent: string }) {
  const [wiki, setWiki] = useState<WikiData | null>(null);
  const [loading, setLoading] = useState(true);
  const color = type === 'creator' ? '#fbbf24' : '#60a5fa';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const tryFetch = async (title: string) => {
        try {
          const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
          if (!r.ok) return null;
          const d = await r.json();
          return d.type === 'disambiguation' ? null : d;
        } catch { return null; }
      };
      let result = await tryFetch(name);
      if (!result) result = await tryFetch(`${name} (comics)`);
      if (!cancelled) { setWiki(result); setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [name, type]);

  const href = type === 'creator' ? `/creator/${encodeURIComponent(name)}` : `/search?q=${encodeURIComponent(name)}`;

  return (
    <div className="res-card res-entity-card" style={{
      border: `1px solid ${color}22`,
      borderLeft: `4px solid ${color}`,
      backgroundColor: 'rgba(255,255,255,0.018)',
      borderRadius: '2px', overflow: 'hidden',
    }}>
      {wiki?.thumbnail?.source && (
        <img src={wiki.thumbnail.source} alt={name}
          style={{ width: '100%', height: '120px', objectFit: 'cover', objectPosition: 'top' }}
          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
      )}
      {!wiki?.thumbnail?.source && !loading && (
        <div style={{
          height: '60px', backgroundColor: `${color}12`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '24px', color: `${color}44`,
        }}>
          {type === 'character' ? '🦸' : '✍️'}
        </div>
      )}
      <div style={{ padding: '14px 16px' }}>
        <div style={{ fontSize: '8px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', letterSpacing: '0.14em', marginBottom: '4px' }}>
          {type.toUpperCase()}
        </div>
        <Link href={href}>
          <div style={{ fontSize: '14px', color, fontFamily: 'Hind, sans-serif', fontStyle: 'italic', cursor: 'pointer', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            {wiki?.title ?? name}
            {wiki?.content_urls && (
              <a href={wiki.content_urls.desktop.page} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>
                <ExternalLink style={{ width: '10px', height: '10px', color: 'rgba(255,255,255,0.2)' }} />
              </a>
            )}
          </div>
        </Link>
        {loading && <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.2)', fontFamily: 'Hind, sans-serif' }}>Looking up…</div>}
        {wiki?.extract && (
          <p style={{
            fontSize: '11px', color: 'rgba(255,255,255,0.55)', fontFamily: 'Hind, sans-serif',
            lineHeight: '1.55', margin: 0,
          }}>{wiki.extract.slice(0, 280)}{wiki.extract.length > 280 ? '…' : ''}</p>
        )}
        {!wiki && !loading && (
          <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.25)', fontFamily: 'Hind, sans-serif', margin: 0 }}>
            No Wikipedia entry found.
          </p>
        )}
      </div>
    </div>
  );
}

export default function ResearchSurface({ story, entities, issuesToWatch, relatedStories, accent, sourceCfg }: ResearchProps) {
  const hasEntities = entities.characters.length > 0 || entities.creators.length > 0;
  const fmtUSD = (c: number) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const AC_COLOR: Record<string, string> = { SOV: '#f59e0b', STD: '#38bdf8', OTC: '#fb923c' };

  return (
    <div style={{ backgroundColor: '#080c14', color: '#e2e8f0', padding: '0' }}>
      {/* Research header */}
      <div style={{
        padding: '16px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)',
        display: 'flex', alignItems: 'center', gap: '12px',
        background: 'linear-gradient(90deg, rgba(10,15,28,0.8), transparent)',
      }}>
        <div style={{ fontSize: '9px', color: accent, fontFamily: 'monospace', letterSpacing: '0.2em', border: `1px solid ${accent}44`, padding: '3px 8px' }}>
          RESEARCH · DEEP DIVE
        </div>
        <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', fontFamily: 'Hind, sans-serif' }}>
          {story.headline.slice(0, 80)}{story.headline.length > 80 ? '…' : ''}
        </div>
      </div>

      <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '32px' }}>
        {/* Entity profiles */}
        {hasEntities && (
          <section>
            <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', letterSpacing: '0.2em', marginBottom: '16px', paddingBottom: '6px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              KEY SUBJECTS
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }}>
              {entities.characters.map(name => (
                <EntityProfile key={name} name={name} type="character" accent={accent} />
              ))}
              {entities.creators.map(name => (
                <EntityProfile key={name} name={name} type="creator" accent={accent} />
              ))}
            </div>
          </section>
        )}

        {/* Issues timeline */}
        {issuesToWatch.length > 0 && (
          <section>
            <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', letterSpacing: '0.2em', marginBottom: '16px', paddingBottom: '6px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              MARKET INSTRUMENTS — PUBLICATION TIMELINE
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {issuesToWatch
                .slice()
                .sort((a, b) => (a.year || 9999) - (b.year || 9999))
                .map((issue, i) => (
                  <Link key={issue.id} href={`/asset/equity/${issue.id}`}>
                    <div className="res-card" style={{
                      display: 'flex', alignItems: 'center', gap: '16px',
                      padding: '12px 16px', border: '1px solid rgba(255,255,255,0.06)',
                      cursor: 'pointer', animationDelay: `${i * 0.05}s`,
                      transition: 'background-color 0.12s',
                    }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'rgba(255,255,255,0.03)'; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'; }}
                    >
                      {issue.cover_image_url && (
                        <img src={issue.cover_image_url} alt="" style={{ width: '44px', height: '60px', objectFit: 'cover', borderRadius: '1px', flexShrink: 0 }}
                          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.85)', fontFamily: 'Hind, sans-serif', marginBottom: '2px' }}>
                          {issue.series_name} #{issue.issue_number}
                        </div>
                        {issue.year && <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.35)', fontFamily: 'Hind, sans-serif' }}>Published {issue.year}</div>}
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        {issue.fmv_cents && <div style={{ fontSize: '14px', color: '#e2e8f0', fontFamily: 'Hind, sans-serif' }}>{fmtUSD(issue.fmv_cents)}</div>}
                        {issue.asset_class && (
                          <div style={{ fontSize: '9px', color: AC_COLOR[issue.asset_class] || '#64748b', fontFamily: 'monospace', letterSpacing: '0.06em' }}>
                            {issue.asset_class}
                          </div>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
            </div>
          </section>
        )}

        {/* Creator Analysis — ComicBookGirl19 X-Men Epic History */}
        <CreatorClipsPanel
          surface="research"
          storyKeywords={story.keywords || []}
          storyCharacters={[...entities.characters, ...entities.creators]}
          accent={accent}
        />

        {/* Related stories as context */}
        {relatedStories.length > 0 && (
          <section>
            <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', letterSpacing: '0.2em', marginBottom: '16px', paddingBottom: '6px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              RELATED COVERAGE
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {relatedStories.map((s: any, i) => (
                <Link key={s.id} href={`/news/${encodeURIComponent(s.id)}`}>
                  <div className="res-card" style={{
                    padding: '12px 16px', border: '1px solid rgba(255,255,255,0.06)',
                    borderLeft: `3px solid ${accent}44`, cursor: 'pointer',
                    transition: 'background-color 0.12s', animationDelay: `${i * 0.06}s`,
                  }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'rgba(255,255,255,0.03)'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'; }}
                  >
                    <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.3)', fontFamily: 'monospace', marginBottom: '4px' }}>
                      {s.source} · {new Date(s.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </div>
                    <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.8)', fontFamily: 'Hind, sans-serif', lineHeight: 1.45 }}>
                      {s.headline}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {!hasEntities && issuesToWatch.length === 0 && relatedStories.length === 0 && (
          <div style={{ padding: '40px', textAlign: 'center', color: 'rgba(255,255,255,0.2)', fontFamily: 'Hind, sans-serif', fontSize: '13px' }}>
            No research data found for this story.
          </div>
        )}
      </div>
    </div>
  );
}
