CREATE TABLE IF NOT EXISTS wall_reactions (
  submission_id BIGINT NOT NULL REFERENCES wall_submissions (id) ON DELETE CASCADE,
  visitor_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (submission_id, visitor_id)
);

CREATE INDEX IF NOT EXISTS wall_reactions_submission_idx
  ON wall_reactions (submission_id);
