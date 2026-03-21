-- Exposure Margin Requirements Table
-- Stores computed margin requirements tied to volatility, dominance, and Oracle confidence

CREATE TABLE IF NOT EXISTS exposure_margin_requirements (
  id SERIAL PRIMARY KEY,
  exposure_id UUID NOT NULL REFERENCES exposure_definitions(id) ON DELETE CASCADE,
  notional_value NUMERIC(15, 2) NOT NULL DEFAULT 0,
  volatility NUMERIC(6, 4) NOT NULL DEFAULT 0.30,
  dominance_ratio NUMERIC(6, 4) NOT NULL DEFAULT 0.50,
  oracle_confidence NUMERIC(6, 4) NOT NULL DEFAULT 0.50,
  leverage_factor NUMERIC(6, 2) NOT NULL DEFAULT 1.00,
  initial_margin NUMERIC(15, 2) NOT NULL DEFAULT 0,
  maintenance_margin NUMERIC(15, 2) NOT NULL DEFAULT 0,
  margin_call_threshold NUMERIC(15, 2) NOT NULL DEFAULT 0,
  risk_tier VARCHAR(20) NOT NULL DEFAULT 'MEDIUM' CHECK (risk_tier IN ('LOW', 'MEDIUM', 'HIGH', 'EXTREME')),
  options_eligible BOOLEAN NOT NULL DEFAULT false,
  leverage_eligible BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_exposure_margin UNIQUE (exposure_id)
);

CREATE INDEX IF NOT EXISTS idx_margin_risk_tier ON exposure_margin_requirements(risk_tier);
CREATE INDEX IF NOT EXISTS idx_margin_options_eligible ON exposure_margin_requirements(options_eligible);
CREATE INDEX IF NOT EXISTS idx_margin_leverage_eligible ON exposure_margin_requirements(leverage_eligible);

COMMENT ON TABLE exposure_margin_requirements IS 'Computed margin requirements for exposure positions';
COMMENT ON COLUMN exposure_margin_requirements.initial_margin IS 'Required initial margin = notional × volatility × leverage_factor';
COMMENT ON COLUMN exposure_margin_requirements.maintenance_margin IS 'Maintenance margin = initial_margin × 0.75';
COMMENT ON COLUMN exposure_margin_requirements.margin_call_threshold IS 'Margin call triggers at initial_margin × 0.80';
COMMENT ON COLUMN exposure_margin_requirements.risk_tier IS 'Composite risk assessment: LOW, MEDIUM, HIGH, EXTREME';
