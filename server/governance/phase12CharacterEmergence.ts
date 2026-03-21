/**
 * PHASE 12: CHARACTER EMERGENCE
 * 
 * Philosophy: Characters condense out of creator capital.
 * They are derivative instruments, not peers to Batman or Spider-Man.
 * 
 * Invariant: A character is a derivative instrument of creator capital.
 * Scope: Inside the container only. No bridges. No teams. No mythology inflation.
 */

export const PHASE_12_ENABLED = false;

let testModeActive = false;

export function enableTestMode(): void {
  testModeActive = true;
  console.log('[PHASE12] TEST MODE ENABLED - bypassing phase toggle for testing');
}

export function disableTestMode(): void {
  testModeActive = false;
}

export function isPhase12Active(): boolean {
  return PHASE_12_ENABLED || testModeActive;
}

export type CharacterPhysics = 'DERIVATIVE_CHARACTER';

export type CharacterStatus = 'PENDING' | 'CAPITALIZED' | 'SCARRED' | 'REJECTED';

export interface CharacterComponent {
  type: 'ISSUE' | 'TRADE' | 'HARDCOVER' | 'OMNIBUS' | 'ORIGINAL_ART';
  name: string;
  weight: number;
  rationale: string;
  tracesToCreator: boolean;
}

export interface CharacterExposure {
  id: string;
  characterName: string;
  universeId: string;
  physics: CharacterPhysics;
  parentCreatorId: string;
  parentCreatorName: string;
  status: CharacterStatus;
  baseVolatility: number;
  volatilityMultiplier: number;
  components: CharacterComponent[];
  creatorTracePercent: number;
  createdAt: Date;
  scars: CharacterScar[];
}

export interface CharacterScar {
  type: string;
  compression: number;
  appliedAt: Date;
  propagatedToCreator: boolean;
  creatorCompressionMagnitude: number;
}

export interface Phase12State {
  universeId: string;
  status: 'INITIALIZED' | 'PASSED' | 'FAILED';
  characters: CharacterExposure[];
  creatorCharacterCount: Map<string, number>;
  scopeViolations: string[];
  failureReason?: string;
}

export interface CreatorReference {
  id: string;
  creatorName: string;
  baseVolatility: number;
  scarCompression: number;
  status: string;
}

const VOLATILITY_MULTIPLIER_MIN = 1.1;
const VOLATILITY_MULTIPLIER_MAX = 1.4;
const MIN_COMPONENTS = 5;
const CREATOR_TRACE_MIN = 0.70;
const MAX_CHARACTERS_PER_CREATOR = 2;
const SCAR_PROPAGATION_REDUCTION = 0.5;

const FORBIDDEN_SCOPES = [
  'TEAM',
  'LOCATION',
  'BRIDGE',
  'CROSS_UNIVERSE',
  'CHARACTER_TO_CHARACTER',
  'AUTONOMOUS_ARTIFACT',
  'MYTHOLOGY'
];

export function initializePhase12State(universeId: string): Phase12State {
  console.log(`\n[PHASE12] Initializing Phase 12 state for ${universeId}...`);
  return {
    universeId,
    status: 'INITIALIZED',
    characters: [],
    creatorCharacterCount: new Map(),
    scopeViolations: []
  };
}

export function detectScopeViolation(scope: string): { violation: boolean; reason: string } {
  if (FORBIDDEN_SCOPES.includes(scope)) {
    return { violation: true, reason: `Forbidden scope: ${scope}` };
  }
  return { violation: false, reason: '' };
}

export interface CharacterSeedRequest {
  characterId: string;
  characterName: string;
  universeId: string;
  parentCreator: CreatorReference;
  volatilityMultiplier: number;
  components: CharacterComponent[];
}

export interface CharacterSeedResult {
  success: boolean;
  character?: CharacterExposure;
  error?: string;
  validationErrors?: string[];
}

export function validateCharacterSeed(
  state: Phase12State,
  request: CharacterSeedRequest
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!isPhase12Active()) {
    errors.push('Phase 12 is not active');
  }
  
  if (!request.characterId.startsWith('CHR-')) {
    errors.push('Character ID must start with CHR- prefix');
  }
  
  if (!request.parentCreator || !request.parentCreator.id) {
    errors.push('Parent creator reference is required');
  }
  
  const currentCount = state.creatorCharacterCount.get(request.parentCreator?.id) || 0;
  if (currentCount >= MAX_CHARACTERS_PER_CREATOR) {
    errors.push(`Creator ${request.parentCreator?.creatorName} already has maximum characters (${MAX_CHARACTERS_PER_CREATOR})`);
  }
  
  if (request.volatilityMultiplier < VOLATILITY_MULTIPLIER_MIN || 
      request.volatilityMultiplier > VOLATILITY_MULTIPLIER_MAX) {
    errors.push(`Volatility multiplier must be between ${VOLATILITY_MULTIPLIER_MIN} and ${VOLATILITY_MULTIPLIER_MAX}`);
  }
  
  if (request.components.length < MIN_COMPONENTS) {
    errors.push(`Minimum ${MIN_COMPONENTS} components required, got ${request.components.length}`);
  }
  
  const totalWeight = request.components.reduce((sum, c) => sum + c.weight, 0);
  if (Math.abs(totalWeight - 1.0) > 0.02) {
    errors.push(`Component weights must sum to 1.0 (±0.02), got ${totalWeight.toFixed(4)}`);
  }
  
  const creatorTraceWeight = request.components
    .filter(c => c.tracesToCreator)
    .reduce((sum, c) => sum + c.weight, 0);
  
  if (creatorTraceWeight < CREATOR_TRACE_MIN) {
    errors.push(`≥${CREATOR_TRACE_MIN * 100}% weight must trace to creator, got ${(creatorTraceWeight * 100).toFixed(1)}%`);
  }
  
  for (const comp of request.components) {
    if (!comp.rationale || comp.rationale.length < 10) {
      errors.push(`Component "${comp.name}" missing rationale`);
    }
    if (comp.weight <= 0 || comp.weight > 1) {
      errors.push(`Component "${comp.name}" has invalid weight: ${comp.weight}`);
    }
  }
  
  for (const scope of FORBIDDEN_SCOPES) {
    if (request.characterId.includes(scope) || 
        request.characterName.toUpperCase().includes(scope)) {
      errors.push(`Forbidden scope detected: ${scope}`);
      state.scopeViolations.push(`Character ${request.characterName} contains forbidden scope: ${scope}`);
    }
  }
  
  if ((request as any).secondaryCreators && (request as any).secondaryCreators.length > 0) {
    errors.push('Multi-creator provenance forbidden: exactly one parent creator required');
  }
  
  return { valid: errors.length === 0, errors };
}

export function seedCharacter(
  state: Phase12State,
  request: CharacterSeedRequest
): CharacterSeedResult {
  const validation = validateCharacterSeed(state, request);
  
  if (!validation.valid) {
    return {
      success: false,
      error: 'Validation failed',
      validationErrors: validation.errors
    };
  }
  
  const creatorTraceWeight = request.components
    .filter(c => c.tracesToCreator)
    .reduce((sum, c) => sum + c.weight, 0);
  
  const baseVolatility = request.parentCreator.baseVolatility * request.volatilityMultiplier;
  
  const character: CharacterExposure = {
    id: request.characterId,
    characterName: request.characterName,
    universeId: request.universeId,
    physics: 'DERIVATIVE_CHARACTER',
    parentCreatorId: request.parentCreator.id,
    parentCreatorName: request.parentCreator.creatorName,
    status: 'CAPITALIZED',
    baseVolatility,
    volatilityMultiplier: request.volatilityMultiplier,
    components: request.components,
    creatorTracePercent: creatorTraceWeight * 100,
    createdAt: new Date(),
    scars: []
  };
  
  state.characters.push(character);
  const prevCount = state.creatorCharacterCount.get(request.parentCreator.id) || 0;
  state.creatorCharacterCount.set(request.parentCreator.id, prevCount + 1);
  
  console.log(`[PHASE12] Character emerged: ${request.characterName}`);
  console.log(`  Parent: ${request.parentCreator.creatorName}`);
  console.log(`  Volatility: ${baseVolatility.toFixed(1)}% (${request.parentCreator.baseVolatility}% × ${request.volatilityMultiplier})`);
  console.log(`  Creator trace: ${(creatorTraceWeight * 100).toFixed(1)}%`);
  console.log(`  Components: ${request.components.length}`);
  
  return { success: true, character };
}

export interface Phase7MicroMotion {
  characterId: string;
  magnitude: number;
  decayRate: number;
  currentLevel: number;
  executed: boolean;
  decayed: boolean;
}

export function executeCharacterMicroMotion(
  state: Phase12State,
  characterId: string,
  magnitude: number
): { success: boolean; motion?: Phase7MicroMotion; error?: string } {
  const character = state.characters.find(c => c.id === characterId);
  
  if (!character) {
    return { success: false, error: `Character not found: ${characterId}` };
  }
  
  if (character.status !== 'CAPITALIZED') {
    return { success: false, error: `Character must be CAPITALIZED, got ${character.status}` };
  }
  
  const maxMagnitude = character.baseVolatility * 0.5;
  if (magnitude > maxMagnitude) {
    return { success: false, error: `Magnitude ${magnitude}% exceeds envelope (max ${maxMagnitude.toFixed(1)}%)` };
  }
  
  const motion: Phase7MicroMotion = {
    characterId,
    magnitude,
    decayRate: 0.25,
    currentLevel: magnitude,
    executed: true,
    decayed: false
  };
  
  console.log(`[PHASE7] Micro-motion executed on ${character.characterName}`);
  console.log(`  Magnitude: ${magnitude}%`);
  console.log(`  Decay rate: ${motion.decayRate * 100}% per cycle`);
  
  return { success: true, motion };
}

export function decayMicroMotion(motion: Phase7MicroMotion): Phase7MicroMotion {
  if (!motion.executed || motion.decayed) {
    return motion;
  }
  
  let cycles = 0;
  let level = motion.currentLevel;
  
  while (level > 0.01) {
    level *= (1 - motion.decayRate);
    cycles++;
  }
  
  motion.currentLevel = 0;
  motion.decayed = true;
  
  console.log(`[PHASE7] Motion decayed to zero after ${cycles} cycles`);
  
  return motion;
}

export interface CharacterScarRequest {
  characterId: string;
  scarType: string;
  compression: number;
}

export interface CharacterScarResult {
  success: boolean;
  error?: string;
  characterCompression?: number;
  creatorPropagation?: {
    creatorId: string;
    creatorName: string;
    propagatedCompression: number;
  };
}

export function applyCharacterScar(
  state: Phase12State,
  request: CharacterScarRequest,
  creatorRef: CreatorReference
): CharacterScarResult {
  const character = state.characters.find(c => c.id === request.characterId);
  
  if (!character) {
    return { success: false, error: `Character not found: ${request.characterId}` };
  }
  
  if (character.status !== 'CAPITALIZED') {
    return { success: false, error: `Character must be CAPITALIZED for scarring` };
  }
  
  if (request.compression <= 0 || request.compression > 0.5) {
    return { success: false, error: `Invalid compression: must be 0-50%` };
  }
  
  const propagatedCompression = request.compression * SCAR_PROPAGATION_REDUCTION;
  
  const scar: CharacterScar = {
    type: request.scarType,
    compression: request.compression,
    appliedAt: new Date(),
    propagatedToCreator: true,
    creatorCompressionMagnitude: propagatedCompression
  };
  
  character.scars.push(scar);
  character.baseVolatility *= (1 - request.compression);
  character.status = 'SCARRED';
  
  const originalCreatorVol = creatorRef.baseVolatility;
  creatorRef.baseVolatility *= (1 - propagatedCompression);
  creatorRef.scarCompression += propagatedCompression;
  
  console.log(`[PHASE9] Character scar applied: ${character.characterName}`);
  console.log(`  Type: ${request.scarType}`);
  console.log(`  Character compression: -${(request.compression * 100).toFixed(1)}%`);
  console.log(`[PHASE9] Scar propagated upward to creator:`);
  console.log(`  Creator: ${creatorRef.creatorName}`);
  console.log(`  Before: ${originalCreatorVol.toFixed(1)}%`);
  console.log(`  After: ${creatorRef.baseVolatility.toFixed(2)}%`);
  console.log(`  Propagated compression: -${(propagatedCompression * 100).toFixed(1)}%`);
  
  return {
    success: true,
    characterCompression: request.compression,
    creatorPropagation: {
      creatorId: creatorRef.id,
      creatorName: creatorRef.creatorName,
      propagatedCompression
    }
  };
}

export function validatePhase12Completion(state: Phase12State): { passed: boolean; reason?: string } {
  if (state.scopeViolations.length > 0) {
    return { passed: false, reason: `Scope violations: ${state.scopeViolations.join(', ')}` };
  }
  
  if (state.characters.length === 0) {
    return { passed: false, reason: 'No characters emerged' };
  }
  
  for (const char of state.characters) {
    if (char.creatorTracePercent < CREATOR_TRACE_MIN * 100) {
      return { passed: false, reason: `Character ${char.characterName} has insufficient creator trace` };
    }
    
    if (char.volatilityMultiplier < VOLATILITY_MULTIPLIER_MIN) {
      return { passed: false, reason: `Character ${char.characterName} volatility too low` };
    }
  }
  
  state.status = 'PASSED';
  return { passed: true };
}

console.log('[PHASE12] Character Emergence engine loaded');
console.log(`[PHASE12] Status: ${PHASE_12_ENABLED ? 'ENABLED' : 'DISABLED'}`);
console.log('[PHASE12] Characters condense from creator capital, not minted arbitrarily.');
