ALTER TABLE fakemail_aliases
  ALTER COLUMN cloudflare_rule_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS operation_id uuid UNIQUE,
  ADD COLUMN IF NOT EXISTS retry_at timestamptz,
  ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cleanup_error text;
CREATE INDEX IF NOT EXISTS aliases_retry ON fakemail_aliases(retry_at) WHERE deleted_at IS NULL;
