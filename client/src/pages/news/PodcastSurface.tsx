import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Play, Pause, Loader, Mic, RefreshCw } from 'lucide-react';

interface PodcastProps {
  story: any;
  entities: { characters: string[]; creators: string[] };
  issuesToWatch: any[];
  fullText: { paragraphs: string[] } | null;
  sourceCfg: { bg: string; text: string; label: string };
  accent: string;
}

interface Anchor { id: string; name: string; title: string; specialty: string; accentColor: string; }
type AudioState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

const POD_STYLE_ID = 'pp-podcast-v3';
if (typeof document !== 'undefined' && !document.getElementById(POD_STYLE_ID)) {
  const s = document.createElement('style');
  s.id = POD_STYLE_ID;
  s.textContent = `
    @keyframes pod-wave-slow { 0%,100%{transform:scaleY(0.25)} 50%{transform:scaleY(0.65)} }
    @keyframes pod-wave-fast { 0%,100%{transform:scaleY(0.3)} 50%{transform:scaleY(1)} }
    @keyframes pod-pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
    @keyframes pod-in { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
    .pod-in { animation: pod-in 0.3s ease forwards; }
    .pod-anchor-btn { transition: background-color 0.1s; cursor: pointer; border: none; outline: none; }
    .pod-anchor-btn:hover { background-color: rgba(255,255,255,0.05) !important; }
    .pod-ctrl-btn { transition: opacity 0.1s; cursor: pointer; outline: none; }
    .pod-ctrl-btn:hover { opacity: 0.8; }
    input[type=range].pod-seek { -webkit-appearance:none; appearance:none; height:3px; border-radius:1px; outline:none; cursor:pointer; }
    input[type=range].pod-seek::-webkit-slider-thumb { -webkit-appearance:none; width:10px; height:10px; border-radius:50%; cursor:pointer; }
  `;
  document.head.appendChild(s);
}

const VOICE_LABELS: Record<string, string> = {
  alex: 'Sarah', jordan: 'Daniel', sam: 'Laura', casey: 'River', drew: 'George',
};

function fmtTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function timeStamp(wordsBefore: number, wpmRate = 150) {
  return fmtTime(Math.ceil(wordsBefore / wpmRate) * 60);
}

function WaveformBars({ playing, color }: { playing: boolean; color: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '2px', height: '32px' }}>
      {Array.from({ length: 28 }).map((_, i) => {
        const h = 8 + Math.sin(i * 0.7) * 6 + Math.cos(i * 0.4) * 4;
        const delay = (i * 0.07) % 1.2;
        return (
          <div key={i} style={{
            width: '3px', height: `${h}px`, borderRadius: '1px',
            backgroundColor: color, opacity: playing ? 0.6 : 0.18,
            animation: playing
              ? `pod-wave-fast ${0.8 + delay * 0.4}s ease-in-out infinite`
              : `pod-wave-slow 2.4s ease-in-out ${delay}s infinite`,
            transformOrigin: 'center',
          }} />
        );
      })}
    </div>
  );
}

export default function PodcastSurface({ story, entities, issuesToWatch, fullText, sourceCfg, accent }: PodcastProps) {
  const [selectedAnchorId, setSelectedAnchorId] = useState<string>(story.assigned_anchor_id || 'alex');
  const [audioState, setAudioState] = useState<AudioState>('idle');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const autoTriggeredRef = useRef(false);

  const { data: anchors = [] } = useQuery<Anchor[]>({
    queryKey: ['anchor-roster'],
    queryFn: async () => { const r = await fetch('/api/news/anchors'); if (!r.ok) throw new Error(); return r.json(); },
    staleTime: Infinity, retry: 1,
  });

  const { data: mediaConfig } = useQuery<{ elevenlabs: boolean }>({
    queryKey: ['media-config'],
    queryFn: async () => { const r = await fetch('/api/news/media-config'); if (!r.ok) throw new Error(); return r.json(); },
    staleTime: Infinity, retry: 0,
  });

  const canPlay = !!mediaConfig?.elevenlabs;
  const selectedAnchor = anchors.find(a => a.id === selectedAnchorId);
  const anchorColor = selectedAnchor?.accentColor || accent;
  const initials = selectedAnchor ? selectedAnchor.name.split(' ').map((n: string) => n[0]).join('') : '??';

  const paragraphs = fullText?.paragraphs || [story.description || story.headline];
  const pubYear = new Date(story.published_at).getFullYear();

  const cleanupAudio = useCallback(() => {
    if (audioRef.current) { audioRef.current.pause(); audioRef.current.src = ''; }
    if (objectUrlRef.current) { URL.revokeObjectURL(objectUrlRef.current); objectUrlRef.current = null; }
    setCurrentTime(0); setDuration(0);
  }, []);

  useEffect(() => { cleanupAudio(); setAudioState('idle'); autoTriggeredRef.current = false; }, [selectedAnchorId, cleanupAudio]);
  useEffect(() => () => { cleanupAudio(); }, [cleanupAudio]);

  const setupAndPlay = useCallback((url: string) => {
    if (!audioRef.current) audioRef.current = new Audio();
    const el = audioRef.current;
    el.src = url;
    el.onloadedmetadata = () => setDuration(el.duration || 0);
    el.ontimeupdate = () => setCurrentTime(el.currentTime);
    el.onended = () => { setAudioState('paused'); setCurrentTime(0); };
    el.onerror = () => setAudioState('error');
    el.play().then(() => setAudioState('playing')).catch(() => setAudioState('paused'));
  }, []);

  const handleGenerateAudio = useCallback(async () => {
    if (audioState === 'loading') return;
    setAudioState('loading');
    cleanupAudio();
    try {
      const r = await fetch(`/api/news/${encodeURIComponent(story.id)}/tts?anchorId=${selectedAnchorId}`);
      if (!r.ok) { setAudioState('error'); return; }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;
      setupAndPlay(url);
    } catch { setAudioState('error'); }
  }, [audioState, story.id, selectedAnchorId, cleanupAudio, setupAndPlay]);

  useEffect(() => {
    if (canPlay && audioState === 'idle' && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      handleGenerateAudio();
    }
  }, [canPlay, audioState, handleGenerateAudio]);

  const handlePlayPause = () => {
    if (!audioRef.current) return;
    if (audioState === 'playing') { audioRef.current.pause(); setAudioState('paused'); }
    else { audioRef.current.play().then(() => setAudioState('playing')).catch(() => {}); }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const t = parseFloat(e.target.value);
    setCurrentTime(t);
    if (audioRef.current) audioRef.current.currentTime = t;
  };

  const isPlaying = audioState === 'playing';
  const hasAudio = audioState === 'playing' || audioState === 'paused';
  let wordCount = 0;

  return (
    <div className="pod-in" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>

      {/* ── Anchor selector ── */}
      <div style={{ background: '#060a12', border: '1px solid rgba(255,255,255,0.07)', padding: '10px' }}>
        <div style={{ fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.18em', color: 'rgba(255,255,255,0.22)', marginBottom: '7px' }}>
          ANCHOR VOICE
        </div>
        <div style={{ display: 'flex', gap: '3px', overflowX: 'auto', scrollbarWidth: 'none' }}>
          {anchors.length === 0
            ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i} style={{ width: '80px', height: '58px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', flexShrink: 0 }} />
              ))
            : anchors.map(anchor => {
                const isActive = anchor.id === selectedAnchorId;
                const ini = anchor.name.split(' ').map((n: string) => n[0]).join('');
                const voiceName = VOICE_LABELS[anchor.id] || anchor.name.split(' ')[0];
                return (
                  <button
                    key={anchor.id}
                    className="pod-anchor-btn"
                    onClick={() => setSelectedAnchorId(anchor.id)}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
                      padding: '8px 10px', flexShrink: 0, minWidth: '80px',
                      background: isActive ? `${anchor.accentColor}12` : 'rgba(255,255,255,0.02)',
                      borderTop: `2px solid ${isActive ? anchor.accentColor : 'rgba(255,255,255,0.06)'}`,
                      boxShadow: isActive ? `0 0 8px ${anchor.accentColor}18` : 'none',
                    }}
                  >
                    <div style={{
                      width: '26px', height: '26px', borderRadius: '50%',
                      background: isActive ? `${anchor.accentColor}28` : 'rgba(255,255,255,0.05)',
                      border: `1px solid ${isActive ? anchor.accentColor + '50' : 'rgba(255,255,255,0.07)'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '9px', fontFamily: 'monospace',
                      color: isActive ? anchor.accentColor : 'rgba(255,255,255,0.3)',
                    }}>{ini}</div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '7px', fontFamily: 'monospace', letterSpacing: '0.07em', color: isActive ? anchor.accentColor : 'rgba(255,255,255,0.38)', whiteSpace: 'nowrap' }}>
                        {anchor.name.split(' ')[0].toUpperCase()}
                      </div>
                      <div style={{ fontSize: '6px', color: 'rgba(255,255,255,0.2)', letterSpacing: '0.04em', whiteSpace: 'nowrap' }}>
                        {voiceName}
                      </div>
                    </div>
                  </button>
                );
              })
          }
        </div>
      </div>

      {/* ── Player panel ── */}
      <div style={{
        background: `linear-gradient(160deg, ${sourceCfg.bg}bb 0%, #060a12 55%)`,
        border: '1px solid rgba(255,255,255,0.07)', padding: '16px', position: 'relative', overflow: 'hidden',
      }}>
        <div style={{ position: 'absolute', inset: 0, opacity: 0.03, pointerEvents: 'none', backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '12px 12px' }} />

        <div style={{ position: 'relative', zIndex: 1 }}>
          {/* Header row */}
          <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start', marginBottom: '16px' }}>
            <div style={{
              width: '76px', height: '76px', flexShrink: 0,
              background: `linear-gradient(135deg, ${sourceCfg.bg}, ${anchorColor}88)`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              position: 'relative', overflow: 'hidden',
            }}>
              <div style={{
                width: '42px', height: '42px', borderRadius: '50%',
                background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.18)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '15px', fontFamily: 'monospace', color: '#fff',
              }}>{initials}</div>
              <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.55)', padding: '2px 4px', textAlign: 'center' }}>
                <span style={{ fontSize: '6px', color: '#fff', fontFamily: 'monospace', letterSpacing: '0.08em' }}>PP AUDIO</span>
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '8px', color: 'rgba(255,255,255,0.35)', fontFamily: 'monospace', letterSpacing: '0.12em', marginBottom: '5px' }}>
                {sourceCfg.label.toUpperCase()} · SEASON {pubYear}
              </div>
              <div style={{ fontSize: '15px', color: 'rgba(255,255,255,0.85)', lineHeight: 1.35, marginBottom: '5px', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const }}>
                {story.headline}
              </div>
              <div style={{ fontSize: '9px', color: 'rgba(255,255,255,0.35)', fontFamily: 'monospace' }}>
                {selectedAnchor?.name} · voice: {VOICE_LABELS[selectedAnchorId] || '—'}
              </div>
            </div>
          </div>

          {/* Waveform + status */}
          <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <WaveformBars playing={isPlaying} color={anchorColor} />
            {audioState === 'loading' && (
              <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '9px', fontFamily: 'monospace', color: anchorColor, letterSpacing: '0.1em' }}>
                <Loader style={{ width: '10px', height: '10px', animation: 'pod-pulse 1s infinite' }} /> GENERATING VOICE…
              </span>
            )}
            {audioState === 'error' && (
              <span style={{ fontSize: '9px', fontFamily: 'monospace', color: '#ef4444', letterSpacing: '0.08em' }}>VOICE UNAVAILABLE</span>
            )}
            {!canPlay && audioState === 'idle' && (
              <span style={{ fontSize: '9px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.2)', letterSpacing: '0.08em' }}>VOICE SERVICE NOT CONFIGURED</span>
            )}
          </div>

          {/* Controls row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {hasAudio && (
              <button
                className="pod-ctrl-btn"
                onClick={handlePlayPause}
                style={{
                  width: '34px', height: '34px', borderRadius: '50%', flexShrink: 0, border: 'none',
                  background: anchorColor, color: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                {isPlaying ? <Pause style={{ width: '13px', height: '13px' }} /> : <Play style={{ width: '13px', height: '13px' }} />}
              </button>
            )}

            {audioState === 'loading' && (
              <div style={{
                width: '34px', height: '34px', borderRadius: '50%', flexShrink: 0,
                background: `${anchorColor}20`, border: `1px solid ${anchorColor}30`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Loader style={{ width: '13px', height: '13px', color: anchorColor, animation: 'pod-pulse 1s infinite' }} />
              </div>
            )}

            {hasAudio && (
              <>
                <span style={{ fontSize: '9px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.4)', flexShrink: 0 }}>{fmtTime(currentTime)}</span>
                <input type="range" min={0} max={duration || 100} value={currentTime} onChange={handleSeek} className="pod-seek"
                  style={{ flex: 1, background: `linear-gradient(to right, ${anchorColor} ${duration ? (currentTime / duration) * 100 : 0}%, rgba(255,255,255,0.08) 0%)` }} />
                <span style={{ fontSize: '9px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.28)', flexShrink: 0 }}>
                  {duration ? fmtTime(duration) : '—:——'}
                </span>
              </>
            )}

            {audioState === 'error' && (
              <button
                className="pod-ctrl-btn"
                onClick={() => { autoTriggeredRef.current = false; setAudioState('idle'); handleGenerateAudio(); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: '5px', padding: '5px 12px',
                  border: `1px solid ${anchorColor}40`, background: `${anchorColor}10`, color: anchorColor,
                  fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.14em',
                }}
              >
                <RefreshCw style={{ width: '9px', height: '9px' }} /> RETRY
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Transcript ── */}
      <div style={{ background: '#060a12', border: '1px solid rgba(255,255,255,0.07)' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: '7px', height: '30px', padding: '0 10px',
          backgroundColor: `${anchorColor}08`, borderBottom: `1px solid ${anchorColor}12`,
        }}>
          <Mic style={{ width: '11px', height: '11px', color: anchorColor, opacity: 0.85 }} />
          <span style={{ fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.18em', color: anchorColor, flex: 1 }}>TRANSCRIPT</span>
          <span style={{ fontSize: '8px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.22)' }}>
            {paragraphs.length} SEGMENT{paragraphs.length !== 1 ? 'S' : ''}
          </span>
        </div>
        <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {paragraphs.map((para, i) => {
            const wc = wordCount;
            wordCount += para.split(/\s+/).length;
            return (
              <div key={i} style={{ display: 'flex', gap: '12px' }}>
                <span style={{ fontSize: '8px', fontFamily: 'monospace', color: anchorColor, opacity: 0.55, flexShrink: 0, paddingTop: '3px', letterSpacing: '0.05em' }}>
                  [{timeStamp(wc)}]
                </span>
                <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.65)', lineHeight: 1.65, margin: 0 }}>{para}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Show notes ── */}
      {issuesToWatch.length > 0 && (
        <div style={{ background: '#060a12', border: '1px solid rgba(255,255,255,0.07)' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: '7px', height: '30px', padding: '0 10px',
            backgroundColor: `${accent}08`, borderBottom: `1px solid ${accent}12`,
          }}>
            <span style={{ fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.18em', color: accent }}>SHOW NOTES · FURTHER READING</span>
          </div>
          <div style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {issuesToWatch.map(issue => (
              <Link key={issue.id} href={`/asset/equity/${issue.id}`}>
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '7px 10px', border: '1px solid rgba(255,255,255,0.06)', cursor: 'pointer', transition: 'background 0.1s',
                }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'rgba(255,255,255,0.03)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'; }}
                >
                  <div>
                    <div style={{ fontSize: '11px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.72)' }}>
                      {issue.series_name} #{issue.issue_number}
                    </div>
                    {issue.year && <div style={{ fontSize: '8px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.28)', marginTop: '1px' }}>{issue.year}</div>}
                  </div>
                  {issue.fmv_cents && (
                    <div style={{ fontSize: '12px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.6)' }}>
                      {'$' + (issue.fmv_cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
