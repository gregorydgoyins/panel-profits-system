import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export const PHASE_10_ENABLED = false;

console.log('[PHASE10] Foreign Universe Container engine loaded');
console.log(`[PHASE10] Status: ${PHASE_10_ENABLED ? 'ENABLED' : 'DISABLED'}`);
console.log('[PHASE10] Containers define physics, not characters.');

export type ValuePhysics = 
  | 'CREATOR_CENTRIC'     // Capital derives from authors first, characters second
  | 'CHARACTER_CENTRIC'   // Capital derives from character IP, typical superhero
  | 'WORLD_CENTRIC'       // Capital derives from world-building, settings
  | 'EVENT_CENTRIC';      // Capital derives from events, storylines

export type OriginDomain =
  | 'AMERICAN_SUPERHERO'  // Marvel/DC style
  | 'MANGA'               // Japanese serialized comics
  | 'EUROPEAN_BD'         // Franco-Belgian album tradition
  | 'INDIE'               // Independent creator-owned
  | 'FILM_FIRST'          // Adaptation from film/TV
  | 'WEBCOMIC'            // Digital-native
  | 'LITERATURE';         // Adapted from books/novels

export type RightsModel =
  | 'CREATOR_OWNED'       // Creator retains full rights
  | 'CORPORATE'           // Publisher/studio owns rights
  | 'MIXED'               // Shared ownership
  | 'EXPIRED';            // Public domain

export type ContainerScope = 
  | 'UNIVERSE'            // Valid: Defines physics for an entire universe
  | 'CHARACTER'           // INVALID: Individual character (Phase 11+)
  | 'TEAM'                // INVALID: Individual team (Phase 11+)
  | 'BRAND'               // INVALID: Brand/franchise (Phase 11+)
  | 'PUBLISHER';          // INVALID: Publisher-level (too broad)

export type ContainerStatus =
  | 'PROPOSED'            // Awaiting approval
  | 'ACTIVE'              // Full simulation enabled
  | 'OBSERVATION_ONLY'    // Can observe but not trade or modify
  | 'DORMANT'             // Temporarily inactive
  | 'COLLAPSED'           // Permanently terminated
  | 'SUNSET';             // Winding down

export interface IdentityBoundary {
  universeId: string;                    // Immutable identifier
  originDomain: OriginDomain;
  rightsModel: RightsModel;
  displayName: string;
  description: string;
}

export interface PhysicsDeclaration {
  dominantPhysics: ValuePhysics;         // Exactly one - no mixing at container level
  valuationNotes: string;                // How value accrues in this universe
}

export interface CapitalFormationRules {
  minComponentsPerExposure: number;      // Minimum canonical links required
  allowedComponentTypes: string[];       // e.g., ['ISSUE', 'VOLUME', 'CHAPTER']
  weightClosureTolerance: number;        // Max % that can be UNMODELED (0-20)
  artifactsExist: boolean;               // Whether artifacts are valid in this universe
  teamsFirstClass: boolean;              // Teams as first-class entities or emergent only
}

export interface VolatilityEnvelope {
  baseMin: number;                       // Minimum base volatility (0-100)
  baseMax: number;                       // Maximum base volatility (0-100)
  defaultBase: number;                   // Starting volatility for new assets
  volatilityMode: 'CONTINUOUS' | 'EPISODIC';  // Continuous trading or release-cycle based
  scarsAllowed: boolean;                 // Can assets be permanently scarred?
}

export interface GovernanceCompatibility {
  oracleAuthorityAccepted: boolean;      // Oracle can issue verdicts
  shieldVetoAccepted: boolean;           // Shield can block execution
  shockRequestSemanticsRespected: boolean; // SHOCK_REQUEST protocol honored
  phase7DecayHonored: boolean;           // Temporary modifiers decay properly
  phase9ScarsHonored: boolean;           // Permanent scars take effect
}

export interface ExitConditions {
  collapseConditions: string[];          // What causes permanent termination
  dormancyConditions: string[];          // What causes temporary suspension
  sunsetBehavior: {
    priceHandling: 'FREEZE' | 'DECAY_TO_ZERO' | 'ARCHIVE';
    dataRetention: 'PERMANENT' | 'ARCHIVE_ONLY' | 'PURGE_AFTER_YEARS';
    historyPreservation: boolean;
  };
}

export interface ForeignUniverseContainer {
  scope: ContainerScope;
  
  identity: IdentityBoundary;
  physics: PhysicsDeclaration;
  capitalFormation: CapitalFormationRules;
  volatility: VolatilityEnvelope;
  governance: GovernanceCompatibility;
  exitConditions: ExitConditions;
  
  metadata: {
    createdAt: Date;
    createdBy: string;
    status: ContainerStatus;
    notes: string;
  };
}

export interface ContainerValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  gate: 'ACCEPTED_ACTIVE' | 'ACCEPTED_OBSERVATION_ONLY' | 'REJECTED';
  reason?: string;
}

const VALIDATION_RULES = {
  volatility: {
    minBase: 0,
    maxBase: 100,
    maxDefault: 50,
    minRange: 10,
  },
  capital: {
    maxUnmodeledTolerance: 20,
    minComponents: 3,
  },
};

export function validateContainer(container: ForeignUniverseContainer): ContainerValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (container.scope !== 'UNIVERSE') {
    errors.push(`Invalid scope: ${container.scope}. Only UNIVERSE scope is valid at Phase 10. ${container.scope === 'CHARACTER' || container.scope === 'TEAM' ? 'Characters and teams are Phase 11+.' : 'Brands and publishers are not valid container scopes.'}`);
  }

  const { identity } = container;
  
  if (!identity.universeId || !identity.universeId.startsWith('FUC-')) {
    errors.push('Universe ID must start with FUC- prefix');
  }
  
  if (!identity.displayName || identity.displayName.length < 3) {
    errors.push('Display name must be at least 3 characters');
  }

  if (!identity.originDomain) {
    errors.push('Origin domain must be declared (no defaults allowed)');
  }

  if (!identity.rightsModel) {
    errors.push('Rights model must be declared (no defaults allowed)');
  }

  const { physics } = container;
  
  if (!physics.dominantPhysics) {
    errors.push('Dominant physics must be declared (exactly one required)');
  }

  const { capitalFormation } = container;
  
  if (capitalFormation.minComponentsPerExposure < VALIDATION_RULES.capital.minComponents) {
    errors.push(`Minimum components per exposure cannot be less than ${VALIDATION_RULES.capital.minComponents}`);
  }

  if (capitalFormation.weightClosureTolerance > VALIDATION_RULES.capital.maxUnmodeledTolerance) {
    errors.push(`Weight closure tolerance cannot exceed ${VALIDATION_RULES.capital.maxUnmodeledTolerance}% (UNMODELED_CANON_BUCKET limit)`);
  }

  if (!capitalFormation.allowedComponentTypes || capitalFormation.allowedComponentTypes.length === 0) {
    errors.push('At least one component type must be allowed');
  }

  const { volatility } = container;
  
  if (volatility.baseMin < VALIDATION_RULES.volatility.minBase) {
    errors.push(`Base volatility minimum cannot be negative: ${volatility.baseMin}`);
  }
  
  if (volatility.baseMax > VALIDATION_RULES.volatility.maxBase) {
    errors.push(`Base volatility maximum cannot exceed 100: ${volatility.baseMax}`);
  }
  
  if (volatility.baseMax - volatility.baseMin < VALIDATION_RULES.volatility.minRange) {
    errors.push(`Volatility range too narrow (min ${VALIDATION_RULES.volatility.minRange}): ${volatility.baseMax - volatility.baseMin}`);
  }
  
  if (volatility.defaultBase < volatility.baseMin || volatility.defaultBase > volatility.baseMax) {
    errors.push(`Default base (${volatility.defaultBase}) must be within min-max range (${volatility.baseMin}-${volatility.baseMax})`);
  }

  if (!volatility.scarsAllowed && volatility.baseMax > 50) {
    warnings.push('No scars allowed but high volatility cap - universe may hit ceiling without pressure release');
  }

  const { governance } = container;
  
  const governanceRejections = [];
  if (!governance.oracleAuthorityAccepted) governanceRejections.push('Oracle authority');
  if (!governance.shieldVetoAccepted) governanceRejections.push('Shield veto');
  if (!governance.shockRequestSemanticsRespected) governanceRejections.push('SHOCK_REQUEST semantics');
  if (!governance.phase7DecayHonored) governanceRejections.push('Phase 7 decay');
  if (container.volatility.scarsAllowed && !governance.phase9ScarsHonored) {
    errors.push('Scars are allowed but Phase 9 scars not honored - contradiction');
  }

  const isObservationOnly = governanceRejections.length > 0;
  
  if (isObservationOnly && errors.length === 0) {
    warnings.push(`Non-compliant governance: ${governanceRejections.join(', ')}. Container will be OBSERVATION ONLY.`);
  }

  const { exitConditions } = container;
  
  if (!exitConditions.collapseConditions || exitConditions.collapseConditions.length === 0) {
    errors.push('At least one collapse condition must be defined (nothing is immortal by default)');
  }

  if (!exitConditions.dormancyConditions || exitConditions.dormancyConditions.length === 0) {
    errors.push('At least one dormancy condition must be defined');
  }

  if (!exitConditions.sunsetBehavior) {
    errors.push('Sunset behavior must be defined');
  }

  const valid = errors.length === 0;
  
  let gate: 'ACCEPTED_ACTIVE' | 'ACCEPTED_OBSERVATION_ONLY' | 'REJECTED';
  let reason: string | undefined;
  
  if (!valid) {
    gate = 'REJECTED';
    reason = errors.join('; ');
  } else if (isObservationOnly) {
    gate = 'ACCEPTED_OBSERVATION_ONLY';
    reason = `Non-compliant governance: ${governanceRejections.join(', ')}. Prices may be shown. Nothing may move. Nothing may scar. Nothing may bridge.`;
  } else {
    gate = 'ACCEPTED_ACTIVE';
    reason = 'Full simulation enabled';
  }

  return { valid, errors, warnings, gate, reason };
}

export async function registerContainer(container: ForeignUniverseContainer): Promise<{
  success: boolean;
  result?: ContainerValidationResult;
  error?: string;
}> {
  if (!PHASE_10_ENABLED) {
    return {
      success: false,
      error: 'Phase 10 is disabled. Container registration blocked.',
    };
  }

  const validation = validateContainer(container);
  
  if (validation.gate === 'REJECTED') {
    return {
      success: false,
      result: validation,
      error: `Container validation failed: ${validation.errors.join('; ')}`,
    };
  }

  console.log(`[PHASE10] Container ${container.identity.universeId} validated: ${validation.gate}`);
  if (validation.reason) {
    console.log(`[PHASE10] Reason: ${validation.reason}`);
  }

  return {
    success: true,
    result: validation,
  };
}

export function logContainerSpec(container: ForeignUniverseContainer, result: ContainerValidationResult): void {
  console.log('\n' + '═'.repeat(70));
  console.log(`CONTAINER: ${container.identity.displayName} (${container.identity.universeId})`);
  console.log('═'.repeat(70));
  
  console.log('\n[SCOPE]');
  console.log(`  Type: ${container.scope}`);
  console.log(`  Valid: ${container.scope === 'UNIVERSE' ? '✓ UNIVERSE' : '✗ NOT A UNIVERSE'}`);
  
  console.log('\n[IDENTITY BOUNDARY]');
  console.log(`  Universe ID: ${container.identity.universeId}`);
  console.log(`  Origin Domain: ${container.identity.originDomain}`);
  console.log(`  Rights Model: ${container.identity.rightsModel}`);
  console.log(`  Description: ${container.identity.description}`);
  
  console.log('\n[PHYSICS DECLARATION]');
  console.log(`  Dominant Physics: ${container.physics.dominantPhysics}`);
  console.log(`  Valuation Notes: ${container.physics.valuationNotes}`);
  
  console.log('\n[CAPITAL FORMATION RULES]');
  console.log(`  Min Components: ${container.capitalFormation.minComponentsPerExposure}`);
  console.log(`  Allowed Types: ${container.capitalFormation.allowedComponentTypes.join(', ')}`);
  console.log(`  Weight Closure Tolerance: ${container.capitalFormation.weightClosureTolerance}%`);
  console.log(`  Artifacts Exist: ${container.capitalFormation.artifactsExist}`);
  console.log(`  Teams First-Class: ${container.capitalFormation.teamsFirstClass}`);
  
  console.log('\n[VOLATILITY ENVELOPE]');
  console.log(`  Base Range: ${container.volatility.baseMin}% - ${container.volatility.baseMax}%`);
  console.log(`  Default Base: ${container.volatility.defaultBase}%`);
  console.log(`  Mode: ${container.volatility.volatilityMode}`);
  console.log(`  Scars Allowed: ${container.volatility.scarsAllowed}`);
  
  console.log('\n[GOVERNANCE COMPATIBILITY]');
  console.log(`  Oracle Authority: ${container.governance.oracleAuthorityAccepted ? '✓ ACCEPTED' : '✗ REJECTED'}`);
  console.log(`  Shield Veto: ${container.governance.shieldVetoAccepted ? '✓ ACCEPTED' : '✗ REJECTED'}`);
  console.log(`  SHOCK_REQUEST Semantics: ${container.governance.shockRequestSemanticsRespected ? '✓ RESPECTED' : '✗ REJECTED'}`);
  console.log(`  Phase 7 Decay: ${container.governance.phase7DecayHonored ? '✓ HONORED' : '✗ REJECTED'}`);
  console.log(`  Phase 9 Scars: ${container.governance.phase9ScarsHonored ? '✓ HONORED' : '✗ REJECTED'}`);
  
  console.log('\n[EXIT CONDITIONS]');
  console.log(`  Collapse Conditions:`);
  container.exitConditions.collapseConditions.forEach(c => console.log(`    - ${c}`));
  console.log(`  Dormancy Conditions:`);
  container.exitConditions.dormancyConditions.forEach(d => console.log(`    - ${d}`));
  console.log(`  Sunset Behavior:`);
  console.log(`    Price Handling: ${container.exitConditions.sunsetBehavior.priceHandling}`);
  console.log(`    Data Retention: ${container.exitConditions.sunsetBehavior.dataRetention}`);
  console.log(`    History Preserved: ${container.exitConditions.sunsetBehavior.historyPreservation}`);
  
  console.log('\n[VALIDATION RESULT]');
  console.log(`  Gate: ${result.gate}`);
  console.log(`  Valid: ${result.valid}`);
  if (result.reason) {
    console.log(`  Reason: ${result.reason}`);
  }
  
  if (result.errors.length > 0) {
    console.log(`  Errors:`);
    result.errors.forEach(e => console.log(`    ✗ ${e}`));
  }
  
  if (result.warnings.length > 0) {
    console.log(`  Warnings:`);
    result.warnings.forEach(w => console.log(`    ⚠ ${w}`));
  }
  
  console.log('\n' + '═'.repeat(70));
}
