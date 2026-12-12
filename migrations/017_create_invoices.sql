CREATE TABLE IF NOT EXISTS invoice_counters (
  year INTEGER PRIMARY KEY,
  last_number INTEGER NOT NULL CHECK (last_number > 0)
);

CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  number TEXT UNIQUE,
  document JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'issued', 'sent', 'paid', 'void')),
  revision INTEGER NOT NULL DEFAULT 1,
  issued_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  voided_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((status = 'draft') = (number IS NULL)),
  CHECK (published_at IS NULL OR status IN ('issued', 'sent', 'paid'))
);
CREATE INDEX IF NOT EXISTS invoices_public_idx
  ON invoices (published_at DESC, number DESC) WHERE published_at IS NOT NULL;
