import React from 'react';

interface ComicMetadata {
  title?: string;
  series?: string;
  issueNumber?: string | number;
  publisher?: string;
  era?: string;
  gradeValue?: string | number;
  gradingCompany?: string;
  estimatedValue?: string | number;
  keyCategory?: string;
  coverYear?: number;
}

const publisherGradients: Record<string, string> = {
  'Marvel': 'from-red-800 via-red-900 to-red-950',
  'Marvel Comics': 'from-red-800 via-red-900 to-red-950',
  'DC': 'from-blue-800 via-blue-900 to-blue-950',
  'DC Comics': 'from-blue-800 via-blue-900 to-blue-950',
  'Image': 'from-orange-700 via-orange-800 to-orange-900',
  'Image Comics': 'from-orange-700 via-orange-800 to-orange-900',
  'Dark Horse': 'from-slate-700 via-slate-800 to-slate-900',
  'IDW': 'from-purple-800 via-purple-900 to-purple-950',
  'Valiant': 'from-emerald-700 via-emerald-800 to-emerald-900',
  'Boom': 'from-yellow-700 via-yellow-800 to-yellow-900',
  'Dynamite': 'from-rose-700 via-rose-800 to-rose-900',
  'default': 'from-indigo-800 via-indigo-900 to-indigo-950'
};

const eraColors: Record<string, string> = {
  'GOLDEN': '#FFD700',
  'SILVER': '#C0C0C0',
  'BRONZE': '#CD7F32',
  'COPPER': '#B87333',
  'MODERN': '#00CED1',
  'Golden Age': '#FFD700',
  'Silver Age': '#C0C0C0',
  'Bronze Age': '#CD7F32',
  'Copper Age': '#B87333',
  'Modern Age': '#00CED1',
  'default': '#6366f1'
};

function getGradient(publisher?: string): string {
  if (!publisher) return publisherGradients.default;
  const key = Object.keys(publisherGradients).find(k => 
    publisher.toLowerCase().includes(k.toLowerCase())
  );
  return key ? publisherGradients[key] : publisherGradients.default;
}

function getEraColor(era?: string): string {
  if (!era) return eraColors.default;
  return eraColors[era] || eraColors.default;
}

function formatPrice(value?: string | number): string {
  if (!value) return '';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '';
  if (num >= 1000000) return `$${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `$${(num / 1000).toFixed(0)}K`;
  return `$${num.toFixed(0)}`;
}

function getSeriesAbbrev(series?: string): string {
  if (!series) return 'COM';
  const words = series.replace(/\[.*?\]/g, '').trim().split(' ');
  if (words.length === 1) return words[0].substring(0, 4).toUpperCase();
  return words.slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

interface MetadataCoverRendererProps {
  comic: ComicMetadata;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function MetadataCoverRenderer({ comic, className = '', size = 'md' }: MetadataCoverRendererProps) {
  const gradient = getGradient(comic.publisher);
  const eraColor = getEraColor(comic.era);
  const abbrev = getSeriesAbbrev(comic.series);
  const issueNum = comic.issueNumber || '1';
  const price = formatPrice(comic.estimatedValue);
  
  const sizeClasses = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };
  
  const titleSize = {
    sm: 'text-[10px]',
    md: 'text-xs',
    lg: 'text-sm'
  };

  return (
    <div 
      className={`relative w-full h-full bg-gradient-to-br ${gradient} rounded border border-white/20 overflow-hidden flex flex-col ${className}`}
      style={{ fontFamily: 'Space Grotesk, sans-serif' }}
    >
      {/* Top bar - Era indicator */}
      <div 
        className="h-1.5 w-full shrink-0"
        style={{ backgroundColor: eraColor }}
      />
      
      {/* Main content area */}
      <div className="flex-1 flex flex-col justify-between p-2 min-h-0">
        {/* Publisher tag */}
        <div className={`${sizeClasses[size]} text-white/60 font-medium tracking-wide uppercase truncate`}>
          {comic.publisher || 'Comics'}
        </div>
        
        {/* Center - Large abbreviation */}
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div 
              className="font-black text-white/90 leading-none"
              style={{ 
                fontSize: size === 'lg' ? '2.5rem' : size === 'md' ? '1.75rem' : '1.25rem',
                textShadow: '2px 2px 4px rgba(0,0,0,0.5)'
              }}
            >
              {abbrev}
            </div>
            <div 
              className="font-bold text-white/80 mt-0.5"
              style={{ 
                fontSize: size === 'lg' ? '1.5rem' : size === 'md' ? '1rem' : '0.75rem'
              }}
            >
              #{issueNum}
            </div>
          </div>
        </div>
        
        {/* Bottom section */}
        <div className="space-y-1">
          {/* Title */}
          <div className={`${titleSize[size]} text-white/80 font-medium truncate leading-tight`}>
            {comic.series || comic.title || 'Comic'}
          </div>
          
          {/* Grade and Price row */}
          <div className="flex items-center justify-between gap-1">
            {comic.gradeValue && (
              <div 
                className={`${sizeClasses[size]} px-1.5 py-0.5 rounded bg-black/40 text-white/90 font-bold`}
              >
                {comic.gradingCompany || 'CGC'} {comic.gradeValue}
              </div>
            )}
            {price && (
              <div 
                className={`${sizeClasses[size]} px-1.5 py-0.5 rounded font-bold ml-auto`}
                style={{ backgroundColor: 'rgba(34, 197, 94, 0.3)', color: '#4ade80' }}
              >
                {price}
              </div>
            )}
          </div>
        </div>
      </div>
      
      {/* Key issue indicator */}
      {comic.keyCategory && comic.keyCategory !== 'STANDARD' && (
        <div 
          className="absolute top-3 right-1 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider rounded"
          style={{ backgroundColor: '#fbbf24', color: '#000' }}
        >
          KEY
        </div>
      )}
      
      {/* Decorative corner accent */}
      <div 
        className="absolute bottom-0 right-0 w-8 h-8 opacity-20"
        style={{
          background: `linear-gradient(135deg, transparent 50%, ${eraColor} 50%)`
        }}
      />
    </div>
  );
}

export default MetadataCoverRenderer;
