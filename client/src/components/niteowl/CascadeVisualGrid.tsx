import { useBatchAssetImages } from '@/hooks/useAssetImages';
import { VerificationBadge } from './VerificationBadge';
import { NoVisualRecord } from './NoVisualRecord';
import { Loader2 } from 'lucide-react';

interface CascadeAsset {
  assetId: string;
  ticker?: string;
  name?: string;
}

interface CascadeVisualGridProps {
  assets: CascadeAsset[];
  maxDisplay?: number;
  className?: string;
}

export function CascadeVisualGrid({ 
  assets, 
  maxDisplay = 12,
  className = '' 
}: CascadeVisualGridProps) {
  const assetIds = assets.slice(0, maxDisplay).map(a => a.assetId);
  const { data: imageMap = {}, isLoading } = useBatchAssetImages(assetIds);
  
  if (isLoading) {
    return (
      <div className={`flex items-center justify-center py-8 ${className}`}>
        <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
        <span className="ml-2 text-sm text-gray-500">Loading visual constellation...</span>
      </div>
    );
  }
  
  const displayAssets = assets.slice(0, maxDisplay);
  const remainingCount = assets.length - maxDisplay;
  
  return (
    <div className={className}>
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
        {displayAssets.map((asset) => {
          const images = imageMap[asset.assetId] || [];
          const bestImage = images[0];
          const isVerified = bestImage?.is_verified ?? false;
          const sourceCount = bestImage?.source_count ?? 0;
          
          return (
            <div 
              key={asset.assetId}
              className="relative aspect-[2/3] bg-gray-900/30 border border-gray-800/50 rounded overflow-hidden"
              title={asset.name || asset.ticker || asset.assetId}
            >
              {bestImage ? (
                <>
                  <img
                    src={bestImage.source_url}
                    alt={asset.name || 'Asset cover'}
                    className="w-full h-full object-contain p-px"
                    loading="lazy"
                  />
                  <div className="absolute bottom-0 right-0 bg-black/60 rounded-tl px-1">
                    <VerificationBadge isVerified={isVerified} sourceCount={sourceCount} size="sm" />
                  </div>
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center">
                  <NoVisualRecord size="sm" />
                </div>
              )}
              
              {asset.ticker && (
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent px-1 py-0.5">
                  <span className="text-[8px] text-gray-400 truncate block">
                    {asset.ticker}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      
      {remainingCount > 0 && (
        <p className="text-xs text-gray-500 mt-2 text-center">
          +{remainingCount} more affected asset{remainingCount > 1 ? 's' : ''}
        </p>
      )}
    </div>
  );
}
