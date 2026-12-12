ALTER TABLE invoices ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'manual'
  CHECK (source IN ('manual', 'ride'));
UPDATE invoices i SET source = 'ride'
FROM ride_reviews r WHERE r.invoice_id = i.id AND i.source <> 'ride';
