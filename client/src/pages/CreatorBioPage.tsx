import { useParams } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Book, Calendar, Globe, ChevronRight, TrendingUp, Users } from 'lucide-react';
import { Link } from 'wouter';

interface TopIssue {
  id: string;
  workName: string;
  issueNumber: string;
  year: number | null;
  price9_8: number | null;
  priceRaw: number | null;
  coverImageUrl: string | null;
}

interface CoCreator {
  name: string;
  role: string;
  series: string;
  imageUrl: string | null;
}

interface SeriesRole {
  series: string;
  role: string;
}

interface CreatorData {
  name: string;
  role: string;
  biography: string | null;
  wikiExtract: string | null;
  wikiDescription: string | null;
  wikiUrl: string | null;
  imageUrl: string | null;
  activeYears: string | null;
  nationality: string | null;
  notableWorks: string[];
  seriesRoles: SeriesRole[];
  coCreators: CoCreator[];
  topIssues: TopIssue[];
}

const ACCENT = '#c8a96e';

const SKIP_SECTIONS = new Set([
  'references', 'see also', 'external links', 'bibliography', 'notes',
  'further reading', 'footnotes', 'sources', 'filmography', 'discography',
  'videography', 'in popular culture',
]);

interface WikiSection {
  heading: string | null;
  level: number;
  paragraphs: string[];
}

function parseWikiExtract(extract: string): WikiSection[] {
  const sections: WikiSection[] = [];
  let current: WikiSection = { heading: null, level: 0, paragraphs: [] };

  for (const line of extract.split('\n')) {
    const t = line.trim();
    if (!t) continue;
    const m = t.match(/^(={2,4})\s*(.+?)\s*\1$/);
    if (m) {
      if (current.paragraphs.length > 0 || current.heading !== null) sections.push(current);
      current = { heading: m[2], level: m[1].length, paragraphs: [] };
    } else {
      current.paragraphs.push(t);
    }
  }
  if (current.paragraphs.length > 0 || current.heading !== null) sections.push(current);

  return sections.filter(s => {
    if (!s.heading) return true;
    return !SKIP_SECTIONS.has(s.heading.toLowerCase().replace(/\s*\(.*?\)\s*/g, '').trim());
  });
}

function truncate(text: string, max: number) {
  if (text.length <= max) return { text, clipped: false };
  const cut = text.lastIndexOf(' ', max);
  return { text: text.slice(0, cut > max * 0.8 ? cut : max) + '…', clipped: true };
}

function fmtPrice(cents: number) {
  return '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function roleLabel(role: string) {
  const r = role.toLowerCase();
  if (r === 'writer') return 'W';
  if (r === 'artist') return 'A';
  if (r === 'penciler') return 'P';
  if (r === 'inker') return 'I';
  return role.slice(0, 1).toUpperCase();
}

function roleFull(role: string) {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function CoverImage({ url, alt, width, height }: { url: string | null; alt: string; width: number; height: number }) {
  if (!url) return null;
  return (
    <img
      src={url.replace('/120.jpg', '/240.jpg')}
      alt={alt}
      style={{ width, height, objectFit: 'contain', objectPosition: 'center', display: 'block' }}
      loading="lazy"
    />
  );
}

function hiRes(url: string) {
  return url.replace('/120.jpg', '/240.jpg');
}

function FeaturedCovers({ issues, eraColor }: { issues: TopIssue[]; eraColor: string }) {
  const withCovers = issues.filter(i => i.coverImageUrl).slice(0, 6);
  if (withCovers.length === 0) return null;

  return (
    <div className="flex gap-3 mb-5 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
      {withCovers.map((issue) => (
        <Link key={issue.id} href={`/asset/equity/${issue.id}`}>
          <div
            className="flex-shrink-0 cursor-pointer group"
            style={{ width: 100 }}
          >
            <div
              className="rounded overflow-hidden flex items-center justify-center transition-opacity group-hover:opacity-80"
              style={{
                width: 100,
                height: 148,
                backgroundColor: 'rgba(0,0,0,0.5)',
                border: `1px solid ${eraColor}25`,
              }}
            >
              <img
                src={hiRes(issue.coverImageUrl!)}
                alt={`${issue.workName} #${issue.issueNumber}`}
                style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
                loading="lazy"
              />
            </div>
            <div className="mt-1.5 px-0.5">
              {issue.price9_8 && (
                <p className="text-[10px] leading-tight" style={{ color: eraColor, fontFamily: 'monospace' }}>
                  {fmtPrice(issue.price9_8)}
                </p>
              )}
              <p className="text-[9px] leading-tight truncate" style={{ color: 'rgba(255,255,255,0.4)' }}>
                #{issue.issueNumber}
              </p>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

function CreatorAvatar({ creator }: { creator: CoCreator }) {
  return (
    <Link href={`/creator/${encodeURIComponent(creator.name)}`}>
      <div className="flex flex-col items-center gap-1.5 cursor-pointer group" style={{ width: 72 }}>
        <div
          className="w-14 h-14 rounded-full overflow-hidden flex items-center justify-center shrink-0 transition-all"
          style={{
            border: `1px solid ${ACCENT}30`,
            backgroundColor: 'rgba(255,255,255,0.04)',
          }}
        >
          {creator.imageUrl ? (
            <img
              src={creator.imageUrl}
              alt={creator.name}
              className="w-full h-full"
              style={{ objectFit: 'cover', objectPosition: 'top' }}
            />
          ) : (
            <span className="text-lg" style={{ color: `${ACCENT}80`, fontWeight: 300 }}>
              {creator.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </span>
          )}
        </div>
        <div className="text-center" style={{ width: 72 }}>
          <p className="text-[10px] leading-tight group-hover:underline" style={{ color: 'rgba(255,255,255,0.65)' }}>
            {creator.name.split(' ')[0]}
          </p>
          <p className="text-[10px] leading-tight" style={{ color: 'rgba(255,255,255,0.65)' }}>
            {creator.name.split(' ').slice(1).join(' ')}
          </p>
          <span
            className="text-[8px] px-1 py-0.5 rounded mt-0.5 inline-block uppercase tracking-wide"
            style={{ backgroundColor: `${ACCENT}15`, color: `${ACCENT}aa` }}
          >
            {roleLabel(creator.role)}
          </span>
        </div>
      </div>
    </Link>
  );
}

function SectionHeading({ heading, level }: { heading: string; level: number }) {
  const isMain = level <= 2;
  return (
    <div
      className="flex items-center gap-3 mb-3 mt-8 pb-2"
      style={{ borderBottom: `1px solid ${ACCENT}${isMain ? '28' : '14'}` }}
    >
      {isMain && <div className="w-0.5 h-4 rounded-full shrink-0" style={{ backgroundColor: ACCENT }} />}
      <h2
        style={{
          color: isMain ? ACCENT : `${ACCENT}99`,
          fontSize: isMain ? '11px' : '10px',
          letterSpacing: '0.12em',
          fontWeight: isMain ? 500 : 400,
          textTransform: 'uppercase',
        }}
      >
        {heading}
      </h2>
    </div>
  );
}

export default function CreatorBioPage() {
  const params = useParams() as { name: string };
  const creatorName = decodeURIComponent(params.name || '');

  const { data, isLoading, error } = useQuery<{ success: boolean; data: CreatorData }>({
    queryKey: ['/api/creators/bio', creatorName],
    enabled: !!creatorName,
    staleTime: 600000,
  });

  const creator = data?.data;

  if (isLoading) {
    return (
      <div className="min-h-screen p-8" style={{ backgroundColor: '#0a0f1a' }}>
        <div className="max-w-3xl mx-auto space-y-4">
          {[200, 60, 320, 120, 280, 200].map((h, i) => (
            <div key={i} className="rounded animate-pulse" style={{ height: h, backgroundColor: 'rgba(255,255,255,0.04)' }} />
          ))}
        </div>
      </div>
    );
  }

  if (error || !creator) {
    return (
      <div className="min-h-screen p-8" style={{ backgroundColor: '#0a0f1a' }}>
        <div className="max-w-3xl mx-auto text-center py-20" style={{ color: 'rgba(255,255,255,0.3)', fontSize: '13px' }}>
          Creator not found
        </div>
      </div>
    );
  }

  const allSections = creator.wikiExtract ? parseWikiExtract(creator.wikiExtract) : [];
  const introSection = allSections[0] ?? null;
  const bodySections = allSections.slice(1);

  const coCreators = creator.coCreators ?? [];
  const topIssues = creator.topIssues ?? [];
  const seriesRoles = creator.seriesRoles ?? [];
  const issuesWithCovers = topIssues.filter(i => i.coverImageUrl);
  const coverCount = issuesWithCovers.length;

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#0a0f1a', fontFamily: 'Hind, sans-serif' }}>
      <div className="max-w-3xl mx-auto px-6 py-8">

        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 mb-8 text-[10px] uppercase tracking-[0.15em]" style={{ color: 'rgba(255,255,255,0.25)' }}>
          <Link href="/" style={{ color: ACCENT }}>Market</Link>
          <ChevronRight className="w-3 h-3" />
          <span>Creators</span>
          <ChevronRight className="w-3 h-3" />
          <span style={{ color: 'rgba(255,255,255,0.55)' }}>{creator.name}</span>
        </div>

        {/* ── HERO ── */}
        <div
          className="rounded-lg p-6 mb-8 flex gap-6"
          style={{ backgroundColor: 'rgba(255,255,255,0.03)', border: `1px solid ${ACCENT}18` }}
        >
          {creator.imageUrl && (
            <div className="shrink-0 rounded overflow-hidden" style={{ width: 120, height: 155, border: `1px solid ${ACCENT}30` }}>
              <img src={creator.imageUrl} alt={creator.name} className="w-full h-full" style={{ objectFit: 'cover', objectPosition: 'top' }} />
            </div>
          )}
          <div className="flex-1 flex flex-col justify-between min-w-0">
            <div>
              <div className="text-[9px] uppercase tracking-[0.2em] mb-2 flex items-center gap-2" style={{ color: ACCENT }}>
                {roleFull(creator.role)}
                {seriesRoles.length > 0 && (
                  <span style={{ color: 'rgba(255,255,255,0.2)' }}>·</span>
                )}
                {seriesRoles.slice(0, 3).map((sr, i) => (
                  <span key={i} style={{ color: `${ACCENT}80` }}>{sr.series}</span>
                ))}
                {seriesRoles.length > 3 && <span style={{ color: 'rgba(255,255,255,0.3)' }}>+{seriesRoles.length - 3} more</span>}
              </div>
              <h1 className="text-3xl mb-2" style={{ color: '#fff', fontWeight: 300, letterSpacing: '-0.01em' }}>
                {creator.name}
              </h1>
              {creator.wikiDescription && (
                <p className="text-sm" style={{ color: 'rgba(255,255,255,0.45)' }}>{creator.wikiDescription}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-4 mt-4 pt-4" style={{ borderTop: `1px solid ${ACCENT}15` }}>
              {creator.activeYears && (
                <div className="flex items-center gap-1.5 text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>
                  <Calendar className="w-3 h-3" style={{ color: ACCENT }} />
                  {creator.activeYears}
                </div>
              )}
              {creator.nationality && (
                <div className="flex items-center gap-1.5 text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>
                  <Globe className="w-3 h-3" style={{ color: ACCENT }} />
                  {creator.nationality}
                </div>
              )}
              {topIssues.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>
                  <TrendingUp className="w-3 h-3" style={{ color: ACCENT }} />
                  {topIssues.length} issues in platform
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── INTRO BIO ── */}
        {introSection && introSection.paragraphs.length > 0 && (
          <div className="mb-8">
            {introSection.paragraphs.slice(0, 3).map((p, i) => (
              <p key={i} className="mb-4 leading-relaxed" style={{
                color: i === 0 ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.65)',
                fontSize: i === 0 ? '15px' : '14px',
              }}>{p}</p>
            ))}
          </div>
        )}

        {/* ── MARKET PERFORMANCE ── */}
        {topIssues.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4 pb-2" style={{ borderBottom: `1px solid ${ACCENT}28` }}>
              <div className="w-0.5 h-4 rounded-full" style={{ backgroundColor: ACCENT }} />
              <TrendingUp className="w-3 h-3" style={{ color: ACCENT }} />
              <h2 className="text-[11px] uppercase tracking-[0.12em] flex-1" style={{ color: ACCENT, fontWeight: 500 }}>
                Market Performance · Top Issues
              </h2>
              {coverCount > 0 && (
                <span className="text-[9px]" style={{ color: 'rgba(255,255,255,0.3)' }}>
                  {coverCount} covers
                </span>
              )}
            </div>

            {/* Featured cover row */}
            <FeaturedCovers issues={topIssues} eraColor={ACCENT} />

            {/* Issue table with cover thumbnails */}
            <div className="rounded-lg overflow-hidden" style={{ border: `1px solid rgba(255,255,255,0.07)` }}>
              <div className="grid px-3 py-2" style={{
                gridTemplateColumns: '2.5rem 1fr 4.5rem 5rem 5rem',
                backgroundColor: 'rgba(255,255,255,0.03)',
                borderBottom: '1px solid rgba(255,255,255,0.06)',
              }}>
                {['', 'Issue', 'Year', 'CGC 9.8', 'Ungraded'].map(h => (
                  <span key={h} className="text-[9px] uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.3)' }}>{h}</span>
                ))}
              </div>
              {topIssues.map((issue, i) => (
                <Link key={issue.id} href={`/asset/equity/${issue.id}`}>
                  <div
                    className="grid px-3 py-1.5 cursor-pointer transition-colors hover:bg-white/[0.03] items-center"
                    style={{
                      gridTemplateColumns: '2.5rem 1fr 4.5rem 5rem 5rem',
                      borderBottom: i < topIssues.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                    }}
                  >
                    {/* Cover thumbnail */}
                    <div
                      className="rounded overflow-hidden flex items-center justify-center"
                      style={{
                        width: 28,
                        height: 38,
                        backgroundColor: 'rgba(0,0,0,0.4)',
                        border: `1px solid ${issue.coverImageUrl ? `${ACCENT}30` : 'rgba(255,255,255,0.06)'}`,
                        flexShrink: 0,
                      }}
                    >
                      {issue.coverImageUrl ? (
                        <img
                          src={hiRes(issue.coverImageUrl)}
                          alt={`${issue.workName} #${issue.issueNumber}`}
                          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                          loading="lazy"
                        />
                      ) : (
                        <span className="text-[7px]" style={{ color: `${ACCENT}40` }}>#{issue.issueNumber}</span>
                      )}
                    </div>

                    <span className="text-xs hover:underline truncate pr-2" style={{ color: 'rgba(255,255,255,0.75)' }}>
                      {issue.workName} #{issue.issueNumber}
                    </span>
                    <span className="text-xs" style={{ color: 'rgba(255,255,255,0.35)', fontFamily: 'monospace' }}>
                      {issue.year ?? '—'}
                    </span>
                    <span className="text-xs" style={{ color: issue.price9_8 ? ACCENT : 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>
                      {issue.price9_8 ? fmtPrice(issue.price9_8) : '—'}
                    </span>
                    <span className="text-xs" style={{ color: 'rgba(255,255,255,0.45)', fontFamily: 'monospace' }}>
                      {issue.priceRaw ? fmtPrice(issue.priceRaw) : '—'}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* ── COLLABORATORS ── */}
        {coCreators.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4 pb-2" style={{ borderBottom: `1px solid ${ACCENT}28` }}>
              <div className="w-0.5 h-4 rounded-full" style={{ backgroundColor: ACCENT }} />
              <Users className="w-3 h-3" style={{ color: ACCENT }} />
              <h2 className="text-[11px] uppercase tracking-[0.12em]" style={{ color: ACCENT, fontWeight: 500 }}>
                Collaborators
              </h2>
            </div>
            <div className="flex flex-wrap gap-5">
              {coCreators.map((c, i) => <CreatorAvatar key={i} creator={c} />)}
            </div>
          </div>
        )}

        {/* ── SERIES WORKED ON ── */}
        {seriesRoles.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-3 pb-2" style={{ borderBottom: `1px solid ${ACCENT}28` }}>
              <div className="w-0.5 h-4 rounded-full" style={{ backgroundColor: ACCENT }} />
              <Book className="w-3 h-3" style={{ color: ACCENT }} />
              <h2 className="text-[11px] uppercase tracking-[0.12em]" style={{ color: ACCENT, fontWeight: 500 }}>
                Series in Panel Profits
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {seriesRoles.map((sr, i) => (
                <span key={i} className="flex items-center gap-1.5 text-xs px-3 py-1 rounded-full"
                  style={{ backgroundColor: `${ACCENT}10`, border: `1px solid ${ACCENT}22`, color: 'rgba(255,255,255,0.65)' }}>
                  {sr.series}
                  <span className="text-[9px] uppercase" style={{ color: `${ACCENT}80` }}>{sr.role}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── WIKI BODY SECTIONS ── */}
        {bodySections.map((section, si) => {
          const body = section.paragraphs.join(' ');
          if (!body && !section.heading) return null;
          const charLimit = section.level <= 2 ? 1200 : 800;
          const { text } = truncate(body, charLimit);
          return (
            <div key={si}>
              {section.heading && <SectionHeading heading={section.heading} level={section.level} />}
              {text && (
                <p className="mb-5 leading-relaxed text-sm" style={{ color: 'rgba(255,255,255,0.65)' }}>
                  {text}
                </p>
              )}
            </div>
          );
        })}

        {/* Footer */}
        <div className="mt-10 pt-4 text-[10px] flex items-center gap-2" style={{ color: 'rgba(255,255,255,0.18)', borderTop: `1px solid rgba(255,255,255,0.06)` }}>
          <span>Panel Profits creator index</span>
        </div>
      </div>
    </div>
  );
}
