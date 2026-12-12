CREATE TABLE IF NOT EXISTS notes (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  slug TEXT NOT NULL UNIQUE CHECK (char_length(slug) BETWEEN 1 AND 180),
  summary TEXT CHECK (summary IS NULL OR char_length(summary) <= 400),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 50000),
  public BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS notes_public_feed_idx
  ON notes (public, published_at DESC, updated_at DESC);
