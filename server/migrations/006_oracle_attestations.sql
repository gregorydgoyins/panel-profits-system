-- Oracle Attestations Table
-- Oracle emits attestations. PPiB consumes them.
-- Approval is a state transition that PPiB owns.

CREATE TABLE IF NOT EXISTS oracle_attestations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_type text NOT NULL,              -- 'character', 'exposure', 'instrument', 'canonical_issue'
  subject_id uuid NOT NULL,
  verdict text NOT NULL,                   -- 'approve', 'reject', 'defer'
  confidence numeric NOT NULL,             -- 0.00–1.00
  rule_set text NOT NULL,                  -- 'ppib_v1_canon', 'character_exposure_v1', etc.
  evidence jsonb NOT NULL,                 -- hashes, counts, metrics
  issued_by text NOT NULL DEFAULT 'oracle',
  issued_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_oracle_attestations_subject 
  ON oracle_attestations (subject_type, subject_id);

CREATE INDEX IF NOT EXISTS idx_oracle_attestations_verdict 
  ON oracle_attestations (verdict);

CREATE INDEX IF NOT EXISTS idx_oracle_attestations_issued_at 
  ON oracle_attestations (issued_at DESC);

COMMENT ON TABLE oracle_attestations IS 'Immutable attestation records from Oracle. PPiB pulls these for gate checks.';
COMMENT ON COLUMN oracle_attestations.verdict IS 'approve = passed all gates, reject = failed gates, defer = insufficient data';
COMMENT ON COLUMN oracle_attestations.rule_set IS 'Version-stamped rule set used for evaluation';
COMMENT ON COLUMN oracle_attestations.evidence IS 'JSON payload with counts, IDs, hashes for reproducibility';
