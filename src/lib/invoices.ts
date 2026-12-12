import "server-only";
import { listQuery } from "./list-page";

import type { PoolClient } from "pg";
import { database } from "./database";
import { type InvoiceDocument, type InvoiceRecord, invoiceToday } from "./invoice-document";

export type InvoiceCommand =
  | { action: "save"; revision: number; document: InvoiceDocument }
  | { action: "issue"; revision: number }
  | { action: "publish" | "unpublish" | "send" | "pay" | "void" | "duplicate" };

type InvoiceRow = InvoiceRecord & { published_at: Date | null };
type InvoiceLookup = { number: string; document: InvoiceDocument };
type InvoiceSummary = {
  number: string;
  title: string;
  issueDate: string;
  currency: InvoiceDocument["currency"];
  total: number;
};

export class InvoiceNotFoundError extends Error {}
export class InvoiceConflictError extends Error {}

const fields = "id, number, document, source, status, revision, published_at";

function record({
  id,
  number,
  document,
  source,
  status,
  revision,
  published_at,
}: InvoiceRow): InvoiceRecord {
  return { id, number, document, source, status, revision, published: published_at !== null };
}

export function validInvoiceId(id: string) {
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
}

export async function listInvoices(params: URLSearchParams) {
  const { search, limit, offset } = listQuery(params);
  const db = await database();
  const { rows } = await db.query(
    `SELECT id, number, source,status,revision,published_at IS NOT NULL AS published,
 json_build_object('title',document->>'title','sender',document->>'sender','recipient',document->>'recipient',
 'currency',document->>'currency','total',document->'total','issueDate',document->>'issueDate','dueDate',document->>'dueDate') AS document,
 count(*) over()::int AS total FROM invoices WHERE
 ($1='all' OR status=$1 OR ($1='overdue' AND status IN ('issued','sent') AND document->>'dueDate'<>'' AND document->>'dueDate'<$2))
 AND ($3='all' OR (published_at IS NOT NULL)=($3='public'))
 AND strpos(lower(concat_ws(' ',number,document->>'title',document->>'sender',document->>'recipient')),lower($4))>0
 ORDER BY updated_at DESC,id LIMIT $5 OFFSET $6`,
    [
      params.get("status") || "all",
      invoiceToday(),
      params.get("visibility") || "all",
      search,
      limit,
      offset,
    ],
  );
  return { invoices: rows, total: rows[0]?.total ?? 0 };
}

export async function createInvoice(
  document: InvoiceDocument,
  client?: PoolClient,
  source: InvoiceRecord["source"] = "manual",
) {
  const db = client ?? (await database());
  const result = await db.query<InvoiceRow>(
    `INSERT INTO invoices (document, source) VALUES ($1, $2) RETURNING ${fields}`,
    [document, source],
  );
  return record(result.rows[0]);
}

export async function createIssuedInvoice(
  document: InvoiceDocument,
  client: PoolClient,
  source: InvoiceRecord["source"],
) {
  const draft = await createInvoice(document, client, source);
  return updateLockedInvoice(client, draft, { action: "issue", revision: draft.revision });
}

export async function getAdminInvoice(id: string) {
  if (!validInvoiceId(id)) return null;
  const db = await database();
  const result = await db.query<InvoiceRow>(`SELECT ${fields} FROM invoices WHERE id = $1`, [id]);
  return result.rows[0] ? record(result.rows[0]) : null;
}

export async function listPublishedInvoices() {
  const db = await database();
  const result = await db.query<InvoiceSummary>(`
    SELECT number, document->>'title' AS title, document->>'issueDate' AS "issueDate",
      document->>'currency' AS currency, (document->>'total')::double precision AS total
    FROM invoices
    WHERE published_at IS NOT NULL
    ORDER BY published_at DESC, number DESC
  `);
  return result.rows;
}

export async function getPublishedInvoice(number: string) {
  if (!/^INV-\d{4}-\d{4,10}$/.test(number)) return null;
  const db = await database();
  const result = await db.query<InvoiceLookup>(
    "SELECT number, document FROM invoices WHERE number = $1 AND published_at IS NOT NULL",
    [number],
  );
  return result.rows[0] ?? null;
}

async function nextNumber(client: PoolClient, issueDate: string) {
  const year = Number(issueDate.slice(0, 4));
  const result = await client.query<{ last_number: number }>(
    `INSERT INTO invoice_counters (year, last_number) VALUES ($1, 1)
     ON CONFLICT (year) DO UPDATE SET last_number = invoice_counters.last_number + 1
     RETURNING last_number`,
    [year],
  );
  return `INV-${year}-${String(result.rows[0].last_number).padStart(4, "0")}`;
}

async function updateLockedInvoice(
  client: PoolClient,
  current: InvoiceRecord,
  command: InvoiceCommand,
) {
  const { id, status, document } = current;
  async function update(assignments: string, value?: string | InvoiceDocument) {
    const result = await client.query<InvoiceRow>(
      `UPDATE invoices SET ${assignments}, revision = revision + 1, updated_at = NOW()
       WHERE id = $1 RETURNING ${fields}`,
      value === undefined ? [id] : [id, value],
    );
    return record(result.rows[0]);
  }

  if (command.action === "duplicate") {
    return createInvoice({ ...document, issueDate: invoiceToday(), dueDate: "" }, client);
  }

  if (command.action === "issue" && status !== "draft" && status !== "void") return current;
  if (command.action === "issue" || command.action === "save") {
    if (status !== "draft") throw new InvoiceConflictError("Only drafts can be edited or issued.");
    if (current.revision !== command.revision) {
      throw new InvoiceConflictError("This draft changed. Refresh the list and reopen the draft.");
    }
    return command.action === "save"
      ? update("document = $2", command.document)
      : update(
          "number = $2, status = 'issued', issued_at = NOW()",
          await nextNumber(client, document.issueDate),
        );
  }

  if (status === "draft" || status === "void") {
    if (status === "void" && command.action === "void") return current;
    throw new InvoiceConflictError("This action requires an active, issued invoice.");
  }

  switch (command.action) {
    case "publish":
      return current.published ? current : update("published_at = NOW()");
    case "unpublish":
      return current.published ? update("published_at = NULL") : current;
    case "send":
      if (status === "sent") return current;
      if (status === "paid") throw new InvoiceConflictError("This invoice is already paid.");
      return update("status = 'sent', sent_at = NOW()");
    case "pay":
      return status === "paid" ? current : update("status = 'paid', paid_at = NOW()");
    case "void":
      return update("status = 'void', voided_at = NOW(), published_at = NULL");
  }
}

export async function changeInvoice(id: string, command: InvoiceCommand) {
  if (!validInvoiceId(id)) throw new InvoiceNotFoundError("Invoice not found.");
  const db = await database();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<InvoiceRow>(
      `SELECT ${fields} FROM invoices WHERE id = $1 FOR UPDATE`,
      [id],
    );
    if (!result.rows[0]) throw new InvoiceNotFoundError("Invoice not found.");

    const invoice = await updateLockedInvoice(client, record(result.rows[0]), command);
    await client.query("COMMIT");
    return invoice;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
