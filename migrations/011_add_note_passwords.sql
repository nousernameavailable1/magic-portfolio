ALTER TABLE notes
ADD COLUMN IF NOT EXISTS private_password_hash TEXT;
