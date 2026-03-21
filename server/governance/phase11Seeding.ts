import { 
  ForeignUniverseContainer, 
  validateContainer,
  ContainerStatus 
} from './foreignUniverseContainer';

export const PHASE_11_ENABLED = false;

console.log('[PHASE11] Foreign Universe Seeding engine loaded');
console.log(`[PHASE11] Status: ${PHASE_11_ENABLED ? 'ENABLED' : 'DISABLED'}`);
console.log('[PHASE11] Life begins with authors, not icons.');

export type CatalogComponentType = 
  | 'ISSUE'
  | 'TRADE'
  | 'HARDCOVER'
  | 'OMNIBUS'
  | 'ORIGINAL_ART';

export type ScopeLockViolation =
  | 'CHARACTER'
  | 'TEAM'
  | 'LOCATION'
  | 'CROSS_UNIVERSE_REFERENCE'
  | 'BRIDGE'
  | 'CHARACTER_ARTIFACT'
  | 'EXTERNAL_EVENT';

export interface CatalogComponent {
  id: string;
  type: CatalogComponentType;
  title: string;
  weight: number;
  rationale: string;
  canonicalReference?: string;
}

export interface CreatorExposure {
  id: string;
  universeId: string;
  creatorName: string;
  displayName: string;
  components: CatalogComponent[];
  totalWeight: number;
  baseVolatility: number;
  status: 'PROPOSED' | 'CAPITALIZED' | 'SCARRED' | 'DORMANT';
  metadata: {
    createdAt: Date;
    phase: 11;
    notes: string;
  };
}

export interface Phase11State {
  universeId: string;
  creators: CreatorExposure[];
  volatilityCycleExecuted: boolean;
  volatilityCycleDecayed: boolean;
  scarApplied: boolean;
  scarredCreatorId?: string;
  scopeViolations: ScopeLockViolation[];
  status: 'IN_PROGRESS' | 'PASSED' | 'FAILED';
  failureReason?: string;
}

export interface SeedValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  scopeViolations: ScopeLockViolation[];
}

const SCOPE_LOCK_PATTERNS = {
  characterIndicators: [
    /protagonist/i, /hero/i, /villain/i, /sidekick/i,
    /character name/i, /powers/i, /abilities/i,
    /costume/i, /secret identity/i, /alter ego/i
  ],
  teamIndicators: [
    /team/i, /squad/i, /league/i, /alliance/i,
    /group of heroes/i, /superhero team/i
  ],
  locationIndicators: [
    /city of/i, /planet of/i, /dimension of/i,
    /headquarters/i, /base of operations/i
  ],
  crossReferenceIndicators: [
    /marvel/i, /dc comics/i, /spider-man/i, /batman/i,
    /crossover/i, /multiverse/i, /earth-\d+/i
  ],
  bridgeIndicators: [
    /bridge to/i, /connection to/i, /linked to/i,
    /cross-universe/i, /interdimensional/i, /shared universe/i
  ],
  characterArtifactIndicators: [
    /character's weapon/i, /signature item/i, /iconic artifact/i,
    /worn by/i, /wielded by/i, /belongs to/i
  ],
  externalEventIndicators: [
    /crisis event/i, /company event/i, /publisher event/i,
    /line-wide/i, /universe-wide event/i
  ]
};

function detectScopeViolations(text: string): ScopeLockViolation[] {
  const violations: ScopeLockViolation[] = [];
  
  for (const pattern of SCOPE_LOCK_PATTERNS.characterIndicators) {
    if (pattern.test(text)) {
      violations.push('CHARACTER');
      break;
    }
  }
  
  for (const pattern of SCOPE_LOCK_PATTERNS.teamIndicators) {
    if (pattern.test(text)) {
      violations.push('TEAM');
      break;
    }
  }
  
  for (const pattern of SCOPE_LOCK_PATTERNS.locationIndicators) {
    if (pattern.test(text)) {
      violations.push('LOCATION');
      break;
    }
  }
  
  for (const pattern of SCOPE_LOCK_PATTERNS.crossReferenceIndicators) {
    if (pattern.test(text)) {
      violations.push('CROSS_UNIVERSE_REFERENCE');
      break;
    }
  }
  
  for (const pattern of SCOPE_LOCK_PATTERNS.bridgeIndicators) {
    if (pattern.test(text)) {
      violations.push('BRIDGE');
      break;
    }
  }
  
  for (const pattern of SCOPE_LOCK_PATTERNS.characterArtifactIndicators) {
    if (pattern.test(text)) {
      violations.push('CHARACTER_ARTIFACT');
      break;
    }
  }
  
  for (const pattern of SCOPE_LOCK_PATTERNS.externalEventIndicators) {
    if (pattern.test(text)) {
      violations.push('EXTERNAL_EVENT');
      break;
    }
  }
  
  return [...new Set(violations)];
}

export function validateCreatorExposure(creator: CreatorExposure): SeedValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const scopeViolations: ScopeLockViolation[] = [];

  if (creator.components.length < 5) {
    errors.push(`Creator ${creator.creatorName} has ${creator.components.length} components, minimum 5 required`);
  }

  const totalWeight = creator.components.reduce((sum, c) => sum + c.weight, 0);
  if (totalWeight < 0.98 || totalWeight > 1.02) {
    errors.push(`Creator ${creator.creatorName} weight closure: ${totalWeight.toFixed(4)} (must be 0.98-1.02)`);
  }

  for (const component of creator.components) {
    if (!component.rationale || component.rationale.length < 10) {
      errors.push(`Component ${component.id} missing rationale (minimum 10 chars)`);
    }

    const validTypes: CatalogComponentType[] = ['ISSUE', 'TRADE', 'HARDCOVER', 'OMNIBUS', 'ORIGINAL_ART'];
    if (!validTypes.includes(component.type)) {
      errors.push(`Component ${component.id} has invalid type: ${component.type}`);
    }

    const componentViolations = detectScopeViolations(
      `${component.title} ${component.rationale}`
    );
    scopeViolations.push(...componentViolations);
  }

  const creatorTextViolations = detectScopeViolations(
    `${creator.creatorName} ${creator.displayName} ${creator.metadata.notes}`
  );
  scopeViolations.push(...creatorTextViolations);

  const uniqueViolations = [...new Set(scopeViolations)];
  if (uniqueViolations.length > 0) {
    errors.push(`Scope lock violations detected: ${uniqueViolations.join(', ')}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    scopeViolations: uniqueViolations
  };
}

export function validatePhase11State(state: Phase11State, container: ForeignUniverseContainer): {
  passed: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (state.creators.length < 3 || state.creators.length > 5) {
    errors.push(`Must have 3-5 creators, found ${state.creators.length}`);
  }

  const capitalizedCount = state.creators.filter(c => 
    c.status === 'CAPITALIZED' || c.status === 'SCARRED'
  ).length;
  if (capitalizedCount < state.creators.length) {
    errors.push(`Not all creators CAPITALIZED: ${capitalizedCount}/${state.creators.length}`);
  }

  for (const creator of state.creators) {
    const validation = validateCreatorExposure(creator);
    errors.push(...validation.errors);
    warnings.push(...validation.warnings);
    state.scopeViolations.push(...validation.scopeViolations);
  }

  if (state.scopeViolations.length > 0) {
    errors.push(`Scope lock violations prevent Phase 11 completion`);
  }

  if (!state.volatilityCycleExecuted) {
    errors.push('Volatility cycle not executed');
  }
  
  if (state.volatilityCycleExecuted && !state.volatilityCycleDecayed) {
    errors.push('Volatility cycle executed but not fully decayed');
  }

  if (container.volatility.scarsAllowed && !state.scarApplied) {
    errors.push('Scars are allowed but none applied - pain is not optional');
  }
  
  if (state.scarApplied && !state.scarredCreatorId) {
    errors.push('Scar applied but no creator ID recorded');
  }

  const creatorIds = state.creators.map(c => c.id);
  const uniqueIds = new Set(creatorIds);
  if (uniqueIds.size !== creatorIds.length) {
    errors.push('Duplicate creator IDs detected');
  }

  return {
    passed: errors.length === 0,
    errors,
    warnings
  };
}

export function initializePhase11(universeId: string): Phase11State {
  return {
    universeId,
    creators: [],
    volatilityCycleExecuted: false,
    volatilityCycleDecayed: false,
    scarApplied: false,
    scopeViolations: [],
    status: 'IN_PROGRESS'
  };
}

let TEST_MODE = false;

export function enableTestMode(): void {
  TEST_MODE = true;
  console.log('[PHASE11] TEST MODE ENABLED - bypassing phase toggle for testing');
}

export function disableTestMode(): void {
  TEST_MODE = false;
}

export function seedCreator(
  state: Phase11State,
  creator: CreatorExposure
): { success: boolean; error?: string } {
  if (!PHASE_11_ENABLED && !TEST_MODE) {
    return { success: false, error: 'Phase 11 is disabled' };
  }

  if (state.creators.length >= 5) {
    return { success: false, error: 'Maximum 5 creators reached' };
  }

  const validation = validateCreatorExposure(creator);
  if (!validation.valid) {
    return { success: false, error: validation.errors.join('; ') };
  }

  creator.status = 'CAPITALIZED';
  state.creators.push(creator);
  
  console.log(`[PHASE11] Creator seeded: ${creator.creatorName} (${creator.components.length} components)`);
  
  return { success: true };
}

export function executeVolatilityCycle(
  state: Phase11State,
  container: ForeignUniverseContainer,
  triggerEvent: string
): { success: boolean; magnitude: number; error?: string } {
  if (state.volatilityCycleExecuted) {
    return { success: false, magnitude: 0, error: 'Volatility cycle already executed - no stacking allowed' };
  }

  const { volatility } = container;
  const magnitude = volatility.defaultBase * (0.8 + Math.random() * 0.4);
  
  if (magnitude < volatility.baseMin || magnitude > volatility.baseMax) {
    return { 
      success: false, 
      magnitude: 0, 
      error: `Magnitude ${magnitude.toFixed(2)} outside envelope (${volatility.baseMin}-${volatility.baseMax})` 
    };
  }

  state.volatilityCycleExecuted = true;
  
  console.log(`[PHASE11] Volatility cycle triggered: ${triggerEvent}`);
  console.log(`[PHASE11] Magnitude: ${magnitude.toFixed(2)}% (envelope: ${volatility.baseMin}-${volatility.baseMax})`);
  console.log(`[PHASE11] Mode: ${volatility.volatilityMode}`);
  
  return { success: true, magnitude };
}

export function decayVolatilityCycle(state: Phase11State): { success: boolean; error?: string } {
  if (!state.volatilityCycleExecuted) {
    return { success: false, error: 'Cannot decay - no volatility cycle executed' };
  }
  
  if (state.volatilityCycleDecayed) {
    return { success: false, error: 'Volatility cycle already decayed' };
  }

  state.volatilityCycleDecayed = true;
  
  console.log(`[PHASE11] Volatility cycle fully decayed to zero`);
  console.log(`[PHASE11] Motion proven without addiction`);
  
  return { success: true };
}

export function applyScar(
  state: Phase11State,
  creatorId: string,
  scarType: 'RIGHTS_DILUTION' | 'PUBLISHER_COLLAPSE' | 'CREATIVE_PARTNER_EXIT',
  compression: number
): { success: boolean; error?: string } {
  if (state.scarApplied) {
    return { success: false, error: 'Exactly one scar allowed in Phase 11 - already applied' };
  }

  const creator = state.creators.find(c => c.id === creatorId);
  if (!creator) {
    return { success: false, error: `Creator ${creatorId} not found` };
  }

  if (creator.status !== 'CAPITALIZED') {
    return { success: false, error: `Creator ${creatorId} must be CAPITALIZED to receive scar` };
  }

  if (compression < 0.05 || compression > 0.50) {
    return { success: false, error: `Compression ${compression} outside valid range (0.05-0.50)` };
  }

  const originalVolatility = creator.baseVolatility;
  const scarredVolatility = originalVolatility * (1 - compression);
  
  creator.status = 'SCARRED';
  creator.baseVolatility = scarredVolatility;
  
  state.scarApplied = true;
  state.scarredCreatorId = creatorId;
  
  console.log(`[PHASE11] SCAR APPLIED to ${creator.creatorName}`);
  console.log(`[PHASE11] Type: ${scarType}`);
  console.log(`[PHASE11] Compression: -${(compression * 100).toFixed(1)}%`);
  console.log(`[PHASE11] Volatility: ${originalVolatility.toFixed(2)}% → ${scarredVolatility.toFixed(2)}%`);
  console.log(`[PHASE11] This is permanent. It will never heal.`);
  
  return { success: true };
}

export function finalizePhase11(
  state: Phase11State,
  container: ForeignUniverseContainer
): { passed: boolean; report: string[] } {
  const validation = validatePhase11State(state, container);
  
  const report: string[] = [];
  report.push('═'.repeat(60));
  report.push('PHASE 11 FINALIZATION');
  report.push('═'.repeat(60));
  report.push('');
  report.push(`Universe: ${state.universeId}`);
  report.push(`Creators seeded: ${state.creators.length}`);
  report.push(`Capitalized: ${state.creators.filter(c => c.status === 'CAPITALIZED' || c.status === 'SCARRED').length}`);
  report.push(`Scarred: ${state.creators.filter(c => c.status === 'SCARRED').length}`);
  report.push('');
  report.push('[SCOPE LOCK]');
  report.push(`  Characters: ✗ FORBIDDEN`);
  report.push(`  Teams: ✗ FORBIDDEN`);
  report.push(`  Locations: ✗ FORBIDDEN`);
  report.push(`  Cross-references: ✗ FORBIDDEN`);
  report.push(`  Violations found: ${state.scopeViolations.length}`);
  report.push('');
  report.push('[VOLATILITY]');
  report.push(`  Cycle executed: ${state.volatilityCycleExecuted ? '✓' : '✗'}`);
  report.push(`  Cycle decayed: ${state.volatilityCycleDecayed ? '✓' : '✗'}`);
  report.push('');
  report.push('[SCAR PROOF]');
  report.push(`  Scar applied: ${state.scarApplied ? '✓' : '✗'}`);
  report.push(`  Scarred creator: ${state.scarredCreatorId || 'none'}`);
  report.push('');
  
  if (validation.passed) {
    state.status = 'PASSED';
    report.push('[RESULT] ✓ PHASE 11 PASSED');
    report.push('');
    report.push('The universe is alive.');
    report.push('Creator-centric economics proven.');
    report.push('Impermanence demonstrated.');
    report.push('Ready for Phase 12: Character Emergence.');
  } else {
    state.status = 'FAILED';
    state.failureReason = validation.errors.join('; ');
    report.push('[RESULT] ✗ PHASE 11 FAILED');
    report.push('');
    report.push('Errors:');
    for (const error of validation.errors) {
      report.push(`  ✗ ${error}`);
    }
  }
  
  report.push('');
  report.push('═'.repeat(60));
  
  return { passed: validation.passed, report };
}

export function logCreatorSeed(creator: CreatorExposure): void {
  console.log('\n' + '─'.repeat(50));
  console.log(`CREATOR: ${creator.displayName}`);
  console.log('─'.repeat(50));
  console.log(`  ID: ${creator.id}`);
  console.log(`  Universe: ${creator.universeId}`);
  console.log(`  Status: ${creator.status}`);
  console.log(`  Base Volatility: ${creator.baseVolatility}%`);
  console.log(`  Components: ${creator.components.length}`);
  console.log(`  Total Weight: ${creator.totalWeight.toFixed(4)}`);
  console.log('');
  console.log('  [CATALOG]');
  for (const comp of creator.components) {
    console.log(`    ${comp.type}: ${comp.title}`);
    console.log(`      Weight: ${(comp.weight * 100).toFixed(2)}%`);
    console.log(`      Rationale: ${comp.rationale}`);
  }
  console.log('─'.repeat(50));
}
