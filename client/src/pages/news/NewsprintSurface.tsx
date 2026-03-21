import { Link } from 'wouter';

interface NewsprintProps {
  story: any;
  entities: { characters: string[]; creators: string[] };
  issuesToWatch: any[];
  fullText: { paragraphs: string[] } | null;
  accent: string;
  sourceCfg: { bg: string; text: string; label: string };
}

const NEWSPRINT_STYLE_ID = 'pp-newsprint-style';
if (typeof document !== 'undefined' && !document.getElementById(NEWSPRINT_STYLE_ID)) {
  const s = document.createElement('style');
  s.id = NEWSPRINT_STYLE_ID;
  s.textContent = `
    .np-drop-cap::first-letter {
      float: left; font-size: 4.2rem; line-height: 0.78; padding-right: 6px;
      margin-top: 4px; font-family: Georgia, serif; color: #1a1a1a;
    }
    .np-col { column-count: 2; column-gap: 28px; column-rule: 1px solid rgba(26,26,26,0.12); }
    @media (max-width: 600px) { .np-col { column-count: 1; } }
    @keyframes np-in { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
    .np-in { animation: np-in 0.4s ease forwards; }
  `;
  document.head.appendChild(s);
}

function fullDate(d: string) {
  return new Date(d).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).toUpperCase();
}

function estimateRead(paragraphs: string[]) {
  const words = paragraphs.join(' ').split(/\s+/).length;
  return `${Math.max(1, Math.round(words / 200))} MIN READ`;
}

export default function NewsprintSurface({ story, entities, issuesToWatch, fullText, accent, sourceCfg }: NewsprintProps) {
  const paragraphs = fullText?.paragraphs || [];
  const hasFull = paragraphs.length > 0;
  const bodyText = hasFull ? paragraphs : [story.description || story.headline];
  const pullQuoteIdx = Math.min(2, Math.floor(bodyText.length / 2));
  const pullQuote = bodyText[pullQuoteIdx];

  return (
    <div className="np-in" style={{
      backgroundColor: '#faf8f3', color: '#1a1a1a',
      fontFamily: 'Georgia, Times New Roman, serif',
      padding: '0',
    }}>
      {/* Masthead */}
      <div style={{
        borderBottom: '3px solid #1a1a1a', padding: '16px 32px 14px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div>
          <div style={{ fontSize: '9px', letterSpacing: '0.3em', color: '#555', fontFamily: 'Hind, sans-serif' }}>
            PANEL PROFITS INTELLIGENCE
          </div>
          <div style={{ fontSize: '28px', fontFamily: 'Georgia, serif', letterSpacing: '-0.02em', color: '#1a1a1a', lineHeight: 1 }}>
            THE DAILY BRIEF
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '9px', color: '#555', fontFamily: 'Hind, sans-serif', letterSpacing: '0.1em' }}>{fullDate(story.published_at)}</div>
          <div style={{ fontSize: '9px', color: '#555', fontFamily: 'Hind, sans-serif', marginTop: '2px' }}>
            {hasFull ? estimateRead(paragraphs) : '—'}
          </div>
        </div>
      </div>

      {/* Source byline */}
      <div style={{ borderBottom: '1px solid #1a1a1a', padding: '6px 32px', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span style={{
          display: 'inline-block', padding: '2px 10px',
          backgroundColor: sourceCfg.bg, color: sourceCfg.text,
          fontSize: '9px', fontFamily: 'Hind, sans-serif', letterSpacing: '0.1em',
        }}>VIA {sourceCfg.label.toUpperCase()}</span>
        <span style={{ fontSize: '9px', color: '#555', fontFamily: 'Hind, sans-serif' }}>
          {fullDate(story.published_at)} · {story.story_type?.toUpperCase() || 'NEWS'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: '0' }}>
        {/* Main content */}
        <div style={{ padding: '24px 32px', borderRight: '1px solid rgba(26,26,26,0.15)' }}>
          {/* Headline */}
          <h1 style={{
            fontSize: '30px', lineHeight: '1.15', color: '#1a1a1a',
            fontFamily: 'Georgia, serif', margin: '0 0 12px',
            fontVariant: 'small-caps', letterSpacing: '-0.01em',
          }}>{story.headline}</h1>

          <div style={{ borderTop: '2px solid #1a1a1a', borderBottom: '1px solid rgba(26,26,26,0.3)', margin: '12px 0', padding: '4px 0' }} />

          {/* Body columns */}
          <div className="np-col">
            {bodyText.map((para, i) => {
              if (i === pullQuoteIdx) return null;
              return (
                <p key={i} className={i === 0 ? 'np-drop-cap' : ''}
                  style={{
                    fontSize: '14px', lineHeight: '1.75', color: '#1a1a1a',
                    marginTop: 0, marginBottom: '14px',
                    breakInside: 'avoid',
                  }}>
                  {para}
                </p>
              );
            })}
          </div>

          {/* Pull quote */}
          {pullQuote && (
            <div style={{
              margin: '20px 0', padding: '16px 24px',
              borderLeft: `4px solid ${accent}`, borderRight: `4px solid ${accent}`,
              background: 'rgba(26,26,26,0.04)',
            }}>
              <p style={{
                fontSize: '17px', fontStyle: 'italic', color: '#1a1a1a',
                fontFamily: 'Georgia, serif', lineHeight: '1.6', margin: 0,
                textAlign: 'center',
              }}>"{pullQuote.slice(0, 180)}{pullQuote.length > 180 ? '…' : ''}"</p>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div style={{ padding: '24px 20px', background: 'rgba(26,26,26,0.025)' }}>
          {/* Entities sidebar */}
          {(entities.characters.length > 0 || entities.creators.length > 0) && (
            <div style={{ marginBottom: '24px' }}>
              <div style={{ fontSize: '9px', letterSpacing: '0.2em', color: '#555', fontFamily: 'Hind, sans-serif', borderBottom: '2px solid #1a1a1a', paddingBottom: '4px', marginBottom: '10px' }}>
                MENTIONED
              </div>
              {entities.characters.map(c => (
                <div key={c} style={{ fontSize: '12px', color: '#1a1a1a', fontFamily: 'Hind, sans-serif', marginBottom: '4px' }}>
                  ■ <Link href={`/search?q=${encodeURIComponent(c)}`}><span style={{ color: accent, cursor: 'pointer' }}>{c}</span></Link>
                </div>
              ))}
              {entities.creators.map(c => (
                <div key={c} style={{ fontSize: '12px', color: '#1a1a1a', fontFamily: 'Hind, sans-serif', marginBottom: '4px' }}>
                  □ <Link href={`/creator/${encodeURIComponent(c)}`}><span style={{ cursor: 'pointer' }}>{c}</span></Link>
                </div>
              ))}
            </div>
          )}

          {/* Issues sidebar */}
          {issuesToWatch.length > 0 && (
            <div>
              <div style={{ fontSize: '9px', letterSpacing: '0.2em', color: '#555', fontFamily: 'Hind, sans-serif', borderBottom: '2px solid #1a1a1a', paddingBottom: '4px', marginBottom: '10px' }}>
                ISSUES OF NOTE
              </div>
              {issuesToWatch.map(issue => (
                <Link key={issue.id} href={`/asset/equity/${issue.id}`}>
                  <div style={{
                    marginBottom: '12px', paddingBottom: '12px',
                    borderBottom: '1px solid rgba(26,26,26,0.12)', cursor: 'pointer',
                  }}>
                    <div style={{ fontSize: '12px', color: '#1a1a1a', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>
                      {issue.series_name}
                    </div>
                    <div style={{ fontSize: '11px', color: '#555', fontFamily: 'Hind, sans-serif' }}>#{issue.issue_number}{issue.year ? ` (${issue.year})` : ''}</div>
                    {issue.fmv_cents && (
                      <div style={{ fontSize: '13px', color: '#1a1a1a', fontFamily: 'Georgia, serif', marginTop: '2px' }}>
                        ${(issue.fmv_cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    )}
                    {issue.asset_class && (
                      <div style={{ fontSize: '9px', color: '#555', fontFamily: 'Hind, sans-serif', letterSpacing: '0.1em' }}>{issue.asset_class}</div>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Colophon */}
          <div style={{ marginTop: '24px', borderTop: '1px solid rgba(26,26,26,0.2)', paddingTop: '12px' }}>
            <div style={{ fontSize: '9px', color: '#888', fontFamily: 'Hind, sans-serif', lineHeight: '1.6' }}>
              Panel Profits Intelligence<br />
              Comic Book Financial Terminal<br />
              All prices FMV as of publication
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
