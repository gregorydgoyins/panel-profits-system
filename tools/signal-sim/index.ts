import { 
  SignalState, 
  SIGNAL_STATES,
  LEGAL_TRANSITIONS, 
  isLegalTransition, 
  validateDecayTiming,
  SignalTransition,
  InvalidationTrigger,
  INVALIDATION_TRIGGERS,
  DECAY_TIMING 
} from "../../shared/offline-schemas/signal-states";

interface SimulatedSignal {
  id: string;
  state: SignalState;
  created_at: string;
  decay_hours: number;
  transitions: SignalTransition[];
}

interface SimulationResult {
  signal_id: string;
  test_name: string;
  passed: boolean;
  reason?: string;
}

function createSignal(id: string, decayHours: number = 24): SimulatedSignal {
  return {
    id,
    state: "created",
    created_at: new Date().toISOString(),
    decay_hours: decayHours,
    transitions: [],
  };
}

function attemptTransition(
  signal: SimulatedSignal, 
  to: SignalState, 
  trigger?: InvalidationTrigger
): { success: boolean; reason?: string } {
  if (!isLegalTransition(signal.state, to)) {
    return { success: false, reason: `Illegal transition: ${signal.state} → ${to}` };
  }
  
  signal.transitions.push({
    from: signal.state,
    to,
    timestamp: new Date().toISOString(),
    trigger,
  });
  signal.state = to;
  return { success: true };
}

function runTransitionTests(): SimulationResult[] {
  const results: SimulationResult[] = [];
  
  const legalTests: [SignalState, SignalState][] = [
    ["created", "confirmed"],
    ["created", "decayed"],
    ["created", "invalidated"],
    ["confirmed", "decayed"],
    ["confirmed", "invalidated"],
    ["decayed", "invalidated"],
  ];
  
  legalTests.forEach(([from, to]) => {
    const sig = createSignal(`test-legal-${from}-${to}`);
    sig.state = from;
    const result = attemptTransition(sig, to);
    results.push({
      signal_id: sig.id,
      test_name: `Legal: ${from} → ${to}`,
      passed: result.success,
      reason: result.reason,
    });
  });
  
  const illegalTests: [SignalState, SignalState][] = [
    ["confirmed", "created"],
    ["decayed", "created"],
    ["decayed", "confirmed"],
    ["invalidated", "created"],
    ["invalidated", "confirmed"],
    ["invalidated", "decayed"],
  ];
  
  illegalTests.forEach(([from, to]) => {
    const sig = createSignal(`test-illegal-${from}-${to}`);
    sig.state = from;
    const result = attemptTransition(sig, to);
    results.push({
      signal_id: sig.id,
      test_name: `Illegal: ${from} → ${to}`,
      passed: !result.success,
      reason: result.success ? "Should have been rejected" : undefined,
    });
  });
  
  return results;
}

function runDecayTimingTests(): SimulationResult[] {
  const results: SimulationResult[] = [];
  
  const validHours = [1, 24, 48, 168];
  validHours.forEach(h => {
    results.push({
      signal_id: `decay-valid-${h}`,
      test_name: `Valid decay: ${h} hours`,
      passed: validateDecayTiming(h),
    });
  });
  
  const invalidHours = [0, -1, 0.5, 169, 1000];
  invalidHours.forEach(h => {
    results.push({
      signal_id: `decay-invalid-${h}`,
      test_name: `Invalid decay: ${h} hours`,
      passed: !validateDecayTiming(h),
    });
  });
  
  return results;
}

function runInvalidationTriggerTests(): SimulationResult[] {
  const results: SimulationResult[] = [];
  
  INVALIDATION_TRIGGERS.forEach(trigger => {
    const sig = createSignal(`invalidation-${trigger}`);
    attemptTransition(sig, "confirmed");
    const result = attemptTransition(sig, "invalidated", trigger);
    results.push({
      signal_id: sig.id,
      test_name: `Invalidation trigger: ${trigger}`,
      passed: result.success && sig.transitions[1]?.trigger === trigger,
    });
  });
  
  return results;
}

function generateReport(results: SimulationResult[]): void {
  console.log("=== Signal Pressure Test Report ===\n");
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  
  console.log(`Total: ${results.length} | Passed: ${passed} | Failed: ${failed}\n`);
  
  if (failed > 0) {
    console.log("FAILURES:");
    results.filter(r => !r.passed).forEach(r => {
      console.log(`  ❌ ${r.test_name}: ${r.reason || "unexpected result"}`);
    });
    console.log("");
  }
  
  console.log("PASSES:");
  results.filter(r => r.passed).forEach(r => {
    console.log(`  ✓ ${r.test_name}`);
  });
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const allResults = [
    ...runTransitionTests(),
    ...runDecayTimingTests(),
    ...runInvalidationTriggerTests(),
  ];
  
  generateReport(allResults);
  
  const failed = allResults.filter(r => !r.passed).length;
  process.exit(failed > 0 ? 1 : 0);
}

export { 
  createSignal, 
  attemptTransition, 
  runTransitionTests, 
  runDecayTimingTests,
  runInvalidationTriggerTests,
  SimulatedSignal,
  SimulationResult,
};
