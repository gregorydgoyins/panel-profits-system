import {
  ASSET_LAYERS,
  EQUITY_SUBTYPES,
  COMPOSITE_TYPES,
  INDEX_TYPES,
  DEBT_TYPES,
  DERIVATIVE_TYPES,
  SWAP_TYPES,
  AssetLayer,
  EquitySubtype,
  CompositeType,
  IndexType,
  DebtType,
  DerivativeType,
  SwapType,
} from './types';

export interface SeedAssetType {
  layer: AssetLayer;
  typeCode: string;
  displayName: string;
  description: string;
}

export const SEED_EQUITY_SUBTYPES: Array<{ code: EquitySubtype; displayName: string; description: string }> = [
  { code: 'KEY_ISSUE_MAJOR', displayName: 'Key Issue (Major)', description: 'First appearance, death, origin story — economically distinct, high value impact' },
  { code: 'KEY_ISSUE_MINOR', displayName: 'Key Issue (Minor)', description: 'Significant cameo, costume change, team addition — moderate value impact' },
  { code: 'VARIANT', displayName: 'Variant Cover', description: 'All variant types: foil, sketch, virgin, incentive, store exclusive, standard' },
  { code: 'FOREIGN_EDITION', displayName: 'Foreign Edition', description: 'Non-US printings of US comics (UK, Canadian, Australian price variants, etc.)' },
  { code: 'ERROR_PRINT', displayName: 'Error Print', description: 'Manufacturing defects: double covers, inverted pages, missing colors, wrong stock' },
  { code: 'LIMITED_EDITION', displayName: 'Limited Edition', description: 'Intentionally limited print runs with documented numbers' },
  { code: 'ORIGINAL_ART', displayName: 'Original Art', description: 'Original interior page artwork from the issue' },
  { code: 'COVER_ART', displayName: 'Cover Art', description: 'Original cover artwork for the issue' },
  { code: 'PEDIGREE', displayName: 'Pedigree', description: 'From a recognized collection (Mile High, Church, Edgar, Windy City, etc.)' },
  { code: 'CONVENTION_EXCLUSIVE', displayName: 'Convention Exclusive', description: 'Exclusive to a specific convention (SDCC, NYCC, etc.)' },
  { code: 'PROOF', displayName: 'Proof', description: 'Pre-production proof copy, usually unfinished or marked' },
  { code: 'ASHCAN', displayName: 'Ashcan', description: 'Miniature or preview version produced for trademark/copyright purposes' },
  { code: 'TREASURY', displayName: 'Treasury Edition', description: 'Oversized reprints (10x13" format)' },
  { code: 'MAGAZINE', displayName: 'Magazine', description: 'Magazine-format publications (Savage Sword of Conan, Epic, etc.)' },
  { code: 'DIGEST', displayName: 'Digest', description: 'Digest-size reprints (5.5x7.5" format, Archie digests, etc.)' },
  { code: 'ANIMATION_CEL', displayName: 'Animation Cel', description: 'Original animation cels used in TV/film production' },
  { code: 'PRINTING_PLATE', displayName: 'Printing Plate', description: 'Actual printing plates used in comic production' },
  { code: 'COMMISSION', displayName: 'Commissioned Art', description: 'Art commissioned directly from creators, not part of published issues' },
];

export const SEED_COMPOSITE_TYPES: Array<{ code: CompositeType; displayName: string; description: string }> = [
  { code: 'CHARACTER', displayName: 'Character Exposure', description: 'Hero/character-based basket (Superman, Spider-Man)' },
  { code: 'VILLAIN', displayName: 'Villain Exposure', description: 'Villain-based basket (Lex Luthor, Joker, Magneto)' },
  { code: 'TEAM', displayName: 'Team Exposure', description: 'Team-based basket (X-Men, Avengers, Justice League)' },
  { code: 'LOCATION', displayName: 'Location Exposure', description: 'City/location-based basket (Metropolis, Gotham)' },
  { code: 'STRONGHOLD', displayName: 'Stronghold Exposure', description: 'Iconic base/lair (Batcave, Fortress of Solitude)' },
  { code: 'ARTIFACT', displayName: 'Artifact Exposure', description: 'Narrative object basket (Infinity Stones, Kryptonian tech)' },
  { code: 'FRANCHISE', displayName: 'Franchise Exposure', description: 'Publisher franchise basket (DC Universe, Marvel 616)' },
  { code: 'UNIVERSE', displayName: 'Universe Exposure', description: 'Entire fictional universe (Marvel multiverse, DC multiverse)' },
  { code: 'STORY_ARC', displayName: 'Story Arc Composite', description: 'Specific story arc basket (Death of Superman, Dark Phoenix)' },
  { code: 'EVENT', displayName: 'Event Composite', description: 'Cross-title event basket (Crisis on Infinite Earths, Secret Wars)' },
  { code: 'PEDIGREE', displayName: 'Pedigree Composite', description: 'Collection-based basket (Mile High, Edgar Church)' },
  { code: 'ROGUES_GALLERY', displayName: 'Rogues Gallery Composite', description: 'Villain group basket (Batman rogues, Spider-Man rogues)' },
];

export const SEED_INDEX_TYPES: Array<{ code: IndexType; displayName: string; description: string }> = [
  { code: 'CENSUS_POPULATION', displayName: 'Census Population Index', description: 'Tracks certified population counts by grade/company' },
  { code: 'SPECULATION_HEAT', displayName: 'Speculation Heat Index', description: 'Measures speculative activity and momentum' },
  { code: 'MOVIE_IMPACT', displayName: 'Movie Impact Index', description: 'Tracks price impact from film/TV announcements' },
  { code: 'AUCTION_TRENDS', displayName: 'Auction Trends Index', description: 'Aggregate auction price movement tracking' },
  { code: 'GRADING_VOLUME', displayName: 'Grading Volume Index', description: 'Tracks submission volumes across grading companies' },
  { code: 'CONVENTION_SALES', displayName: 'Convention Sales Index', description: 'Tracks convention sales activity and pricing' },
  { code: 'VOLATILITY', displayName: 'Volatility Index', description: 'Measures price volatility across asset classes' },
];

export const SEED_DEBT_TYPES: Array<{ code: DebtType; displayName: string; description: string }> = [
  { code: 'PUBLISHER_BOND', displayName: 'Publisher Bond', description: 'Backed by aggregate publisher equity performance + licensing revenue' },
  { code: 'MUNICIPAL_BOND', displayName: 'Municipal Bond', description: 'Backed by city/IP narrative activity density + persistence' },
  { code: 'JUNK_BOND', displayName: 'Junk Bond', description: 'Volatile or declining IP cluster debt instrument' },
  { code: 'ROYALTY_NOTE', displayName: 'Royalty Note', description: 'Claim on creator/IP royalty streams' },
  { code: 'ADAPTATION_NOTE', displayName: 'Adaptation Revenue Note', description: 'Claim on film/TV/game adaptation revenue streams' },
  { code: 'LICENSING_NOTE', displayName: 'Licensing Note', description: 'Claim on merchandise/licensing revenue' },
];

export const SEED_DERIVATIVE_TYPES: Array<{ code: DerivativeType; displayName: string; description: string }> = [
  { code: 'CALL', displayName: 'Call Option', description: 'Right to buy at strike price' },
  { code: 'PUT', displayName: 'Put Option', description: 'Right to sell at strike price' },
  { code: 'FUTURE', displayName: 'Future', description: 'Obligation to buy/sell at future date' },
  { code: 'FORWARD', displayName: 'Forward', description: 'Customized future contract' },
  { code: 'MOVIE_FUTURE', displayName: 'Movie Future', description: 'Future on IP adaptation announcement impact' },
  { code: 'KEY_ISSUE_FUTURE', displayName: 'Key Issue Future', description: 'Future on key issue price movement' },
  { code: 'CENSUS_OPTION', displayName: 'Census Option', description: 'Option on census population changes' },
];

export const SEED_SWAP_TYPES: Array<{ code: SwapType; displayName: string; description: string }> = [
  { code: 'CREDIT_DEFAULT_SWAP', displayName: 'Credit Default Swap', description: 'Insurance on debt instrument default' },
  { code: 'GRADE_UPGRADE_SWAP', displayName: 'Grade Upgrade Swap', description: 'Exchange exposure on grade changes' },
  { code: 'VOLATILITY_SWAP', displayName: 'Volatility Swap', description: 'Exchange on realized vs implied volatility' },
  { code: 'STRUCTURED_NOTE', displayName: 'Structured Note', description: 'Complex instrument combining multiple layers' },
];

export function getAllSeedTypes(): SeedAssetType[] {
  const result: SeedAssetType[] = [];

  result.push({
    layer: 'L0_PRIMARY_EQUITY',
    typeCode: 'COMIC_ISSUE',
    displayName: 'Comic Issue',
    description: 'Single comic issue — the atomic unit of the entire system',
  });

  for (const sub of SEED_EQUITY_SUBTYPES) {
    result.push({
      layer: 'L1_EQUITY_SUBTYPE',
      typeCode: sub.code,
      displayName: sub.displayName,
      description: sub.description,
    });
  }

  for (const comp of SEED_COMPOSITE_TYPES) {
    result.push({
      layer: 'L2_COMPOSITE',
      typeCode: comp.code,
      displayName: comp.displayName,
      description: comp.description,
    });
  }

  result.push(
    { layer: 'L3_FUND', typeCode: 'FUND', displayName: 'Fund', description: 'Holds composites or equities — does not define value' },
    { layer: 'L3_FUND', typeCode: 'ETF', displayName: 'ETF', description: 'Exchange-traded fund wrapping composites' },
    { layer: 'L3_FUND', typeCode: 'BASKET', displayName: 'Basket', description: 'Custom basket of assets' },
  );

  for (const idx of SEED_INDEX_TYPES) {
    result.push({
      layer: 'L4_INDEX',
      typeCode: idx.code,
      displayName: idx.displayName,
      description: idx.description,
    });
  }

  for (const debt of SEED_DEBT_TYPES) {
    result.push({
      layer: 'L5_DEBT',
      typeCode: debt.code,
      displayName: debt.displayName,
      description: debt.description,
    });
  }

  for (const deriv of SEED_DERIVATIVE_TYPES) {
    result.push({
      layer: 'L6_DERIVATIVE',
      typeCode: deriv.code,
      displayName: deriv.displayName,
      description: deriv.description,
    });
  }

  for (const swap of SEED_SWAP_TYPES) {
    result.push({
      layer: 'L7_SWAP',
      typeCode: swap.code,
      displayName: swap.displayName,
      description: swap.description,
    });
  }

  return result;
}
