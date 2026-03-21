/**
 * DETERMINISTIC RANDOM NUMBER GENERATOR
 * 
 * INVARIANT: Same seed → Same sequence → Same outcome.
 * No Math.random() in stress tests. No Date.now() for seeding.
 * 
 * Uses a simple mulberry32 PRNG for reproducibility.
 * This is NOT cryptographically secure. It is DETERMINISTIC.
 */

export interface SeededRng {
  next(): number;           // Returns [0, 1)
  nextInt(max: number): number;
  nextBool(probability?: number): boolean;
  nextInRange(min: number, max: number): number;
  getSeed(): number;
}

function mulberry32(seed: number): () => number {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function createSeededRng(seed: number): SeededRng {
  const generator = mulberry32(seed);
  
  return {
    next: generator,
    
    nextInt(max: number): number {
      return Math.floor(generator() * max);
    },
    
    nextBool(probability = 0.5): boolean {
      return generator() < probability;
    },
    
    nextInRange(min: number, max: number): number {
      return min + generator() * (max - min);
    },
    
    getSeed(): number {
      return seed;
    }
  };
}

export const CANONICAL_TEST_SEEDS = {
  MARGIN_CASCADE: 42,
  CONFIDENCE_COLLAPSE: 1337,
  REGIME_FLIP: 2024,
  LOCKED_FREEZE: 8888
} as const;
