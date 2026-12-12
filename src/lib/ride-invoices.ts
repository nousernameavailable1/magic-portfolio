import "server-only";

import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { database } from "./database";
import type { InvoiceDocument } from "./invoice-document";
import { createIssuedInvoice, validInvoiceId } from "./invoices";
import {
  type RideInvoiceTemplate,
  defaultRideInvoiceTemplate,
  parseRideInvoiceTemplate,
  rideInvoiceDocument,
} from "./ride-invoice-template";

export async function getRideInvoiceSettings(driver: string, client?: PoolClient) {
  const db = client ?? (await database());
  const result = await db.query<{ enabled: boolean; template: unknown }>(
    "SELECT enabled, template FROM ride_invoice_settings WHERE id = TRUE",
  );
  const settings = result.rows[0];
  return {
    enabled: settings?.enabled ?? false,
    template:
      settings?.template == null
        ? defaultRideInvoiceTemplate(driver)
        : parseRideInvoiceTemplate(settings.template),
  };
}

export async function setRideInvoicesEnabled(enabled: boolean) {
  const db = await database();
  await db.query(
    `INSERT INTO ride_invoice_settings (id, enabled) VALUES (TRUE, $1)
     ON CONFLICT (id) DO UPDATE SET enabled = EXCLUDED.enabled`,
    [enabled],
  );
  return enabled;
}

export async function setRideInvoiceTemplate(template: RideInvoiceTemplate) {
  const db = await database();
  await db.query(
    `INSERT INTO ride_invoice_settings (id, template) VALUES (TRUE, $1)
     ON CONFLICT (id) DO UPDATE SET template = EXCLUDED.template`,
    [template],
  );
  return template;
}

export class ReceiptConflict extends Error {}

export async function saveRideRating({
  receipt,
  stars,
  name,
  driver,
  body,
  publishImmediately,
}: {
  receipt: string;
  stars: number;
  name: string | null;
  driver: string;
  body: string;
  publishImmediately: boolean;
}) {
  const db = await database();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query<{ status: string }>(
      `INSERT INTO ride_reviews (receipt_id, stars, reviewer_name, body, status, reviewed_at, published_at)
       VALUES ($1, $2, $3, $4, $5, CASE WHEN $5 = 'approved' THEN NOW() END, CASE WHEN $5 = 'approved' THEN NOW() END)
       ON CONFLICT (receipt_id) DO NOTHING RETURNING status`,
      [receipt, stars, name, body, publishImmediately ? "approved" : "pending"],
    );

    let status = inserted.rows[0]?.status;
    let invoiceToken: string | null = null;
    if (!status) {
      // A retried submission uses the original receipt and can recover its link.
      const stored = await client.query<{ status: string; invoice_token: string | null }>(
        `SELECT r.status, CASE WHEN i.status IN ('issued','sent','paid') THEN r.invoice_token END AS invoice_token
         FROM ride_reviews r LEFT JOIN invoices i ON i.id=r.invoice_id
         WHERE r.receipt_id=$1 AND r.reviewer_name IS NOT DISTINCT FROM $2 AND r.stars=$3 AND r.body=$4`,
        [receipt, name, stars, body],
      );
      if (!stored.rows[0])
        throw new ReceiptConflict(
          "That receipt already has a different review. Reload to start a new review.",
        );
      status = stored.rows[0]?.status;
      invoiceToken = stored.rows[0]?.invoice_token ?? null;
    } else if (name) {
      const { enabled, template } = await getRideInvoiceSettings(driver, client);
      if (enabled) {
        const invoice = await createIssuedInvoice(
          rideInvoiceDocument(template, name, stars),
          client,
          "ride",
        );
        invoiceToken = randomUUID();
        await client.query(
          "UPDATE ride_reviews SET invoice_id = $2, invoice_token = $3 WHERE receipt_id = $1",
          [receipt, invoice.id, invoiceToken],
        );
      }
    }

    await client.query("COMMIT");
    return { published: status === "approved", invoiceToken };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getRideInvoice(token: string) {
  if (!validInvoiceId(token)) return null;
  const db = await database();
  const result = await db.query<{ number: string; document: InvoiceDocument }>(
    `SELECT i.number, i.document FROM ride_reviews r
     JOIN invoices i ON i.id = r.invoice_id
     WHERE r.invoice_token = $1 AND i.status IN ('issued', 'sent', 'paid')`,
    [token],
  );
  return result.rows[0] ?? null;
}
