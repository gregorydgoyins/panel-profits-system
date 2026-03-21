export interface CoverCandidate {
  title: string;
  issueNumber: string;
  publisher: string;
  year: number;
  variant?: string;
  coverArtist?: string;
  writers?: string[];
  artists?: string[];
  editor?: string;
  imageUrl: string;
  sourceId: string;
  sourceUrl: string;
  pricingData?: PricingEntry[];
}

export interface PricingEntry {
  grade: string;
  price: number;
  source: string;
  salesVolume?: number;
  lastSaleDate?: string;
}

export interface SourceDefinition {
  id: string;
  name: string;
  type: string;
  baseUrl: string;
  enabled: boolean;
  priority: number;
  config: Record<string, any>;
}

export interface SourceHealthRecord {
  id: string;
  totalAttempts: number;
  totalSuccesses: number;
  totalFailures: number;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastError: string | null;
  avgLatencyMs: number;
  httpStatusCounts: Record<string, number>;
  degraded: boolean;
}

export interface IngestionResult {
  sourceId: string;
  coversAdded: number;
  pricesUpdated: number;
  errors: number;
  durationMs: number;
  details: Record<string, any>;
}

export interface VerificationResult {
  isRealCover: boolean;
  confidence: number;
  method: string;
  reason?: string;
}

export interface UploadResult {
  storagePath: string;
  checksum: string;
  sizeBytes: number;
  resolution?: string;
}

export interface CoverSource {
  definition: SourceDefinition;
  discover(batchSize: number, offset: number): Promise<CoverCandidate[]>;
  getName(): string;
}
