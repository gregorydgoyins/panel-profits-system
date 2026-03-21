import { useState, ReactNode } from 'react';
import { AssetThumbnail } from './AssetThumbnail';

interface EntityHoverCardProps {
  entityName: string;
  entityType: 'publisher' | 'character' | 'creator' | 'series' | 'issue';
  assetId?: string | null;
  children: ReactNode;
}

const entityTypeLabels: Record<string, string> = {
  publisher: 'Publisher',
  character: 'Character',
  creator: 'Creator',
  series: 'Series',
  issue: 'Issue',
};

export function EntityHoverCard({ 
  entityName, 
  entityType, 
  assetId, 
  children 
}: EntityHoverCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  
  return (
    <span 
      className="relative inline-block"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {children}
      
      {isHovered && (
        <div 
          className="
            absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2
            bg-gray-900 border border-gray-700 rounded-lg shadow-xl
            p-3 min-w-[140px] max-w-[200px]
            pointer-events-none
          "
        >
          <div className="flex items-start gap-3">
            {assetId && (
              <AssetThumbnail 
                assetId={assetId} 
                size="sm" 
                showVerificationBadge={false}
              />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs text-gray-500 uppercase tracking-wide">
                {entityTypeLabels[entityType] || entityType}
              </p>
              <p className="text-sm text-white truncate" title={entityName}>
                {entityName}
              </p>
            </div>
          </div>
          
          <div 
            className="
              absolute top-full left-1/2 -translate-x-1/2 -mt-px
              w-0 h-0 
              border-l-[6px] border-l-transparent
              border-r-[6px] border-r-transparent
              border-t-[6px] border-t-gray-700
            "
          />
        </div>
      )}
    </span>
  );
}
