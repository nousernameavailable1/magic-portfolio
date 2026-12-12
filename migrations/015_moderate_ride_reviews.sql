ALTER TABLE ride_reviews
  ADD COLUMN IF NOT EXISTS id INTEGER GENERATED ALWAYS AS IDENTITY UNIQUE,
  ADD COLUMN IF NOT EXISTS reviewer_name VARCHAR(80),
  ADD COLUMN IF NOT EXISTS body VARCHAR(2000) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS pinned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS admin_note VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;
UPDATE ride_reviews SET published_at = created_at WHERE status = 'approved' AND published_at IS NULL;
ALTER TABLE ride_reviews ALTER COLUMN status SET DEFAULT 'pending';
CREATE INDEX IF NOT EXISTS ride_reviews_history_idx ON ride_reviews (status, pinned DESC, published_at DESC, id DESC);
