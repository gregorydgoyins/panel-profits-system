import { useEffect } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';

interface MediaRecord {
  id: string;
  title: string;
  channel: string;
  platform: string;
  original_url: string;
  thumbnail_url: string | null;
  match_reason: string | null;
  raw_score: string | null;
  weighted_score: string | null;
  canon_weight_pct: string | null;
  semantic_query: string | null;
  variant_id: string | null;
  era: string | null;
  publisher: string | null;
  asi_at_filing: string | null;
  structural_rank_at_filing: number | null;
  total_arcs_at_filing: number | null;
  canon_tier_at_filing: string | null;
  regime_at_filing: string | null;
  canon_tier: string | null;
  retrieval_tick: number;
  view_count: number;
  first_filed_at: string;
}

interface RelatedArtifact {
  id: string;
  title: string;
  channel: string;
  weighted_score: string | null;
}

interface ArcCurrentState {
  asi:       number | null;
  tier:      string | null;
  rank:      number | null;
  totalArcs: number | null;
  tick:      number;
}

interface MediaRecordResponse {
  success: boolean;
  record: MediaRecord;
  relatedArtifacts: RelatedArtifact[];
  currentTick: number;
  marketRegime: 'CALM' | 'NORMAL' | 'ELEVATED' | 'PANIC';
  currentArcState: ArcCurrentState | null;
}

const DRIFT_EPSILON = 0.003;

function parseMatchBasis(reason: string | null): string[] {
  if (!reason) return [];
  return reason.split('·').map(s => s.trim()).filter(Boolean);
}

const REGIME_ACCENT: Record<string, string> = {
  CALM:     'rgba(100,200,140,0.15)',
  NORMAL:   'rgba(143,173,199,0.12)',
  ELEVATED: 'rgba(200,160,80,0.15)',
  PANIC:    'rgba(200,70,70,0.18)',
};

const REGIME_BORDER: Record<string, string> = {
  CALM:     '#4ade80',
  NORMAL:   '#8fadc7',
  ELEVATED: '#d97706',
  PANIC:    '#ef4444',
};

export default function MediaRecordPage() {
  const params = useParams<{ mediaId: string }>();
  const mediaId = params.mediaId;
  const [, navigate] = useLocation();

  const { data, isLoading, isError } = useQuery<MediaRecordResponse>({
    queryKey: ['media-record', mediaId],
    queryFn: async () => {
      const res = await fetch(`/api/hammer/media/${mediaId}`);
      if (!res.ok) throw new Error('Media record not found');
      return res.json();
    },
    enabled: !!mediaId,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!data?.record || !mediaId) return;
    fetch(`/api/hammer/media/${mediaId}/log-view`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        variantId:     data.record.variant_id,
        canonTier:     data.record.canon_tier,
        marketRegime:  data.marketRegime,
      }),
    }).catch(() => {});
  }, [mediaId, data?.record?.id]);

  if (isLoading) {
    return (
      <div style={{ minHeight: '100vh', background: '#0a0c10', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontFamily: 'monospace', fontSize: '10px', color: 'rgba(255,255,255,0.22)', letterSpacing: '0.12em' }}>
          RETRIEVING MEDIA RECORD…
        </div>
      </div>
    );
  }

  if (isError || !data?.record) {
    return (
      <div style={{ minHeight: '100vh', background: '#0a0c10', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
        <div style={{ fontFamily: 'monospace', fontSize: '10px', color: 'rgba(255,255,255,0.30)', letterSpacing: '0.12em' }}>
          MEDIA RECORD NOT FOUND IN ARCHIVE
        </div>
        <button
          onClick={() => navigate(-1 as any)}
          style={{ background: 'none', border: '1px solid rgba(255,255,255,0.08)', cursor: 'pointer', color: 'rgba(255,255,255,0.35)', fontSize: '9px', fontFamily: 'monospace', letterSpacing: '0.10em', padding: '5px 12px' }}
        >
          RETURN TO ARCHIVE
        </button>
      </div>
    );
  }

  const { record: r, relatedArtifacts, currentTick, marketRegime, currentArcState } = data;
  const regime = marketRegime || 'NORMAL';
  const accentColor = REGIME_BORDER[regime] || '#8fadc7';
  const rawScore     = r.raw_score      ? parseFloat(r.raw_score)      : null;
  const weightedScore = r.weighted_score ? parseFloat(r.weighted_score) : null;
  const canonWeight  = r.canon_weight_pct ? parseFloat(r.canon_weight_pct) : 10.0;
  const basisTerms   = parseMatchBasis(r.match_reason);
  const CA = '#d4a04a';
  const CR = '#8fadc7';

  // Structural drift — computed against filing snapshot.
  // Section remains invisible until the structure actually moves.
  const filedASI  = r.asi_at_filing ? parseFloat(r.asi_at_filing) : null;
  const asiDrift  = (filedASI !== null && currentArcState?.asi !== null && currentArcState?.asi !== undefined)
    ? Math.abs(currentArcState.asi! - filedASI)
    : 0;
  const tierDrifted = currentArcState?.tier != null && r.canon_tier_at_filing != null
    && currentArcState.tier !== r.canon_tier_at_filing;
  const rankDrifted = currentArcState?.rank != null && r.structural_rank_at_filing != null
    && currentArcState.rank !== r.structural_rank_at_filing;
  const hasDrift = tierDrifted || rankDrifted || asiDrift >= DRIFT_EPSILON;

  return (
    <div style={{ minHeight: '100vh', background: '#0a0c10', color: 'rgba(255,255,255,0.78)' }}>

      {/* Tectonic accent bar — breathes with market organism */}
      <div style={{
        height: '2px',
        background: `linear-gradient(90deg, ${accentColor}88 0%, transparent 100%)`,
        opacity: regime === 'PANIC' ? 0.9 : 0.5,
      }} />

      <div style={{ maxWidth: '860px', margin: '0 auto', padding: '32px 24px 64px' }}>

        {/* Breadcrumb */}
        <div style={{ fontFamily: 'monospace', fontSize: '8px', color: 'rgba(255,255,255,0.22)', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '28px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <Link href="/" style={{ color: 'rgba(255,255,255,0.22)', textDecoration: 'none' }}>Canon</Link>
          <span>›</span>
          {r.variant_id && (
            <>
              <Link href={`/asset/equity/${r.variant_id}`} style={{ color: `${CR}60`, textDecoration: 'none' }}>Instrument</Link>
              <span>›</span>
            </>
          )}
          <span style={{ color: `${CA}60` }}>Cultural Archive</span>
          <span>›</span>
          <span style={{ color: 'rgba(255,255,255,0.40)' }}>Media Record</span>
        </div>

        {/* Header block */}
        <div style={{
          borderLeft: `2px solid ${accentColor}`,
          paddingLeft: '16px',
          marginBottom: '28px',
        }}>
          <div style={{ fontFamily: 'monospace', fontSize: '9px', color: 'rgba(255,255,255,0.18)', letterSpacing: '0.16em', textTransform: 'uppercase', marginBottom: '6px' }}>
            Filed Artifact · {r.platform.toUpperCase()}
          </div>
          <div style={{ fontSize: '14px', color: 'rgba(255,255,255,0.80)', lineHeight: '1.4', marginBottom: '14px', maxWidth: '680px' }}>
            {r.title}
          </div>

          {/* Provenance grid — source, era, publisher */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '6px 20px', marginBottom: '16px' }}>
            {[
              { label: 'Source', value: r.channel },
              { label: 'Platform', value: r.platform.charAt(0).toUpperCase() + r.platform.slice(1) },
              { label: 'Filed Via', value: 'Semantic + Canon weighting' },
              r.era       && { label: 'Era Context',       value: r.era.charAt(0).toUpperCase() + r.era.slice(1) },
              r.publisher && { label: 'Publisher Context', value: r.publisher },
            ].filter(Boolean).map((item: any, i) => (
              <div key={i}>
                <div style={{ fontFamily: 'monospace', fontSize: '7px', color: 'rgba(255,255,255,0.16)', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '1px' }}>{item.label}</div>
                <div style={{ fontFamily: 'monospace', fontSize: '9px', color: 'rgba(255,255,255,0.48)' }}>{item.value}</div>
              </div>
            ))}
          </div>

          {/* Structural snapshot at filing — frozen truth, never rewritten */}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '10px' }}>
            <div style={{ fontFamily: 'monospace', fontSize: '7px', color: 'rgba(255,255,255,0.14)', letterSpacing: '0.16em', textTransform: 'uppercase', marginBottom: '8px' }}>
              Structural Snapshot at Filing
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '6px 20px' }}>
              {[
                { label: 'Tick', value: String(r.retrieval_tick) },
                r.canon_tier_at_filing  && { label: 'Canon Tier',       value: `Tier ${r.canon_tier_at_filing}` },
                (r.structural_rank_at_filing && r.total_arcs_at_filing)
                  && { label: 'Structural Rank', value: `${r.structural_rank_at_filing} of ${r.total_arcs_at_filing}` },
                r.asi_at_filing  && { label: 'ASI',            value: parseFloat(r.asi_at_filing).toFixed(4) },
                r.regime_at_filing && { label: 'Market Regime', value: r.regime_at_filing },
              ].filter(Boolean).map((item: any, i) => (
                <div key={i}>
                  <div style={{ fontFamily: 'monospace', fontSize: '7px', color: 'rgba(255,255,255,0.14)', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '1px' }}>{item.label}</div>
                  <div style={{ fontFamily: 'monospace', fontSize: '9px', color: item.label === 'Canon Tier' ? `${CA}cc` : item.label === 'ASI' ? `${CR}cc` : 'rgba(255,255,255,0.44)' }}>{item.value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Current tectonic regime — subtle, only when not NORMAL */}
          {regime !== 'NORMAL' && (
            <div style={{ marginTop: '10px', fontFamily: 'monospace', fontSize: '7px', color: accentColor, opacity: 0.55, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
              Current Regime: {regime}
            </div>
          )}
        </div>

        {/* Structural Drift Since Filing — silent until the structure actually moves */}
        {hasDrift && currentArcState && (
          <div style={{
            borderLeft: `2px solid ${CR}55`,
            paddingLeft: '16px',
            marginBottom: '28px',
          }}>
            <div style={{
              fontFamily: 'monospace',
              fontSize: '7px',
              color: `${CR}60`,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              marginBottom: '10px',
            }}>
              Structural Drift Since Filing
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              {tierDrifted && (
                <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '0 8px', alignItems: 'baseline' }}>
                  <div style={{ fontFamily: 'monospace', fontSize: '7px', color: 'rgba(255,255,255,0.18)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>Canon Tier</div>
                  <div style={{ fontFamily: 'monospace', fontSize: '9px', color: `${CR}99` }}>
                    <span style={{ color: 'rgba(255,255,255,0.36)' }}>Tier {r.canon_tier_at_filing}</span>
                    <span style={{ color: 'rgba(255,255,255,0.18)', margin: '0 6px' }}>→</span>
                    <span style={{ color: `${CR}cc` }}>Tier {currentArcState.tier}</span>
                  </div>
                </div>
              )}
              {rankDrifted && r.structural_rank_at_filing != null && r.total_arcs_at_filing != null && currentArcState.rank != null && currentArcState.totalArcs != null && (
                <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '0 8px', alignItems: 'baseline' }}>
                  <div style={{ fontFamily: 'monospace', fontSize: '7px', color: 'rgba(255,255,255,0.18)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>Structural Rank</div>
                  <div style={{ fontFamily: 'monospace', fontSize: '9px' }}>
                    <span style={{ color: 'rgba(255,255,255,0.36)' }}>{r.structural_rank_at_filing} of {r.total_arcs_at_filing}</span>
                    <span style={{ color: 'rgba(255,255,255,0.18)', margin: '0 6px' }}>→</span>
                    <span style={{ color: `${CR}cc` }}>{currentArcState.rank} of {currentArcState.totalArcs}</span>
                  </div>
                </div>
              )}
              {asiDrift >= DRIFT_EPSILON && filedASI !== null && currentArcState.asi !== null && (
                <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '0 8px', alignItems: 'baseline' }}>
                  <div style={{ fontFamily: 'monospace', fontSize: '7px', color: 'rgba(255,255,255,0.18)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>ASI</div>
                  <div style={{ fontFamily: 'monospace', fontSize: '9px' }}>
                    <span style={{ color: 'rgba(255,255,255,0.36)' }}>{filedASI.toFixed(4)}</span>
                    <span style={{ color: 'rgba(255,255,255,0.18)', margin: '0 6px' }}>→</span>
                    <span style={{ color: `${CR}cc` }}>{currentArcState.asi.toFixed(4)}</span>
                  </div>
                </div>
              )}
            </div>

            <div style={{ marginTop: '8px', fontFamily: 'monospace', fontSize: '7px', color: 'rgba(255,255,255,0.12)', letterSpacing: '0.10em' }}>
              Observed at Tick {currentArcState.tick}
            </div>
          </div>
        )}

        {/* Media frame — PP-contained, never becomes YouTube */}
        <div style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '16 / 9',
          background: '#000',
          marginBottom: '28px',
          border: `1px solid rgba(255,255,255,0.06)`,
          overflow: 'hidden',
        }}>
          <iframe
            src={`https://www.youtube.com/embed/${r.id}?rel=0&modestbranding=1&autoplay=0&cc_load_policy=0&iv_load_policy=3`}
            title={r.title}
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 'none' }}
          />
        </div>

        {/* Two-column lower section */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', alignItems: 'start' }}>

          {/* Retrieval Basis */}
          <div>
            <div style={{ color: 'rgba(255,255,255,0.16)', fontSize: '8px', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '10px' }}>
              Retrieval Basis
            </div>
            {basisTerms.length > 0 && (
              <div style={{ marginBottom: '10px' }}>
                <div style={{ fontFamily: 'monospace', fontSize: '8px', color: 'rgba(255,255,255,0.18)', letterSpacing: '0.10em', textTransform: 'uppercase', marginBottom: '5px' }}>Match Basis</div>
                {basisTerms.map((b, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'baseline', gap: '5px', marginBottom: '2px' }}>
                    <span style={{ color: `${CA}50`, fontSize: '8px', fontFamily: 'monospace' }}>·</span>
                    <span style={{ fontFamily: 'monospace', fontSize: '9px', color: 'rgba(255,255,255,0.42)' }}>{b}</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {rawScore !== null && (
                <div style={{ fontFamily: 'monospace', fontSize: '8px' }}>
                  <span style={{ color: 'rgba(255,255,255,0.22)' }}>Relevance (raw semantic): </span>
                  <span style={{ color: 'rgba(255,255,255,0.50)' }}>{rawScore.toFixed(3)}</span>
                </div>
              )}
              <div style={{ fontFamily: 'monospace', fontSize: '8px' }}>
                <span style={{ color: 'rgba(255,255,255,0.22)' }}>Canon Influence Applied: </span>
                <span style={{ color: 'rgba(255,255,255,0.50)' }}>{canonWeight.toFixed(0)}%</span>
              </div>
              {weightedScore !== null && (
                <div style={{ fontFamily: 'monospace', fontSize: '8px' }}>
                  <span style={{ color: 'rgba(255,255,255,0.22)' }}>Final Retrieval Weight: </span>
                  <span style={{ color: `${CA}cc` }}>{weightedScore.toFixed(3)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Related filed artifacts + external registry */}
          <div>
            {relatedArtifacts.length > 0 && (
              <>
                <div style={{ color: 'rgba(255,255,255,0.16)', fontSize: '8px', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: '10px' }}>
                  Other Filed Artifacts
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '20px' }}>
                  {relatedArtifacts.map((a) => (
                    <Link key={a.id} href={`/archive/media/${a.id}`}>
                      <div style={{ padding: '6px 8px', border: '1px solid rgba(255,255,255,0.05)', cursor: 'pointer' }}>
                        <div style={{ fontFamily: 'monospace', fontSize: '9px', color: 'rgba(255,255,255,0.55)', lineHeight: '1.3', marginBottom: '2px' }}>
                          {a.title.length > 60 ? a.title.slice(0, 60) + '…' : a.title}
                        </div>
                        <div style={{ fontFamily: 'monospace', fontSize: '7px', color: `${CA}70` }}>{a.channel}</div>
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}

            {/* External registry — secondary, deliberate */}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '12px' }}>
              <div style={{ fontFamily: 'monospace', fontSize: '7px', color: 'rgba(255,255,255,0.14)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '6px' }}>
                External Registry
              </div>
              <a
                href={r.original_url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-block',
                  fontFamily: 'monospace',
                  fontSize: '8px',
                  color: 'rgba(255,255,255,0.28)',
                  textDecoration: 'none',
                  border: '1px solid rgba(255,255,255,0.06)',
                  padding: '4px 10px',
                  letterSpacing: '0.08em',
                }}
              >
                Open in External Registry ↗
              </a>
              <div style={{ fontFamily: 'monospace', fontSize: '7px', color: 'rgba(255,255,255,0.12)', marginTop: '4px', lineHeight: 1.5 }}>
                Exits PP enclosure. Original filing location on {r.platform}.
              </div>
            </div>
          </div>
        </div>

        {/* Return action */}
        <div style={{ marginTop: '36px', borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '16px' }}>
          {r.variant_id ? (
            <Link href={`/asset/equity/${r.variant_id}`} style={{ fontFamily: 'monospace', fontSize: '8px', color: 'rgba(255,255,255,0.22)', textDecoration: 'none', letterSpacing: '0.10em', textTransform: 'uppercase' }}>
              ← Return to Cultural Archive
            </Link>
          ) : (
            <button
              onClick={() => navigate(-1 as any)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'monospace', fontSize: '8px', color: 'rgba(255,255,255,0.22)', letterSpacing: '0.10em', textTransform: 'uppercase', padding: 0 }}
            >
              ← Return to Archive
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
