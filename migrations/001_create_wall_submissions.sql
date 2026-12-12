CREATE TABLE IF NOT EXISTS wall_submissions (
  id BIGSERIAL PRIMARY KEY,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS wall_submissions_public_feed_idx
  ON wall_submissions (status, pinned DESC, published_at DESC);
CREATE INDEX IF NOT EXISTS wall_submissions_moderation_idx
  ON wall_submissions (status, created_at DESC);
