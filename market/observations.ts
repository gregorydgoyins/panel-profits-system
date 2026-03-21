import type { PPPriceObservation, PPAuctionObservation } from '../canonical/pp_types';

export interface PPObservationRecord {
  variant_id: string;
  condition_grade: string;
  observed_price_usd: number;
  observation_source: string;
  observed_at: Date;
}

export interface PPAuctionObservationRecord {
  variant_id: string | null;
  condition_grade: string;
  condition_type: 'authoritative' | 'raw';
  grade_authority: 'CGC' | 'CBCS' | null;
  restoration_flag: boolean;
  observed_price_usd: number;
  observation_type: 'event';
  observation_source: string;
  source_type: 'auction';
  auction_house: string;
  buyer_premium_included: boolean;
  lot_id: string | null;
  sale_date: string | null;
  title: string | null;
  publication_year: number | null;
  external_instrument_id: string | null;
  cohort_tag: string | null;
  observed_at: Date;
}

export function normalizeObservation(
  variantId: string,
  obs: PPPriceObservation,
  observedAt?: Date,
): PPObservationRecord {
  return {
    variant_id:           variantId,
    condition_grade:      obs.condition_grade,
    observed_price_usd:   obs.observed_price_usd,
    observation_source:   obs.observation_source,
    observed_at:          observedAt ?? new Date(),
  };
}

export function normalizeAuctionObservation(
  obs: PPAuctionObservation,
  opts: {
    condition_type?: 'authoritative' | 'raw';
    grade_authority?: 'CGC' | 'CBCS' | null;
    restoration_flag?: boolean;
    title?: string;
    publication_year?: number;
    external_instrument_id?: string;
    cohort_tag?: string;
    variant_id?: string | null;
  } = {},
): PPAuctionObservationRecord {
  return {
    variant_id:             opts.variant_id ?? null,
    condition_grade:        obs.condition_grade,
    condition_type:         opts.condition_type ?? 'authoritative',
    grade_authority:        opts.grade_authority ?? null,
    restoration_flag:       opts.restoration_flag ?? false,
    observed_price_usd:     obs.observed_price_usd,
    observation_type:       'event',
    observation_source:     obs.observation_source,
    source_type:            'auction',
    auction_house:          obs.auction_house,
    buyer_premium_included: obs.buyer_premium_included,
    lot_id:                 obs.lot_id ?? null,
    sale_date:              obs.sale_date ?? null,
    title:                  opts.title ?? null,
    publication_year:       opts.publication_year ?? null,
    external_instrument_id: opts.external_instrument_id ?? null,
    cohort_tag:             opts.cohort_tag ?? null,
    observed_at:            obs.observation_timestamp,
  };
}
