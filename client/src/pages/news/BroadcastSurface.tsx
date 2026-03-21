import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Video, RefreshCw, Loader, AlertCircle, Newspaper, Headphones } from 'lucide-react';

interface BroadcastProps {
  story: any;
  entities: { characters: string[]; creators: string[] };
  issuesToWatch: any[];
  relatedStories: any[];
  accent: string;
  sourceCfg: { bg: string; text: string; label: string };
  anchorBrief: string | null;
  onSwitchSurface: (key: string) => void;
}

interface Anchor {
  id: string; name: string; title: string; specialty: string; accentColor: string; photoUrl?: string | null;
}
interface MediaConfig { elevenlabs: boolean; did: boolean; }
type VideoState = 'idle' | 'submitting' | 'processing' | 'completed' | 'failed';

const BC_STYLE_ID = 'pp-broadcast-v3';
if (typeof document !== 'undefined' && !document.getElementById(BC_STYLE_ID)) {
  const s = document.createElement('style');
  s.id = BC_STYLE_ID;
  s.textContent = `
    @keyframes bc-pulse  { 0%,100%{opacity:1} 50%{opacity:0.5} }
    @keyframes bc-dot1   { 0%,80%,100%{opacity:0.2} 40%{opacity:1} }
    @keyframes bc-dot2   { 0%,20%,100%{opacity:0.2} 60%{opacity:1} }
    @keyframes bc-dot3   { 0%,40%,100%{opacity:0.2} 80%{opacity:1} }
    .bc-dot1 { animation: bc-dot1 1.4s infinite ease-in-out; }
    .bc-dot2 { animation: bc-dot2 1.4s infinite ease-in-out; }
    .bc-dot3 { animation: bc-dot3 1.4s infinite ease-in-out; }
    .bc-anchor-card { transition: background-color 0.1s; cursor: pointer; border: none; outline: none; }
    .bc-anchor-card:hover { background-color: rgba(255,255,255,0.05) !important; }
    .bc-retry-btn { transition: opacity 0.12s; cursor: pointer; outline: none; }
    .bc-retry-btn:hover { opacity: 0.8; }
    .bc-retry-btn:disabled { opacity: 0.35; cursor: not-allowed; }
  `;
  document.head.appendChild(s);
}

function TypewriterText({ text, speed = 24 }: { text: string; speed?: number }) {
  const [displayed, setDisplayed] = useState('');
  const [done, setDone] = useState(false);
  useEffect(() => {
    setDisplayed(''); setDone(false);
    let i = 0;
    const iv = setInterval(() => { i++; setDisplayed(text.slice(0, i)); if (i >= text.length) { clearInterval(iv); setDone(true); } }, speed);
    return () => clearInterval(iv);
  }, [text, speed]);
  return <span>{displayed}{!done && <span style={{ opacity: 0.45, animation: 'bc-pulse 0.9s infinite' }}>▍</span>}</span>;
}

function ThreeDots() {
  return (
    <span style={{ display: 'inline-flex', gap: '3px', alignItems: 'center', marginLeft: '5px' }}>
      {['bc-dot1', 'bc-dot2', 'bc-dot3'].map(cls => (
        <span key={cls} className={cls} style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: 'currentColor', display: 'inline-block' }} />
      ))}
    </span>
  );
}

export default function BroadcastSurface({ story, anchorBrief, accent, onSwitchSurface }: BroadcastProps) {
  const [selectedAnchorId, setSelectedAnchorId] = useState<string>(story.assigned_anchor_id || 'alex');
  const [videoState, setVideoState] = useState<VideoState>('idle');
  const [videoError, setVideoError] = useState<string | null>(null);
  const [currentVideoUrl, setCurrentVideoUrl] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoTriggeredRef = useRef(false);

  const { data: anchors = [] } = useQuery<Anchor[]>({
    queryKey: ['anchor-roster'],
    queryFn: async () => { const r = await fetch('/api/news/anchors'); if (!r.ok) throw new Error(); return r.json(); },
    staleTime: Infinity, retry: 1,
  });

  const { data: mediaConfig } = useQuery<MediaConfig>({
    queryKey: ['media-config'],
    queryFn: async () => { const r = await fetch('/api/news/media-config'); if (!r.ok) throw new Error(); return r.json(); },
    staleTime: Infinity, retry: 0,
  });

  const canGenerate = !!mediaConfig?.did;
  const selectedAnchor = anchors.find(a => a.id === selectedAnchorId);
  const anchorColor = selectedAnchor?.accentColor || accent;
  const initials = selectedAnchor ? selectedAnchor.name.split(' ').map((n: string) => n[0]).join('') : selectedAnchorId.slice(0, 2).toUpperCase();

  const stopPolling = useCallback(() => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
  }, []);

  const startPolling = useCallback((jobId: string, provider: string) => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const r = await fetch(`/api/news/${encodeURIComponent(story.id)}/video-status?jobId=${encodeURIComponent(jobId)}&provider=${provider}`);
        if (!r.ok) return;
        const result = await r.json();
        if (result.status === 'completed') {
          setCurrentVideoUrl(result.videoUrl); setVideoState('completed'); stopPolling();
        } else if (result.status === 'failed') {
          setVideoState('failed'); stopPolling();
        } else {
          setVideoState('processing');
        }
      } catch {}
    }, 5000);
  }, [story.id, stopPolling]);

  useEffect(() => () => stopPolling(), [stopPolling]);

  const handleGenerate = useCallback(async () => {
    if (videoState === 'submitting' || videoState === 'processing') return;
    setVideoState('submitting');
    setVideoError(null);
    setCurrentVideoUrl(null);
    try {
      const r = await fetch(`/api/news/${encodeURIComponent(story.id)}/generate-video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anchorId: selectedAnchorId }),
      });
      if (!r.ok) {
        let errMsg = `HTTP ${r.status}`;
        try { const j = await r.json(); errMsg = j.error || j.message || errMsg; } catch {}
        setVideoError(errMsg);
        setVideoState('failed');
        return;
      }
      const result = await r.json();
      setVideoState('processing');
      startPolling(result.jobId, result.provider);
    } catch (e: any) {
      setVideoError(e?.message || 'Network error');
      setVideoState('failed');
    }
  }, [story.id, selectedAnchorId, videoState, startPolling]);

  useEffect(() => {
    stopPolling();
    setVideoState('idle');
    setCurrentVideoUrl(null);
    autoTriggeredRef.current = false;

    if (story.anchor_video_anchor === selectedAnchorId && story.anchor_video_url) {
      setCurrentVideoUrl(story.anchor_video_url);
      setVideoState('completed');
      autoTriggeredRef.current = true;
    } else if (story.anchor_video_anchor === selectedAnchorId && story.anchor_video_status === 'processing' && story.anchor_video_id) {
      setVideoState('processing');
      startPolling(story.anchor_video_id, story.anchor_video_provider || 'did');
      autoTriggeredRef.current = true;
    }
  }, [selectedAnchorId, story.anchor_video_anchor, story.anchor_video_url, story.anchor_video_status, story.anchor_video_id, story.anchor_video_provider, startPolling, stopPolling]);

  useEffect(() => {
    if (canGenerate && videoState === 'idle' && !currentVideoUrl && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      handleGenerate();
    }
  }, [canGenerate, videoState, currentVideoUrl, handleGenerate]);

  const brief = anchorBrief || story.anchor_brief || story.description || story.headline;
  const pubDate = new Date(story.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const videoStatusLabel: Record<VideoState, string> = {
    idle:       'STANDING BY',
    submitting: 'SUBMITTING TO STUDIO',
    processing: 'ANCHOR PREPARING SEGMENT',
    completed:  'ON AIR',
    failed:     'GENERATION FAILED',
  };
  const videoStatusColor: Record<VideoState, string> = {
    idle:       'rgba(255,255,255,0.25)',
    submitting: '#f59e0b',
    processing: '#60a5fa',
    completed:  '#22c55e',
    failed:     '#ef4444',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>

      {/* ── Anchor carousel ── */}
      <div style={{ background: '#060a12', border: '1px solid rgba(255,255,255,0.07)', padding: '10px' }}>
        <div style={{ fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.18em', color: 'rgba(255,255,255,0.22)', marginBottom: '7px' }}>
          ANCHOR DESK
        </div>
        <div style={{ display: 'flex', gap: '3px', overflowX: 'auto', scrollbarWidth: 'none' }}>
          {anchors.length === 0
            ? Array.from({ length: 6 }).map((_, i) => (
                <div key={i} style={{ width: '85px', height: '68px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', flexShrink: 0 }} />
              ))
            : anchors.map(anchor => {
                const isActive = anchor.id === selectedAnchorId;
                const ini = anchor.name.split(' ').map((n: string) => n[0]).join('');
                return (
                  <button
                    key={anchor.id}
                    className="bc-anchor-card"
                    onClick={() => { if (anchor.id !== selectedAnchorId) setSelectedAnchorId(anchor.id); }}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                      gap: '5px', padding: '9px 12px', flexShrink: 0, minWidth: '85px',
                      background: isActive ? `${anchor.accentColor}12` : 'rgba(255,255,255,0.02)',
                      borderTop: `2px solid ${isActive ? anchor.accentColor : 'rgba(255,255,255,0.06)'}`,
                      boxShadow: isActive ? `0 0 10px ${anchor.accentColor}1a` : 'none',
                    }}
                  >
                    <div style={{
                      width: '30px', height: '30px', borderRadius: '50%',
                      background: isActive ? `${anchor.accentColor}28` : 'rgba(255,255,255,0.05)',
                      border: `1px solid ${isActive ? anchor.accentColor + '50' : 'rgba(255,255,255,0.07)'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '10px', fontFamily: 'monospace',
                      color: isActive ? anchor.accentColor : 'rgba(255,255,255,0.32)',
                      overflow: 'hidden', flexShrink: 0,
                    }}>
                      {anchor.photoUrl
                        ? <img src={anchor.photoUrl} alt={anchor.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
                        : ini}
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '7px', fontFamily: 'monospace', letterSpacing: '0.08em', color: isActive ? anchor.accentColor : 'rgba(255,255,255,0.38)', whiteSpace: 'nowrap' }}>
                        {anchor.name.split(' ')[0].toUpperCase()}
                      </div>
                      <div style={{ fontSize: '6px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.2)', letterSpacing: '0.04em', whiteSpace: 'nowrap' }}>
                        {anchor.title.replace(/\s+Desk$/, '').replace(/\s+Correspondent$/, '').toUpperCase().slice(0, 12)}
                      </div>
                    </div>
                  </button>
                );
              })
          }
        </div>
      </div>

      {/* ── Main broadcast area ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>

        {/* Video panel */}
        <div style={{ background: '#060a12', border: '1px solid rgba(255,255,255,0.07)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: '7px', height: '30px', padding: '0 10px',
            backgroundColor: `${anchorColor}08`, borderBottom: `1px solid ${anchorColor}12`, flexShrink: 0,
          }}>
            <Video style={{ width: '11px', height: '11px', color: anchorColor, opacity: 0.85 }} />
            <span style={{ fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.18em', color: anchorColor, flex: 1 }}>ANCHOR SEGMENT</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              {(videoState === 'submitting' || videoState === 'processing') && (
                <Loader style={{ width: '9px', height: '9px', color: videoStatusColor[videoState], animation: 'bc-pulse 1s infinite' }} />
              )}
              {videoState === 'failed' && <AlertCircle style={{ width: '9px', height: '9px', color: '#ef4444' }} />}
              <span style={{ fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.12em', color: videoStatusColor[videoState] }}>
                {videoStatusLabel[videoState]}
                {(videoState === 'submitting' || videoState === 'processing') && <ThreeDots />}
              </span>
            </div>
          </div>

          <div style={{ flex: 1, position: 'relative', aspectRatio: '16/9', background: '#000', overflow: 'hidden' }}>
            {videoState === 'completed' && currentVideoUrl ? (
              <video
                src={currentVideoUrl}
                controls autoPlay playsInline
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            ) : (
              <div style={{
                width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: '10px',
                background: 'linear-gradient(160deg, #060a12 0%, #0a0f1e 100%)', position: 'relative',
              }}>
                {selectedAnchor?.photoUrl && (
                  <img
                    src={selectedAnchor.photoUrl}
                    alt={selectedAnchor.name}
                    style={{
                      position: 'absolute', inset: 0, width: '100%', height: '100%',
                      objectFit: 'cover', objectPosition: 'top center',
                      opacity: 0.18, filter: 'grayscale(60%) blur(1px)',
                    }}
                  />
                )}
                <div style={{
                  position: 'absolute', inset: 0, pointerEvents: 'none',
                  backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.06) 2px, rgba(0,0,0,0.06) 4px)',
                }} />
                <div style={{
                  width: '80px', height: '80px', borderRadius: '50%',
                  border: `2px solid ${anchorColor}55`,
                  boxShadow: `0 0 24px ${anchorColor}22`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  position: 'relative', zIndex: 1, overflow: 'hidden',
                  background: selectedAnchor?.photoUrl ? 'transparent' : `${anchorColor}18`,
                }}>
                  {selectedAnchor?.photoUrl
                    ? <img src={selectedAnchor.photoUrl} alt={selectedAnchor.name} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} />
                    : <span style={{ fontSize: '22px', fontFamily: 'monospace', color: anchorColor }}>{initials}</span>
                  }
                </div>
                <div style={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
                  <div style={{ fontSize: '12px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.75)', marginBottom: '3px' }}>
                    {selectedAnchor?.name}
                  </div>
                  <div style={{ fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.14em', color: anchorColor, marginBottom: '10px' }}>
                    {selectedAnchor?.title?.toUpperCase()}
                  </div>
                  <div style={{ fontSize: '9px', fontFamily: 'monospace', color: videoStatusColor[videoState], letterSpacing: '0.12em' }}>
                    {videoState === 'idle' && !canGenerate && 'AI VIDEO NOT CONFIGURED'}
                    {videoState === 'idle' && canGenerate && 'CONNECTING TO STUDIO…'}
                    {videoState === 'submitting' && <>SUBMITTING TO STUDIO<ThreeDots /></>}
                    {videoState === 'processing' && <>ANCHOR PREPARING SEGMENT<ThreeDots /></>}
                    {videoState === 'failed' && (
                      <span>
                        GENERATION FAILED
                        {videoError && (
                          <span style={{ display: 'block', fontSize: '8px', color: 'rgba(255,255,255,0.45)', marginTop: '4px', fontFamily: 'monospace', letterSpacing: '0.08em', maxWidth: '180px', wordBreak: 'break-word' }}>
                            {videoError}
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {videoState === 'failed' && (
            <div style={{ padding: '8px 10px', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                className="bc-retry-btn"
                onClick={() => { autoTriggeredRef.current = false; handleGenerate(); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: '5px', padding: '5px 12px',
                  border: `1px solid ${anchorColor}44`, background: `${anchorColor}10`, color: anchorColor,
                  fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.14em',
                }}
              >
                <RefreshCw style={{ width: '9px', height: '9px' }} /> RETRY
              </button>
            </div>
          )}
        </div>

        {/* Anchor brief / script panel */}
        <div style={{ background: '#060a12', border: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: '7px', height: '30px', padding: '0 10px',
            backgroundColor: `${anchorColor}08`, borderBottom: `1px solid ${anchorColor}12`, flexShrink: 0,
          }}>
            <span style={{ fontSize: '8px', fontFamily: 'monospace', letterSpacing: '0.18em', color: anchorColor, flex: 1 }}>ANCHOR BRIEF</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '8px', fontFamily: 'monospace', color: '#ef4444', letterSpacing: '0.1em' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block', animation: 'bc-pulse 1.5s infinite' }} />
              LIVE
            </span>
          </div>

          <div style={{ padding: '14px', flex: 1 }}>
            {brief ? (
              <div style={{ fontSize: '14px', lineHeight: 1.6, color: 'rgba(255,255,255,0.82)', fontFamily: 'Georgia, serif', fontStyle: 'italic' }}>
                <TypewriterText text={`"${brief}"`} />
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '10px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.2)', letterSpacing: '0.1em' }}>
                <Loader style={{ width: '10px', height: '10px', animation: 'bc-pulse 1s infinite' }} /> GENERATING BRIEF…
              </div>
            )}
          </div>

          <div style={{ padding: '10px 14px', borderTop: `1px solid ${anchorColor}12`, backgroundColor: `${anchorColor}05`, flexShrink: 0 }}>
            <div style={{ fontSize: '12px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.75)', marginBottom: '2px' }}>{selectedAnchor?.name}</div>
            <div style={{ fontSize: '8px', fontFamily: 'monospace', color: anchorColor, letterSpacing: '0.14em', marginBottom: '5px' }}>{selectedAnchor?.title?.toUpperCase()}</div>
            <div style={{ fontSize: '8px', color: 'rgba(255,255,255,0.28)', letterSpacing: '0.04em' }}>COVERING: {selectedAnchor?.specialty}</div>
          </div>

          <div style={{ padding: '7px 14px', borderTop: '1px solid rgba(255,255,255,0.04)', display: 'flex', gap: '16px', flexShrink: 0 }}>
            {[
              ['SOURCE', story.source],
              ['FILED', pubDate],
              story.signal_class ? ['SIGNAL', story.signal_class] : null,
              story.story_type ? ['TYPE', story.story_type.toUpperCase()] : null,
            ].filter(Boolean).map(([label, val]) => (
              <div key={label as string}>
                <div style={{ fontSize: '7px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.22)', letterSpacing: '0.12em' }}>{label as string}</div>
                <div style={{ fontSize: '9px', fontFamily: 'monospace', color: 'rgba(255,255,255,0.55)' }}>{val as string}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
