import type { PPCanonicalInstrument } from './pp_types';

export type { PPCanonicalInstrument };

export interface VendorAdapter {
  translateInstrument(rawVendorObject: unknown): PPCanonicalInstrument;
}
