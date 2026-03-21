import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, BookOpen, Newspaper, Users, BookMarked } from 'lucide-react';
import { useLocation } from 'wouter';

// ── Types ─────────────────────────────────────────────────────────────────────
interface SearchResult {
  type: 'series' | 'issue' | 'news' | 'creator';
  title: string;
  subtitle: string;
  href: string;
  assetClass: string | null;
  fmvCents: number | null;
  coverUrl: string | null;
  badge: string;
}

interface SearchResponse {
  results: SearchResult[];
  query: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────
const ASSET_CLASS_COLOR: Record<string, string> = {
  SOV:     '#f59e0b',
  VARIANT: '#a78bfa',
  STD:     '#38bdf8',
  OTC:     '#fb923c',
};

const TYPE_CONFIG = {
  series: { label: 'Series', color: '#3b82f6', Icon: BookMarked },
  issue:  { label: 'Issues', color: '#f59e0b', Icon: BookOpen },
  news:   { label: 'News',   color: '#e63946', Icon: Newspaper },
  creator:{ label: 'Creators', color: '#22c55e', Icon: Users },
};

function fmtUSD(cents: number): string {
  return '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ── Debounce hook ─────────────────────────────────────────────────────────────
function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

// ── Main component ────────────────────────────────────────────────────────────
export function PlatformSearch() {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [, navigate] = useLocation();

  const debouncedQuery = useDebounce(query, 200);

  // ── Keyboard shortcut: "/" to focus ──────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
        setQuery('');
        inputRef.current?.blur();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // ── Fetch results ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (debouncedQuery.length < 2) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    fetch(`/api/search?q=${encodeURIComponent(debouncedQuery)}`)
      .then(r => r.json())
      .then((data: SearchResponse) => {
        if (!cancelled) {
          setResults(data.results || []);
          setIsOpen(true);
          setActiveIndex(-1);
        }
      })
      .catch(() => {
        if (!cancelled) setResults([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, [debouncedQuery]);

  // ── Click outside to close ────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        !inputRef.current?.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── Arrow key navigation ──────────────────────────────────────────────────
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!isOpen || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(i => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(i => Math.max(i - 1, -1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      const result = results[activeIndex];
      if (result) {
        navigate(result.href);
        setIsOpen(false);
        setQuery('');
      }
    }
  }, [isOpen, results, activeIndex, navigate]);

  const handleResultClick = useCallback((href: string) => {
    navigate(href);
    setIsOpen(false);
    setQuery('');
  }, [navigate]);

  // ── Group results by type ─────────────────────────────────────────────────
  const grouped = results.reduce<Record<string, SearchResult[]>>((acc, r) => {
    (acc[r.type] = acc[r.type] || []).push(r);
    return acc;
  }, {});

  const typeOrder: Array<keyof typeof TYPE_CONFIG> = ['series', 'issue', 'news', 'creator'];
  const flatResults = typeOrder.flatMap(t => grouped[t] || []);
  let globalIndex = 0;

  return (
    <div style={{
      position: 'relative',
      backgroundColor: '#7aafd6',
      zIndex: 45,
    }}>
      {/* Top white stripe */}
      <div style={{ width: '100vw', height: '2px', backgroundColor: '#ffffff', marginLeft: 'calc(-50vw + 50%)' }} />
      {/* Placeholder color injection */}
      <style>{`
        .pp-search-input::placeholder { color: rgba(0,0,0,0.4); }
      `}</style>

      {/* ── Search bar ──────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        height: '40px',
        padding: '0 16px',
        gap: '10px',
      }}>
        <Search
          size={14}
          style={{ color: isLoading ? '#1d4ed8' : '#2563eb', flexShrink: 0, transition: 'color 0.15s' }}
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => { if (results.length > 0) setIsOpen(true); }}
          placeholder="Search issues, creators, series, news..."
          className="pp-search-input"
          style={{
            flex: 1,
            backgroundColor: 'transparent',
            border: 'none',
            outline: 'none',
            fontSize: '12.5px',
            color: '#000000',
            WebkitTextFillColor: '#000000',
            opacity: 1,
            fontFamily: 'Hind, monospace',
            letterSpacing: '0.01em',
          }}
        />
        {/* Keyboard hint */}
        {!query && (
          <span style={{
            fontSize: '11px',
            color: 'rgba(0,0,0,0.45)',
            fontFamily: 'Hind, monospace',
            letterSpacing: '0.03em',
            flexShrink: 0,
          }}>
            / to search
          </span>
        )}
        {/* Clear button */}
        {query && (
          <button
            onClick={() => { setQuery(''); setIsOpen(false); inputRef.current?.focus(); }}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(0,0,0,0.5)',
              cursor: 'pointer',
              fontSize: '14px',
              padding: '0 2px',
              lineHeight: 1,
              flexShrink: 0,
            }}
          >
            ×
          </button>
        )}
      </div>

      {/* ── Dropdown overlay — stays dark ────────────────────────────────── */}
      {isOpen && (
        <div
          ref={dropdownRef}
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            backgroundColor: '#0c1220',
            border: '1px solid rgba(255,255,255,0.09)',
            borderTop: '1px solid rgba(255,255,255,0.05)',
            maxHeight: '440px',
            overflowY: 'auto',
            zIndex: 100,
            boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          }}
        >
          {flatResults.length === 0 && !isLoading && (
            <div style={{
              padding: '20px',
              textAlign: 'center',
              color: 'rgba(255,255,255,0.25)',
              fontSize: '12px',
              fontFamily: 'Hind, sans-serif',
            }}>
              No results for "{debouncedQuery}"
            </div>
          )}

          {typeOrder.map(type => {
            const group = grouped[type];
            if (!group || group.length === 0) return null;
            const cfg = TYPE_CONFIG[type];

            return (
              <div key={type}>
                {/* Section header */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '6px 14px 5px',
                  backgroundColor: 'rgba(0,0,0,0.35)',
                  borderBottom: `1px solid ${cfg.color}22`,
                }}>
                  <cfg.Icon size={10} style={{ color: cfg.color }} />
                  <span style={{
                    fontSize: '9px',
                    color: cfg.color,
                    fontFamily: 'Hind, sans-serif',
                    letterSpacing: '0.15em',
                    textTransform: 'uppercase',
                  }}>
                    {cfg.label}
                  </span>
                </div>

                {/* Results */}
                {group.map(result => {
                  const idx = globalIndex++;
                  const isActive = idx === activeIndex;
                  return (
                    <div
                      key={`${result.type}-${result.href}`}
                      onClick={() => handleResultClick(result.href)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '8px 14px',
                        cursor: 'pointer',
                        backgroundColor: isActive ? 'rgba(255,255,255,0.05)' : 'transparent',
                        borderBottom: '1px solid rgba(255,255,255,0.04)',
                        transition: 'background-color 0.1s',
                      }}
                    >
                      {/* Cover thumb / icon */}
                      {result.coverUrl ? (
                        <img
                          src={result.coverUrl}
                          alt=""
                          style={{
                            width: '22px', height: '30px',
                            objectFit: 'cover',
                            borderRadius: '2px',
                            flexShrink: 0,
                            border: '1px solid rgba(255,255,255,0.1)',
                          }}
                          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                      ) : (
                        <div style={{
                          width: '22px', height: '22px',
                          borderRadius: '50%',
                          backgroundColor: cfg.color + '22',
                          border: `1px solid ${cfg.color}44`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          flexShrink: 0,
                        }}>
                          <cfg.Icon size={10} style={{ color: cfg.color }} />
                        </div>
                      )}

                      {/* Title + subtitle */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          fontSize: '12.5px',
                          color: 'rgba(255,255,255,0.85)',
                          fontFamily: 'Hind, sans-serif',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}>
                          {result.title}
                        </div>
                        {result.subtitle && (
                          <div style={{
                            fontSize: '10px',
                            color: 'rgba(255,255,255,0.35)',
                            fontFamily: 'Hind, sans-serif',
                            marginTop: '1px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}>
                            {result.subtitle}
                          </div>
                        )}
                      </div>

                      {/* Right badge */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        {result.fmvCents && (
                          <span style={{
                            fontSize: '11px',
                            color: 'rgba(255,255,255,0.6)',
                            fontFamily: 'Hind, sans-serif',
                          }}>
                            {fmtUSD(result.fmvCents)}
                          </span>
                        )}
                        {result.assetClass && (
                          <span style={{
                            fontSize: '9px',
                            color: ASSET_CLASS_COLOR[result.assetClass] || cfg.color,
                            fontFamily: 'Hind, sans-serif',
                            letterSpacing: '0.06em',
                            padding: '1px 5px',
                            border: `1px solid ${ASSET_CLASS_COLOR[result.assetClass] || cfg.color}44`,
                            borderRadius: '3px',
                          }}>
                            {result.assetClass}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
      {/* Bottom white stripe */}
      <div style={{ width: '100vw', height: '2px', backgroundColor: '#ffffff', marginLeft: 'calc(-50vw + 50%)' }} />
    </div>
  );
}
