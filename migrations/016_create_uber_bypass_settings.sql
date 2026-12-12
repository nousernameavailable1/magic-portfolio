CREATE TABLE IF NOT EXISTS uber_bypass_settings (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  suffix TEXT NOT NULL,
  enabled BOOLEAN NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO uber_bypass_settings (id, suffix, enabled) VALUES (TRUE, gen_random_uuid()::text, TRUE) ON CONFLICT(id) DO NOTHING;
