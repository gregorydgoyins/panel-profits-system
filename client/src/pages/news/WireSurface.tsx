import { Link } from 'wouter';

interface WireProps {
  story: any;
  entities: { characters: string[]; creators: string[] };
  issuesToWatch: any[];
  anchorBrief: string | null;
  sourceCfg: { bg: string; text: string; label: string };
}

const WIRE_STYLE_ID = 'pp-wire-style';
if (typeof document !== 'undefined' && !document.getElementById(WIRE_STYLE_ID)) {
  const s = document.createElement('style');
  s.id = WIRE_STYLE_ID;
  s.textContent = `
    @keyframes wire-blink { 0%,100%{opacity:1} 49%{opacity:1} 50%{opacity:0} 99%{opacity:0} }
    @keyframes wire-in { from{opacity:0;transform:translateX(-6px)} to{opacity:1;transform:translateX(0)} }
    .wire-cursor { animation: wire-blink 1s step-end infinite; display:inline-block; }
    .wire-line { animation: wire-in 0.25s ease forwards; opacity:0; }
  `;
  document.head.appendChild(s);
}

const PRIORITY_MAP: Record<string, { label: string; color: string }> = {
  breaking: { label: 'URGENT', color: '#ef4444' },
  announcement: { label: 'BULLETIN', color: '#f59e0b' },
  analysis: { label: 'ADVISORY', color: '#60a5fa' },
  review: { label: 'FEATURE', color: '#94a3b8' },
  rumor: { label: 'UNCONFIRMED', color: '#fb923c' },
};

function getWireDate(d: string) {
  const dt = new Date(d);
  return dt.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
  }).toUpperCase();
}

export default function WireSurface({ story, entities, issuesToWatch, anchorBrief, sourceCfg }: WireProps) {
  const priority = PRIORITY_MAP[story.story_type || 'announcement'] || PRIORITY_MAP.announcement;
  const fmtUSD = (c: number) => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const bodyParas: string[] = anchorBrief
    ? [anchorBrief, story.description || ''].filter(Boolean)
    : [story.description || story.headline];

  const allEntities = [
    ...entities.characters.map(n => `${n} (CHARACTER)`),
    ...entities.creators.map(n => `${n} (CREATOR)`),
  ];

  return (
    <div style={{
      backgroundColor: '#080c14', color: '#d4d4d4',
      fontFamily: "'Courier New', Courier, monospace",
      padding: '24px 28px', minHeight: '500px',
    }}>
      {/* Wire header */}
      <div style={{ borderBottom: '1px solid rgba(255,255,255,0.12)', paddingBottom: '14px', marginBottom: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
          <span style={{
            backgroundColor: priority.color, color: priority.color === '#ef4444' ? '#fff' : '#080c14',
            fontSize: '9px', letterSpacing: '0.2em', padding: '3px 8px',
          }}>{priority.label}</span>
          <span style={{ fontSize: '9px', color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em' }}>
            {getWireDate(story.published_at)}
          </span>
        </div>
        <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em' }}>
          PP-WIRE-{story.id.slice(0, 8).toUpperCase()} · {story.story_type?.toUpperCase() || 'ANNOUNCEMENT'} · VIA {sourceCfg.label.toUpperCase()}
        </div>
      </div>

      {/* Headline */}
      <div style={{ marginBottom: '16px' }}>
        <div style={{ fontSize: '10px', color: '#f59e0b', letterSpacing: '0.15em', marginBottom: '6px' }}>
          NEW YORK (PANEL PROFITS WIRE) —
        </div>
        <div style={{ fontSize: '16px', color: '#fff', lineHeight: '1.4', letterSpacing: '0.01em' }}>
          {story.headline.toUpperCase()}
        </div>
      </div>

      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', marginBottom: '18px' }} />

      {/* Body */}
      <div style={{ maxWidth: '720px' }}>
        {bodyParas.map((para, i) => (
          <p key={i} className="wire-line" style={{
            fontSize: '13px', lineHeight: '1.8', color: i === 0 ? '#e2e8f0' : 'rgba(255,255,255,0.65)',
            margin: '0 0 14px',
            animationDelay: `${i * 0.08}s`,
          }}>
            {para}
          </p>
        ))}
        <span className="wire-cursor" style={{ color: '#f59e0b' }}>█</span>
      </div>

      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', margin: '20px 0' }} />

      {/* Entities & issues */}
      {allEntities.length > 0 && (
        <div style={{ marginBottom: '14px' }}>
          <div style={{ fontSize: '9px', color: '#f59e0b', letterSpacing: '0.2em', marginBottom: '6px' }}>NOTE:</div>
          <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', lineHeight: '1.7' }}>
            {allEntities.map((e, i) => (
              <span key={i}>
                {i > 0 && <span style={{ color: 'rgba(255,255,255,0.2)' }}> · </span>}
                {e}
              </span>
            ))}
          </div>
        </div>
      )}

      {issuesToWatch.length > 0 && (
        <div style={{ marginBottom: '14px' }}>
          <div style={{ fontSize: '9px', color: '#f59e0b', letterSpacing: '0.2em', marginBottom: '6px' }}>RELATED INSTRUMENTS:</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {issuesToWatch.map(issue => (
              <Link key={issue.id} href={`/asset/equity/${issue.id}`}>
                <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', transition: 'color 0.1s' }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = '#60a5fa'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.5)'; }}
                >
                  &gt; {issue.series_name} #{issue.issue_number}
                  {issue.fmv_cents ? ` · FMV: ${fmtUSD(issue.fmv_cents)}` : ''}
                  {issue.asset_class ? ` · ${issue.asset_class}` : ''}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '14px', marginTop: '20px' }}>
        <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.2)', letterSpacing: '0.12em', lineHeight: '1.8' }}>
          <div>FILED BY: {sourceCfg.label.toUpperCase()} VIA PANEL PROFITS WIRE SERVICE</div>
          <div>TIMESTAMP: {getWireDate(story.published_at)}</div>
          <div>COPYRIGHT {new Date().getFullYear()} PANEL PROFITS · ALL RIGHTS RESERVED</div>
          <div>REDISTRIBUTION OF THIS WIRE TRANSMISSION IS PROHIBITED</div>
        </div>
      </div>
    </div>
  );
}
