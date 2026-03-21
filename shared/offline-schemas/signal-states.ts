export const SIGNAL_STATES = ["created", "confirmed", "decayed", "invalidated"] as const;
export type SignalState = typeof SIGNAL_STATES[number];

export const LEGAL_TRANSITIONS: Record<SignalState, SignalState[]> = {
  created: ["confirmed", "decayed", "invalidated"],
  confirmed: ["decayed", "invalidated"],
  decayed: ["invalidated"],
  invalidated: [],
};

export const DECAY_TIMING = {
  MIN_DECAY_HOURS: 1,
  MAX_DECAY_HOURS: 168,
  DEFAULT_DECAY_HOURS: 24,
} as const;

export const INVALIDATION_TRIGGERS = [
  "source_retraction",
  "contradictory_canonical",
  "confidence_collapse",
  "manual_override",
  "epoch_boundary",
] as const;

export type InvalidationTrigger = typeof INVALIDATION_TRIGGERS[number];

export interface SignalTransition {
  from: SignalState;
  to: SignalState;
  timestamp: string;
  trigger?: InvalidationTrigger;
  reason?: string;
}

export function isLegalTransition(from: SignalState, to: SignalState): boolean {
  return LEGAL_TRANSITIONS[from].includes(to);
}

export function validateDecayTiming(hours: number): boolean {
  return hours >= DECAY_TIMING.MIN_DECAY_HOURS && hours <= DECAY_TIMING.MAX_DECAY_HOURS;
}
