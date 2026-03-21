import { EquitySubtype } from './types';

export type KeyIssueSignificance = 'MAJOR' | 'MINOR';

export interface KeyIssueClassification {
  significance: KeyIssueSignificance;
  canonSubtype: EquitySubtype;
  eventTypes: string[];
  description: string;
  valuationImpact: string;
}

export const KEY_ISSUE_MAJOR: KeyIssueClassification = {
  significance: 'MAJOR',
  canonSubtype: 'KEY_ISSUE_MAJOR',
  eventTypes: [
    'FIRST_APPEARANCE',
    'FIRST_SOLO_TITLE',
    'DEATH',
    'ORIGIN_STORY',
    'FIRST_COSTUME',
    'FIRST_VILLAIN',
    'FIRST_TEAM',
    'ICONIC_COVER',
    'CULTURAL_LANDMARK',
  ],
  description: 'Economically distinct instruments with high, sustained market premium. These events define the character/IP and create permanent price floors.',
  valuationImpact: 'HIGH — typically 5x-100x premium over standard issues in the series',
};

export const KEY_ISSUE_MINOR: KeyIssueClassification = {
  significance: 'MINOR',
  canonSubtype: 'KEY_ISSUE_MINOR',
  eventTypes: [
    'CAMEO_APPEARANCE',
    'COSTUME_CHANGE',
    'TEAM_ADDITION',
    'NEW_POWER',
    'STORY_ARC_START',
    'STORY_ARC_END',
    'SIGNIFICANT_BATTLE',
    'IDENTITY_REVEAL',
    'WEDDING',
    'RETIREMENT',
    'RETURN_FROM_DEATH',
    'TIMELINE_DIVERGENCE',
    'NEW_CREATIVE_TEAM',
  ],
  description: 'Significant events with moderate, sometimes volatile market premium. These create value bumps but may not sustain as permanently as major keys.',
  valuationImpact: 'MODERATE — typically 2x-10x premium over standard issues',
};

export interface KeyIssueDualTag {
  legacyIsKey: boolean;
  canonSubtype: EquitySubtype | null;
  migrationStatus: 'LEGACY_ONLY' | 'DUAL_TAGGED' | 'CANON_ONLY';
}

export function classifyKeyIssue(
  legacyIsKey: boolean,
  canonSubtype: EquitySubtype | null
): KeyIssueDualTag {
  if (legacyIsKey && canonSubtype) {
    return { legacyIsKey, canonSubtype, migrationStatus: 'DUAL_TAGGED' };
  }
  if (legacyIsKey && !canonSubtype) {
    return { legacyIsKey, canonSubtype: null, migrationStatus: 'LEGACY_ONLY' };
  }
  if (!legacyIsKey && canonSubtype) {
    return { legacyIsKey, canonSubtype, migrationStatus: 'CANON_ONLY' };
  }
  return { legacyIsKey: false, canonSubtype: null, migrationStatus: 'LEGACY_ONLY' };
}

export function isKeyIssueMajor(eventType: string): boolean {
  return KEY_ISSUE_MAJOR.eventTypes.includes(eventType);
}

export function isKeyIssueMinor(eventType: string): boolean {
  return KEY_ISSUE_MINOR.eventTypes.includes(eventType);
}

export function classifyKeyIssueEvent(eventType: string): EquitySubtype | null {
  if (isKeyIssueMajor(eventType)) return 'KEY_ISSUE_MAJOR';
  if (isKeyIssueMinor(eventType)) return 'KEY_ISSUE_MINOR';
  return null;
}

export const KEY_ISSUE_MIGRATION_NOTES = {
  rule: 'No automatic boolean → subtype conversion',
  reason: 'Reclassifying key issues is semantically destructive if done blindly. Once KEY_ISSUE_MAJOR, downstream valuation, scarcity, and exposure logic treat it differently forever.',
  approach: [
    '1. Introduce KEY_ISSUE_MAJOR and KEY_ISSUE_MINOR as first-class equity subtypes',
    '2. Allow temporary coexistence: is_key=true (legacy) + equity_subtype=KEY_ISSUE_* (canon)',
    '3. Migrate deliberately after exposure matrices exist and backtesting confirms no distortions',
  ],
} as const;
