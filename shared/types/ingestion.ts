export interface PriceChartingProduct {
  "product-name": string;
  "console-name": string;
  id: string;
  "loose-price": number;
  "cib-price": number;
  "new-price": number;
  "graded-price": number;
  "manual-only-price": number;
  "bgs-10-price": number;
  "sales-volume": number;
  "condition-17-price"?: number;
  "condition-18-price"?: number;
  "condition-19-price"?: number;
  "condition-20-price"?: number;
  "condition-21-price"?: number;
  "release-date"?: string;
  status?: string;
}

export interface PriceChartingSearchResponse {
  status: string;
  products: PriceChartingProduct[];
}

export interface GradePricePair {
  grade: string;
  priceCents: number;
}

export interface GradeLattice {
  variantId: string;
  priceChartingId: string;
  grades: GradePricePair[];
  isPriceable: boolean;
}

export interface IngestionCandidate {
  workSlug: string;
  issueNumber: string;
  variantKey: string;
  productName: string;
  priceChartingId: string;
  grades: GradePricePair[];
}

export interface ShieldVerdict {
  accepted: boolean;
  reason: string;
  candidate: IngestionCandidate;
}

export interface HammerCommit {
  variantId: string;
  gradesCommitted: number;
  priceChartingId: string;
}

export interface SourceHealthSnapshot {
  sourceId: string;
  successRate: number;
  avgLatencyMs: number;
  isHealthy: boolean;
}

export interface SaleRecordCandidate {
  variantId: string;
  grade: string;
  certNumber?: string;
  priceCents: number;
  soldAt: Date;
  venue: 'EBAY' | 'HERITAGE';
  sourceUrl: string;
  imageUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  confidenceScore?: number;
}

export interface SaleShieldVerdict {
  accepted: boolean;
  reason: string;
  candidate: SaleRecordCandidate;
}

export interface SaleCommit {
  saleId: string;
  variantId: string;
  grade: string;
  priceCents: number;
}
