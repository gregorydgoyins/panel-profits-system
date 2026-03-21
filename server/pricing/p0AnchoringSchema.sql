-- ============================================================================
-- P₀ ANCHORING SCHEMA — Multi-Source Graded Price System
-- P₀ = CGC 9.8 Universal baseline price
-- ============================================================================

CREATE TABLE IF NOT EXISTS graded_price_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  raw_fact_id UUID REFERENCES raw_facts(id),
  source_name TEXT NOT NULL,
  source_url TEXT,
  series TEXT NOT NULL,
  issue_number TEXT NOT NULL,
  variant_key TEXT DEFAULT 'standard',
  publisher TEXT,
  year INTEGER,
  grading_company TEXT NOT NULL DEFAULT 'cgc',
  grade NUMERIC(4,1) NOT NULL,
  label_modifier TEXT DEFAULT 'universal',
  price_usd NUMERIC(12,2) NOT NULL,
  sale_date DATE,
  data_type TEXT NOT NULL DEFAULT 'fmv',
  currency_original TEXT DEFAULT 'USD',
  claim_status TEXT DEFAULT 'pending',
  ingested_at TIMESTAMPTZ DEFAULT NOW(),
  validated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_gpc_series_issue ON graded_price_claims (series, issue_number);
CREATE INDEX IF NOT EXISTS idx_gpc_source ON graded_price_claims (source_name);
CREATE INDEX IF NOT EXISTS idx_gpc_grade ON graded_price_claims (grading_company, grade);
CREATE INDEX IF NOT EXISTS idx_gpc_status ON graded_price_claims (claim_status);

CREATE TABLE IF NOT EXISTS p0_anchors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  equity_key TEXT NOT NULL,
  series TEXT NOT NULL,
  issue_number TEXT NOT NULL,
  variant_key TEXT DEFAULT 'standard',
  publisher TEXT,
  year INTEGER,
  era TEXT,
  p0_value NUMERIC(14,2) NOT NULL,
  derivation_method TEXT NOT NULL,
  best_available_grade NUMERIC(4,1),
  best_available_price NUMERIC(14,2),
  best_available_company TEXT,
  back_derivation_chain JSONB,
  source_count INTEGER NOT NULL DEFAULT 0,
  source_names TEXT[],
  median_variance NUMERIC(10,4),
  confidence_score NUMERIC(5,4) NOT NULL DEFAULT 0,
  confidence_level TEXT NOT NULL DEFAULT 'low',
  confidence_factors JSONB,
  staleness_days INTEGER DEFAULT 0,
  is_current BOOLEAN DEFAULT TRUE,
  supersedes_id UUID REFERENCES p0_anchors(id),
  computed_at TIMESTAMPTZ DEFAULT NOW(),
  approved_by TEXT DEFAULT 'auto'
);

CREATE INDEX IF NOT EXISTS idx_p0_equity_key ON p0_anchors (equity_key) WHERE is_current = TRUE;
CREATE INDEX IF NOT EXISTS idx_p0_series ON p0_anchors (series, issue_number);
CREATE INDEX IF NOT EXISTS idx_p0_confidence ON p0_anchors (confidence_level);
CREATE UNIQUE INDEX IF NOT EXISTS uq_p0_equity_current ON p0_anchors (equity_key) WHERE is_current = TRUE;
