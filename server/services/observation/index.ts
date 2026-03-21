/**
 * PANEL PROFITS — OBSERVATION LAYER
 * 
 * Read-Only · Narrative · Telemetry · Flavor
 * 
 * This layer is downstream only.
 * It consumes telemetry from locked infrastructure
 * (pricing, bonds, indexes, ETFs) and must never modify,
 * influence, or optimize any economic system.
 * 
 * THE SEVEN PILLARS:
 * 1. Crimebusters Dossier - Investigation interface
 * 2. Rorschach's Journal - Personal noir reflection
 * 3. The Bloodstain Clock - Temporal tension visualizer
 * 4. The Stenographer - Ground-truth event ledger
 * 5. The Core Sample - Archaeology of state over time
 * 6. Perspective Lenses - Epistemological filters
 * 7. The Vigil - Emotional heart of the app
 * 
 * ABSOLUTE RULES:
 * - Read-only
 * - Generates no signals
 * - Makes no predictions
 * - Recommends no actions
 * - Introduces no new numbers
 * - Feeds nothing back into pricing, governance, indexes, or ETFs
 */

export * as Stenographer from './stenographer';

export * as ObservationApi from './observationApi';

export * as BloodstainClock from './bloodstainClock';

export * as CrimebustersDossier from './crimebustersDossier';

export * as RorschachJournal from './rorschachJournal';

export * as CoreSample from './coreSample';

export * as PerspectiveLenses from './perspectiveLenses';

export * as Vigil from './vigil';

export {
  type StenographerEntry,
  type StenographerLog,
  type SystemSource,
  type EventType,
} from './stenographer';

export {
  type ClockFace,
  type ClockPhase,
  type ClockHistory,
  type ClockMovement,
} from './bloodstainClock';

export {
  type CrimebustersDossier as DossierType,
  type SubjectProfile,
  type KnownAssociate,
  type MovementRecord,
  type RiskAssessment,
  type SurveillanceNotes,
} from './crimebustersDossier';

export {
  type JournalEntry,
  type JournalTrigger,
  type UserJournal,
} from './rorschachJournal';

export {
  type Stratum,
  type StratumEra,
  type StratumEventType,
  type Fossil,
  type FossilType,
  type CoreSample as CoreSampleType,
  type StratumDetail,
} from './coreSample';

export {
  type LensType,
  type LensedView,
  type LensConfiguration,
} from './perspectiveLenses';

export {
  type VigilState,
  type VigilSnapshot,
  type VigilBuilding,
  type VigilStenographerLine,
  type VigilJournalWhisper,
  type WeatherState,
  type TideState,
} from './vigil';
