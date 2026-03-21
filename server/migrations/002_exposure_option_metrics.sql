-- ============================================================================
-- EXPOSURE OPTIONS METRICS SCHEMA
-- Panel Profits Intelligence Bureau - Greeks Calculator Storage
-- ============================================================================
-- This table stores computed Greeks for exposure-based options.
-- Only Hammer writes to this table.
-- ============================================================================

CREATE TABLE IF NOT EXISTS exposure_option_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  exposure_id UUID NOT NULL REFERENCES exposure_definitions(id) ON DELETE CASCADE,
  
  delta NUMERIC(10, 6),
  gamma NUMERIC(10, 6),
  vega NUMERIC(10, 6),
  theta NUMERIC(10, 6),
  rho NUMERIC(10, 6),
  
  spot_price NUMERIC NOT NULL,
  volatility NUMERIC NOT NULL,
  confidence NUMERIC NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  
  derivative_status TEXT NOT NULL CHECK (
    derivative_status IN ('ENABLED', 'PUTS_ONLY', 'DISABLED')
  ),
  
  computed_at TIMESTAMPTZ DEFAULT now(),
  
  UNIQUE (exposure_id)
);

-- ============================================================================
-- EXPOSURE STRESS RESULTS SCHEMA
-- Panel Profits Intelligence Bureau - Stress Testing
-- ============================================================================

CREATE TABLE IF NOT EXISTS exposure_stress_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  exposure_id UUID NOT NULL REFERENCES exposure_definitions(id) ON DELETE CASCADE,
  
  scenario TEXT NOT NULL CHECK (
    scenario IN (
      'market_drawdown',
      'modern_crash',
      'golden_flight',
      'liquidity_freeze',
      'spec_bubble'
    )
  ),
  
  base_price NUMERIC NOT NULL,
  stressed_price NUMERIC NOT NULL,
  delta_pct NUMERIC NOT NULL,
  
  computed_at TIMESTAMPTZ DEFAULT now(),
  
  UNIQUE (exposure_id, scenario)
);

-- ============================================================================
-- EXPOSURE MARGIN REQUIREMENTS SCHEMA
-- Panel Profits Intelligence Bureau - Volatility-Based Margin
-- ============================================================================

ALTER TABLE exposure_definitions
ADD COLUMN IF NOT EXISTS margin_requirement NUMERIC CHECK (margin_requirement >= 0.15 AND margin_requirement <= 0.80);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_exposure_option_metrics_exposure_id ON exposure_option_metrics(exposure_id);
CREATE INDEX IF NOT EXISTS idx_exposure_option_metrics_status ON exposure_option_metrics(derivative_status);
CREATE INDEX IF NOT EXISTS idx_exposure_stress_results_exposure_id ON exposure_stress_results(exposure_id);
CREATE INDEX IF NOT EXISTS idx_exposure_stress_results_scenario ON exposure_stress_results(scenario);

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE exposure_option_metrics IS 'Greeks and derivative eligibility for exposure-based options. Only Hammer writes.';
COMMENT ON TABLE exposure_stress_results IS 'Stress test results for exposure resilience analysis.';
COMMENT ON COLUMN exposure_option_metrics.derivative_status IS 'ENABLED=all derivatives, PUTS_ONLY=high volatility, DISABLED=not eligible';
COMMENT ON COLUMN exposure_stress_results.scenario IS 'Stress scenario type: drawdown, crash, flight, freeze, bubble';
