CREATE TABLE IF NOT EXISTS random_messages (
  id BIGSERIAL PRIMARY KEY,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  category TEXT NOT NULL CHECK (category IN ('quote', 'fact', 'joke', 'prompt', 'other')),
  source TEXT CHECK (source IS NULL OR char_length(source) <= 300),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS random_messages_active_category_idx
  ON random_messages (active, category, id);
