-- ============================================================================
-- EXPOSURE LAYER SCHEMA
-- Panel Profits Intelligence Bureau - Canon-Locked Exposure System
-- ============================================================================
-- This layer defines WHAT exists (exposure_definitions) and HOW it's derived
-- (exposure_components). No exposure asset may render in UI or emit prices
-- unless status = 'ACTIVE' and at least one valid component exists.
-- ============================================================================

-- EXPOSURE DEFINITIONS
-- Defines what exposure entities exist in canon. No pricing here.
-- Status rules:
--   DECLARED = exists in canon, not priced yet
--   ACTIVE   = priced and allowed to surface in UI
--   RETIRED  = historical, frozen, no longer tradeable

CREATE TABLE IF NOT EXISTS exposure_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  exposure_type TEXT NOT NULL CHECK (
    exposure_type IN (
      'character',
      'team',
      'location',
      'artifact',
      'franchise',
      'creator',
      'event',
      'arc'
    )
  ),

  canonical_name TEXT NOT NULL,
  universe TEXT NOT NULL CHECK (universe IN ('Marvel', 'DC', 'Independent', 'Other')),

  description TEXT NOT NULL,
  canonical_source TEXT NOT NULL,

  status TEXT NOT NULL DEFAULT 'DECLARED' CHECK (
    status IN ('DECLARED', 'ACTIVE', 'RETIRED')
  ),

  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),

  UNIQUE (canonical_name, universe)
);

-- EXPOSURE COMPONENTS
-- Defines HOW an exposure's value is derived from underlying assets.
-- Every exposure must be explainable as a weighted graph of components.
-- No components = no pricing = no UI rendering.

CREATE TABLE IF NOT EXISTS exposure_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  exposure_id UUID NOT NULL REFERENCES exposure_definitions(id) ON DELETE CASCADE,

  component_type TEXT NOT NULL CHECK (
    component_type IN (
      'comic_issue',
      'creator',
      'team_member',
      'story_arc',
      'media_adaptation',
      'licensing_stream'
    )
  ),

  component_ref UUID NOT NULL,
  weight NUMERIC(6,4) NOT NULL CHECK (weight > 0),

  rationale TEXT NOT NULL,

  created_at TIMESTAMPTZ DEFAULT now(),

  UNIQUE (exposure_id, component_type, component_ref)
);

-- EXPOSURE VALUATION SNAPSHOTS
-- Optional but powerful: lets exposure assets behave like real securities
-- with historical valuation tracking.

CREATE TABLE IF NOT EXISTS exposure_valuation_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  exposure_id UUID NOT NULL REFERENCES exposure_definitions(id) ON DELETE CASCADE,

  valuation_date DATE NOT NULL,

  total_value NUMERIC NOT NULL,
  volatility NUMERIC,
  liquidity_score NUMERIC,

  created_at TIMESTAMPTZ DEFAULT now(),

  UNIQUE (exposure_id, valuation_date)
);

-- INDEXES for query performance
CREATE INDEX IF NOT EXISTS idx_exposure_definitions_type ON exposure_definitions(exposure_type);
CREATE INDEX IF NOT EXISTS idx_exposure_definitions_status ON exposure_definitions(status);
CREATE INDEX IF NOT EXISTS idx_exposure_definitions_universe ON exposure_definitions(universe);
CREATE INDEX IF NOT EXISTS idx_exposure_components_exposure_id ON exposure_components(exposure_id);
CREATE INDEX IF NOT EXISTS idx_exposure_valuation_exposure_id ON exposure_valuation_snapshots(exposure_id);
CREATE INDEX IF NOT EXISTS idx_exposure_valuation_date ON exposure_valuation_snapshots(valuation_date);

-- Updated_at trigger for exposure_definitions
CREATE OR REPLACE FUNCTION update_exposure_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS exposure_definitions_updated_at ON exposure_definitions;
CREATE TRIGGER exposure_definitions_updated_at
  BEFORE UPDATE ON exposure_definitions
  FOR EACH ROW
  EXECUTE FUNCTION update_exposure_updated_at();

-- ============================================================================
-- COMMENTS (Documentation)
-- ============================================================================
COMMENT ON TABLE exposure_definitions IS 'Canon-locked exposure entities. Status must be ACTIVE for UI rendering.';
COMMENT ON TABLE exposure_components IS 'Weighted graph explaining how exposure value is derived from underlying assets.';
COMMENT ON TABLE exposure_valuation_snapshots IS 'Historical valuation tracking for exposure assets.';
COMMENT ON COLUMN exposure_definitions.status IS 'DECLARED=exists but not priced, ACTIVE=priced and tradeable, RETIRED=frozen';
COMMENT ON COLUMN exposure_components.weight IS 'Contribution weight (0-1 normalized, sum should = 1 for balanced exposures)';
COMMENT ON COLUMN exposure_components.rationale IS 'Explanation of why this component contributes to exposure value';
