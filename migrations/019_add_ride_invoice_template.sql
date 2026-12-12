ALTER TABLE ride_invoice_settings ADD COLUMN IF NOT EXISTS template JSONB;
UPDATE invoices i
SET document = jsonb_set(i.document, '{note}',
  to_jsonb(replace(i.document->>'note', ' For fun only.', '')))
FROM ride_reviews r
WHERE r.invoice_id = i.id
  AND i.document->>'note' ~ '^Rated [1-5]/5 stars[.] For fun only[.] No payment is due[.]$';
