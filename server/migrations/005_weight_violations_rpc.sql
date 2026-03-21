-- Weight Normalization Violations RPC Function and Audit Ledger
-- Returns exposures where component weights don't sum to ~1.0

-- Audit Ledger Table for Red/Green/Yellow status tracking
CREATE TABLE IF NOT EXISTS exposure_audit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exposure_id uuid NOT NULL REFERENCES exposure_definitions(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('GREEN', 'YELLOW', 'RED')),
  component_count integer NOT NULL DEFAULT 0,
  weight_ok boolean NOT NULL DEFAULT false,
  max_weight numeric NOT NULL DEFAULT 0,
  weight_sum numeric NOT NULL DEFAULT 0,
  canonical_issues integer NOT NULL DEFAULT 0,
  has_valuation boolean NOT NULL DEFAULT false,
  derivative_enabled boolean NOT NULL DEFAULT true,
  reason text,
  audited_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT unique_exposure_audit UNIQUE (exposure_id)
);

CREATE INDEX IF NOT EXISTS idx_audit_status ON exposure_audit_ledger(status);
CREATE INDEX IF NOT EXISTS idx_audit_exposure ON exposure_audit_ledger(exposure_id);

CREATE OR REPLACE FUNCTION exposure_weight_violations()
RETURNS TABLE (
  exposure_id uuid,
  canonical_name text,
  weight_sum numeric,
  component_count bigint
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    e.id as exposure_id,
    e.canonical_name,
    COALESCE(SUM(c.weight), 0)::numeric as weight_sum,
    COUNT(c.id) as component_count
  FROM exposure_definitions e
  LEFT JOIN exposure_components c ON e.id = c.exposure_id
  WHERE e.status = 'ACTIVE'
  GROUP BY e.id, e.canonical_name
  HAVING 
    COALESCE(SUM(c.weight), 0) < 0.98 
    OR COALESCE(SUM(c.weight), 0) > 1.02
    OR COUNT(c.id) = 0;
END;
$$ LANGUAGE plpgsql;

-- Audit Status Function for Red/Green/Yellow
CREATE OR REPLACE FUNCTION exposure_audit_status()
RETURNS TABLE (
  exposure_id uuid,
  exposure_name text,
  status text,
  component_count bigint,
  weight_ok boolean,
  max_weight numeric,
  weight_sum numeric,
  has_valuation boolean,
  derivative_enabled boolean,
  reason text
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    e.id as exposure_id,
    e.canonical_name as exposure_name,
    CASE
      WHEN COUNT(c.id) < 3 THEN 'RED'
      WHEN MAX(c.weight) > 0.40 THEN 'RED'
      WHEN COALESCE(SUM(c.weight), 0) NOT BETWEEN 0.98 AND 1.02 THEN 'RED'
      WHEN v.id IS NULL THEN 'YELLOW'
      ELSE 'GREEN'
    END as status,
    COUNT(c.id) as component_count,
    (COALESCE(SUM(c.weight), 0) BETWEEN 0.98 AND 1.02 AND MAX(c.weight) <= 0.40) as weight_ok,
    MAX(c.weight)::numeric as max_weight,
    COALESCE(SUM(c.weight), 0)::numeric as weight_sum,
    (v.id IS NOT NULL) as has_valuation,
    CASE 
      WHEN e.exposure_type IN ('OPTION', 'FUTURE', 'SWAP') THEN (v.id IS NOT NULL)
      ELSE true
    END as derivative_enabled,
    CASE
      WHEN COUNT(c.id) < 3 THEN 'Insufficient components: ' || COUNT(c.id)::text || '/3'
      WHEN MAX(c.weight) > 0.40 THEN 'Component dominance: ' || ROUND(MAX(c.weight) * 100, 1)::text || '% > 40%'
      WHEN COALESCE(SUM(c.weight), 0) NOT BETWEEN 0.98 AND 1.02 THEN 'Weight sum: ' || ROUND(COALESCE(SUM(c.weight), 0), 3)::text
      WHEN v.id IS NULL THEN 'Awaiting Hammer valuation'
      ELSE 'Fully compliant'
    END as reason
  FROM exposure_definitions e
  LEFT JOIN exposure_components c ON e.id = c.exposure_id
  LEFT JOIN LATERAL (
    SELECT id FROM exposure_valuation_snapshots 
    WHERE exposure_id = e.id 
    ORDER BY valuation_date DESC 
    LIMIT 1
  ) v ON true
  WHERE e.status = 'ACTIVE'
  GROUP BY e.id, e.canonical_name, e.exposure_type, v.id;
END;
$$ LANGUAGE plpgsql;
