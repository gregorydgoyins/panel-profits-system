import type { OriginEra, ProductionAge } from './era_definitions';

export type { OriginEra, ProductionAge };

export interface PPPriceObservation {
  condition_grade: string;
  observed_price_usd: number;
  observation_source: string;
}

export interface PPAuctionObservation extends PPPriceObservation {
  observation_type: 'event';
  observation_timestamp: Date;
  source_type: 'auction';
  auction_house: string;
  buyer_premium_included: boolean;
  lot_id?: string;
  sale_date?: string;
}

export interface PPCanonicalInstrument {
  external_instrument_id: string;
  publication_year: number;
  title: string;
  publisher: string;

  authoritative_sale_presence: boolean;
  raw_sale_count: number;
  transaction_count: number;
  observed_grade_count: number;

  price_observations: PPPriceObservation[];

  originEra?: OriginEra;
  productionAge: ProductionAge;
  structuralApproximation?: boolean;

  data_confidence_score?: number;
}
