import { useQuery } from '@tanstack/react-query';

export interface NiteOwlImage {
  id: string;
  source_id: string;
  asset_id: string | null;
  image_type: 'COVER_STANDARD' | 'COVER_VARIANT' | 'COVER_FOREIGN' | 'PROMOTIONAL_ART' | 'CREATOR_PORTRAIT' | 'INTERIOR_PREVIEW' | 'PUBLISHER_BRANDING';
  source_url: string;
  storage_path: string | null;
  content_hash: string;
  perceptual_hash: string | null;
  width: number | null;
  height: number | null;
  file_size_bytes: number | null;
  content_type: string | null;
  attachment_confidence: number | null;
  created_at: string;
  is_verified: boolean;
  source_count: number;
}

interface ApiImageRow {
  image_id: string;
  image_type: string;
  source_url: string;
  source_domain: string;
  width: number | null;
  height: number | null;
  aspect_ratio: string | null;
  verified: boolean;
  source_count: number;
  state: string | null;
}

interface AssetImagesResponse {
  success: boolean;
  data: ApiImageRow[];
  error?: string;
}

function normalizeImage(row: ApiImageRow): NiteOwlImage {
  return {
    id: row.image_id,
    source_id: '',
    asset_id: null,
    image_type: row.image_type as NiteOwlImage['image_type'],
    source_url: row.source_url,
    storage_path: null,
    content_hash: '',
    perceptual_hash: null,
    width: row.width,
    height: row.height,
    file_size_bytes: null,
    content_type: null,
    attachment_confidence: null,
    created_at: '',
    is_verified: row.verified ?? false,
    source_count: row.source_count ?? 1,
  };
}

function sortByPriority(images: NiteOwlImage[]): NiteOwlImage[] {
  return [...images].sort((a, b) => {
    const aIsStandard = a.image_type === 'COVER_STANDARD';
    const bIsStandard = b.image_type === 'COVER_STANDARD';
    const aIsVariant = a.image_type === 'COVER_VARIANT';
    const bIsVariant = b.image_type === 'COVER_VARIANT';
    
    const getPriorityScore = (img: NiteOwlImage): number => {
      if (img.image_type === 'COVER_STANDARD' && img.is_verified) return 0;
      if (img.image_type === 'COVER_STANDARD' && !img.is_verified) return 1;
      if (img.image_type === 'COVER_VARIANT' && img.is_verified) return 2;
      if (img.image_type === 'COVER_VARIANT' && !img.is_verified) return 3;
      if (img.image_type === 'COVER_FOREIGN' && img.is_verified) return 4;
      if (img.image_type === 'COVER_FOREIGN' && !img.is_verified) return 5;
      if (img.image_type === 'PROMOTIONAL_ART' && img.is_verified) return 6;
      if (img.image_type === 'PROMOTIONAL_ART' && !img.is_verified) return 7;
      if (img.image_type === 'INTERIOR_PREVIEW' && img.is_verified) return 8;
      if (img.image_type === 'INTERIOR_PREVIEW' && !img.is_verified) return 9;
      if (img.image_type === 'CREATOR_PORTRAIT' && img.is_verified) return 10;
      if (img.image_type === 'CREATOR_PORTRAIT' && !img.is_verified) return 11;
      if (img.image_type === 'PUBLISHER_BRANDING' && img.is_verified) return 12;
      if (img.image_type === 'PUBLISHER_BRANDING' && !img.is_verified) return 13;
      return 99;
    };
    
    return getPriorityScore(a) - getPriorityScore(b);
  });
}

export function useAssetImages(assetId: string | null | undefined) {
  return useQuery<NiteOwlImage[]>({
    queryKey: ['/api/niteowl/images/by-asset', assetId],
    queryFn: async () => {
      if (!assetId) return [];
      const response = await fetch(`/api/niteowl/images/by-asset/${encodeURIComponent(assetId)}`);
      if (!response.ok) {
        if (response.status === 404) return [];
        throw new Error('Failed to fetch asset images');
      }
      const result: AssetImagesResponse = await response.json();
      if (!result.success) return [];
      const normalized = result.data.map(normalizeImage);
      return sortByPriority(normalized);
    },
    enabled: !!assetId,
    staleTime: 60000,
    retry: 1,
  });
}

export function useBestImage(assetId: string | null | undefined) {
  const { data: images = [], isLoading, error } = useAssetImages(assetId);
  
  const bestImage = images.length > 0 ? images[0] : null;
  
  return {
    image: bestImage,
    allImages: images,
    isLoading,
    error,
    hasImage: images.length > 0,
    isVerified: bestImage?.is_verified ?? false,
    sourceCount: bestImage?.source_count ?? 0,
  };
}

export function useBatchAssetImages(assetIds: string[]) {
  return useQuery<Record<string, NiteOwlImage[]>>({
    queryKey: ['/api/niteowl/images/batch', assetIds.sort().join(',')],
    queryFn: async () => {
      if (assetIds.length === 0) return {};
      
      const results: Record<string, NiteOwlImage[]> = {};
      
      await Promise.all(
        assetIds.map(async (assetId) => {
          try {
            const response = await fetch(`/api/niteowl/images/by-asset/${encodeURIComponent(assetId)}`);
            if (response.ok) {
              const result: AssetImagesResponse = await response.json();
              if (result.success) {
                const normalized = result.data.map(normalizeImage);
                results[assetId] = sortByPriority(normalized);
              } else {
                results[assetId] = [];
              }
            } else {
              results[assetId] = [];
            }
          } catch {
            results[assetId] = [];
          }
        })
      );
      
      return results;
    },
    enabled: assetIds.length > 0,
    staleTime: 60000,
  });
}
