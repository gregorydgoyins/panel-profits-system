/**
 * B2 FEATURE FLAGS (Phase B2)
 * 
 * All Phase B2 mechanics are gated behind feature flags.
 * Default: All disabled (simulation mode)
 * 
 * When disabled:
 * - Desks exist but never change state
 * - No rerouting occurs
 * - No firm contagion triggers
 */

export interface B2FeatureFlags {
  B2_DESK_FAILURE_LIVE: boolean;
  B2_DESK_STRESS_ENABLED: boolean;
  B2_FLOW_REROUTING_ENABLED: boolean;
  B2_FIRM_CONTAGION_ENABLED: boolean;
  B2_EVENT_EMISSION_ENABLED: boolean;
}

const DEFAULT_FLAGS: B2FeatureFlags = {
  B2_DESK_FAILURE_LIVE: false,
  B2_DESK_STRESS_ENABLED: false,
  B2_FLOW_REROUTING_ENABLED: false,
  B2_FIRM_CONTAGION_ENABLED: false,
  B2_EVENT_EMISSION_ENABLED: false
};

class B2FeatureFlagService {
  private flags: B2FeatureFlags = { ...DEFAULT_FLAGS };
  private initialized: boolean = false;

  initialize(): void {
    if (this.initialized) return;
    
    this.flags = {
      B2_DESK_FAILURE_LIVE: process.env.B2_DESK_FAILURE_LIVE === 'true',
      B2_DESK_STRESS_ENABLED: process.env.B2_DESK_STRESS_ENABLED === 'true',
      B2_FLOW_REROUTING_ENABLED: process.env.B2_FLOW_REROUTING_ENABLED === 'true',
      B2_FIRM_CONTAGION_ENABLED: process.env.B2_FIRM_CONTAGION_ENABLED === 'true',
      B2_EVENT_EMISSION_ENABLED: process.env.B2_EVENT_EMISSION_ENABLED === 'true'
    };
    
    this.initialized = true;
    console.log('⚙️  B2 Feature Flags initialized:', this.flags);
  }

  getFlags(): B2FeatureFlags {
    return { ...this.flags };
  }

  isLive(): boolean {
    return this.flags.B2_DESK_FAILURE_LIVE;
  }

  isDeskStressEnabled(): boolean {
    return this.isLive() && this.flags.B2_DESK_STRESS_ENABLED;
  }

  isFlowReroutingEnabled(): boolean {
    return this.isLive() && this.flags.B2_FLOW_REROUTING_ENABLED;
  }

  isFirmContagionEnabled(): boolean {
    return this.isLive() && this.flags.B2_FIRM_CONTAGION_ENABLED;
  }

  isEventEmissionEnabled(): boolean {
    return this.isLive() && this.flags.B2_EVENT_EMISSION_ENABLED;
  }

  setFlag(flag: keyof B2FeatureFlags, value: boolean): void {
    this.flags[flag] = value;
    console.log(`⚙️  B2 Flag ${flag} set to ${value}`);
  }

  enableAll(): void {
    this.flags = {
      B2_DESK_FAILURE_LIVE: true,
      B2_DESK_STRESS_ENABLED: true,
      B2_FLOW_REROUTING_ENABLED: true,
      B2_FIRM_CONTAGION_ENABLED: true,
      B2_EVENT_EMISSION_ENABLED: true
    };
    console.log('⚙️  All B2 flags ENABLED');
  }

  disableAll(): void {
    this.flags = { ...DEFAULT_FLAGS };
    console.log('⚙️  All B2 flags DISABLED');
  }
}

export const b2FeatureFlags = new B2FeatureFlagService();
