import { useBestImage } from '@/hooks/useAssetImages';
import { VerificationBadge } from './VerificationBadge';
import { NoVisualRecord } from './NoVisualRecord';
import { Loader2 } from 'lucide-react';

interface AssetThumbnailProps {
  assetId: string | null | undefined;
  size?: 'sm' | 'md' | 'lg';
  showVerificationBadge?: boolean;
  className?: string;
  alt?: string;
}

const sizeClasses = {
  sm: 'w-12 h-12',
  md: 'w-20 h-20',
  lg: 'w-32 h-32',
};

export function AssetThumbnail({ 
  assetId, 
  size = 'md', 
  showVerificationBadge = true,
  className = '',
  alt = 'Asset cover'
}: AssetThumbnailProps) {
  const { image, isLoading, hasImage, isVerified, sourceCount } = useBestImage(assetId);
  
  if (isLoading) {
    return (
      <div className={`${sizeClasses[size]} ${className} flex items-center justify-center bg-gray-900/30 rounded`}>
        <Loader2 className="w-4 h-4 animate-spin text-gray-600" />
      </div>
    );
  }
  
  if (!hasImage || !image) {
    return <NoVisualRecord size={size} className={className} />;
  }
  
  return (
    <div className={`relative ${sizeClasses[size]} ${className}`}>
      <img
        src={image.source_url}
        alt={alt}
        className="w-full h-full object-contain rounded p-px"
        loading="lazy"
      />
      {showVerificationBadge && (
        <div className="absolute bottom-0 right-0 bg-black/60 rounded-tl px-1">
          <VerificationBadge isVerified={isVerified} sourceCount={sourceCount} size="sm" />
        </div>
      )}
    </div>
  );
}
