-- Exposure State Classification
-- Canonical exposure states: CAPITALIZED, UNDER_CONSTRUCTION, ARCHIVAL
-- Mutually exclusive, no nulls, no ambiguity

ALTER TABLE exposure_definitions
ADD COLUMN IF NOT EXISTS exposure_state text NOT NULL DEFAULT 'UNDER_CONSTRUCTION';

CREATE INDEX IF NOT EXISTS idx_exposure_state 
ON exposure_definitions (exposure_state);

COMMENT ON COLUMN exposure_definitions.exposure_state IS 
  'CAPITALIZED = tradable, UNDER_CONSTRUCTION = visible but blocked, ARCHIVAL = reference only';

-- Constraint to enforce valid states
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'chk_exposure_state'
  ) THEN
    ALTER TABLE exposure_definitions
    ADD CONSTRAINT chk_exposure_state 
    CHECK (exposure_state IN ('CAPITALIZED', 'UNDER_CONSTRUCTION', 'ARCHIVAL'));
  END IF;
END $$;
