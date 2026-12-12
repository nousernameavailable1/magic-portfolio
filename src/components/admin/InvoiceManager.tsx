"use client";

import { InvoicePreview } from "@/components/invoices/InvoicePreview";
import {
  type InvoiceForm,
  type InvoiceRecord,
  invoiceDate,
  invoiceMoney,
  invoiceStatuses,
  invoiceToday,
  isInvoiceOverdue,
} from "@/lib/invoice-document";
import { useEffect, useState } from "react";
import { HiArrowLeft, HiArrowTopRightOnSquare, HiPlus } from "react-icons/hi2";
import { AdminPageHeader } from "./AdminPageHeader";
import { InvoiceEditor } from "./InvoiceEditor";
import styles from "./invoice-manager.module.scss";

const endpoint = "/api/admin/invoices";
const statusLabels = { draft: "Draft", issued: "Issued", sent: "Sent", paid: "Paid", void: "Void" };
const actionLabels = {
  issue: "Invoice issued.",
  publish: "Invoice published.",
  unpublish: "Invoice unpublished.",
  send: "Invoice marked sent.",
  pay: "Invoice marked paid.",
  duplicate: "Draft duplicated.",
  void: "Invoice voided.",
  save: "Draft saved.",
};

type InvoiceAction = keyof typeof actionLabels;
type Screen = { view: "list" | "new" } | { view: "details" | "edit"; id: string };

async function fetchInvoices(signal?: AbortSignal): Promise<InvoiceRecord[]> {
  const response = await fetch(endpoint, { cache: "no-store", signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Could not load invoices.");
  return data.invoices;
}

function InvoiceTable({
  invoices,
  today,
  onOpen,
}: {
  invoices: InvoiceRecord[];
  today: string;
  onOpen: (id: string) => void;
}) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.tracker}>
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col">Status</th>
            <th scope="col">Visibility</th>
            <th scope="col">Issue date</th>
            <th scope="col">Due date</th>
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => (
            <tr key={invoice.id}>
              <th scope="row">
                <button
                  type="button"
                  className={styles.invoiceLink}
                  onClick={() => onOpen(invoice.id)}
                >
                  {invoice.document.title}
                </button>
                <small>
                  {invoice.number ?? "Draft"} ·{" "}
                  {invoice.source === "ride" ? invoice.document.sender : invoice.document.recipient}
                </small>
              </th>
              <td>
                {statusLabels[invoice.status]}
                {isInvoiceOverdue(invoice, today) && (
                  <small className={styles.overdue}>Overdue</small>
                )}
              </td>
              <td>{invoice.published ? "Public" : "Hidden"}</td>
              <td>{invoiceDate(invoice.document.issueDate)}</td>
              <td>{invoice.document.dueDate ? invoiceDate(invoice.document.dueDate) : "—"}</td>
              <td>{invoiceMoney(invoice.document.total, invoice.document.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function InvoiceManager({ senderName }: { senderName: string }) {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [screen, setScreen] = useState<Screen>({ view: "list" });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [visibility, setVisibility] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmVoid, setConfirmVoid] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchInvoices(controller.signal)
      .then(setInvoices)
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const current = "id" in screen ? invoices.find(({ id }) => id === screen.id) : undefined;
  const today = invoiceToday();
  const term = search.trim().toLowerCase();
  const matching = invoices.filter(
    (invoice) =>
      (status === "all" ||
        (status === "overdue" ? isInvoiceOverdue(invoice, today) : invoice.status === status)) &&
      (visibility === "all" || invoice.published === (visibility === "public")) &&
      [
        invoice.number,
        invoice.document.title,
        invoice.document.sender,
        invoice.document.recipient,
      ].some((text) => text?.toLowerCase().includes(term)),
  );
  const manualInvoices = matching.filter(({ source }) => source === "manual");
  const rideInvoices = matching.filter(({ source }) => source === "ride");
  const filtered = Boolean(term || status !== "all" || visibility !== "all");

  function navigate(next: Screen) {
    setError("");
    setNotice("");
    setConfirmVoid(false);
    setScreen(next);
  }

  function openInvoice(id: string) {
    navigate({ view: "details", id });
  }

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      setInvoices(await fetchInvoices());
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not load invoices.");
    } finally {
      setLoading(false);
    }
  }

  async function mutate(action: InvoiceAction, form?: InvoiceForm) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch(current ? `${endpoint}/${current.id}` : endpoint, {
        method: current ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(current ? { action, form, revision: current.revision } : form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update this invoice.");
      const invoice: InvoiceRecord = data.invoice;
      setInvoices((previous) => [invoice, ...previous.filter(({ id }) => id !== invoice.id)]);
      setScreen({ view: "details", id: invoice.id });
      setNotice(actionLabels[action]);
      setConfirmVoid(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not update this invoice.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.manager}>
      <AdminPageHeader
        eyebrow="Tools & access"
        title="Invoices"
        description="Create invoices and manage what appears in the public directory."
        actions={
          <a className={styles.button} href="/invoice">
            Public directory <HiArrowTopRightOnSquare aria-hidden="true" />
          </a>
        }
      />
      {screen.view !== "list" && (
        <button
          type="button"
          className={styles.back}
          disabled={busy}
          onClick={() => navigate({ view: "list" })}
        >
          <HiArrowLeft aria-hidden="true" /> All invoices
        </button>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {notice && <output className={styles.notice}>{notice}</output>}

      {screen.view === "list" && (
        <section className={styles.panel} aria-labelledby="invoice-tracker">
          <div className={styles.heading}>
            <h2 id="invoice-tracker">Invoice tracker</h2>
            <div className={styles.actions}>
              <button type="button" disabled={loading} onClick={refresh}>
                Refresh
              </button>
              <button
                type="button"
                className={styles.primary}
                disabled={loading}
                onClick={() => navigate({ view: "new" })}
              >
                <HiPlus aria-hidden="true" /> New invoice
              </button>
            </div>
          </div>
          <div className={styles.filters}>
            <label>
              Search all invoices
              <input
                type="search"
                placeholder="Number, title, sender or recipient"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <label>
              Status
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="all">All statuses</option>
                {invoiceStatuses.map((value) => (
                  <option key={value} value={value}>
                    {statusLabels[value]}
                  </option>
                ))}
                <option value="overdue">Overdue</option>
              </select>
            </label>
            <label>
              Visibility
              <select value={visibility} onChange={(event) => setVisibility(event.target.value)}>
                <option value="all">All invoices</option>
                <option value="public">Public</option>
                <option value="hidden">Hidden</option>
              </select>
            </label>
          </div>
          {loading ? (
            <output>Loading invoices…</output>
          ) : manualInvoices.length ? (
            <InvoiceTable invoices={manualInvoices} today={today} onOpen={openInvoice} />
          ) : (
            <p>
              {error && !invoices.length
                ? "Refresh to try again."
                : filtered
                  ? "No manual invoices match these filters."
                  : "No manual invoices yet."}
            </p>
          )}
        </section>
      )}

      {screen.view === "list" && !loading && (!error || invoices.length > 0) && (
        <section className={styles.panel} aria-labelledby="auto-invoice-log">
          <h2 id="auto-invoice-log">Auto-generated invoice log</h2>
          {rideInvoices.length ? (
            <InvoiceTable invoices={rideInvoices} today={today} onOpen={openInvoice} />
          ) : (
            <p>
              {filtered
                ? "No auto-generated invoices match these filters."
                : "No auto-generated invoices yet."}
            </p>
          )}
        </section>
      )}

      {(screen.view === "new" || (screen.view === "edit" && current)) && (
        <section className={styles.panel}>
          <InvoiceEditor
            key={current?.id ?? "new"}
            initialDocument={current?.document}
            senderName={senderName}
            busy={busy}
            onSave={(form) => mutate("save", form)}
          />
        </section>
      )}

      {screen.view === "details" && current && (
        <section className={styles.panel}>
          <div className={styles.heading}>
            <h2>{current.number ?? "Invoice draft"}</h2>
            <p className={styles.recordStatus}>
              {statusLabels[current.status]} · {current.published ? "Public" : "Hidden"}
              {isInvoiceOverdue(current, today) && (
                <span className={styles.overdue}> · Overdue</span>
              )}
            </p>
          </div>
          {current.status === "draft" ? (
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.primary}
                disabled={busy}
                onClick={() => mutate("issue")}
              >
                Issue invoice
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => navigate({ view: "edit", id: current.id })}
              >
                Edit draft
              </button>
            </div>
          ) : (
            current.status !== "void" && (
              <div className={styles.publication}>
                <div>
                  <h3>Public visibility</h3>
                  <p>
                    {current.published
                      ? "Anyone can open this invoice or download its PDF from the public directory."
                      : "Publishing shares the full invoice, including the recipient name and note."}
                  </p>
                </div>
                <button
                  type="button"
                  className={current.published ? undefined : styles.primary}
                  disabled={busy}
                  onClick={() => mutate(current.published ? "unpublish" : "publish")}
                >
                  {current.published ? "Unpublish" : "Publish invoice"}
                </button>
              </div>
            )
          )}
          <div className={styles.actions}>
            {current.status === "issued" && (
              <button type="button" disabled={busy} onClick={() => mutate("send")}>
                Mark sent
              </button>
            )}
            {(current.status === "issued" || current.status === "sent") && (
              <button type="button" disabled={busy} onClick={() => mutate("pay")}>
                Mark paid
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => mutate("duplicate")}>
              Duplicate
            </button>
            {current.published && (
              <a className={styles.button} href={`/invoice/${current.number}`}>
                View public invoice
              </a>
            )}
            {current.number && current.status !== "void" && (
              <>
                <a className={styles.button} href={`${endpoint}/${current.id}/pdf`}>
                  Download PDF
                </a>
                <button
                  type="button"
                  className={styles.danger}
                  disabled={busy}
                  aria-expanded={confirmVoid}
                  onClick={() => setConfirmVoid(!confirmVoid)}
                >
                  Void invoice
                </button>
              </>
            )}
          </div>
          {confirmVoid && (
            <div className={styles.publication}>
              <p>
                Voiding keeps this invoice in the tracker and takes its public page and PDF offline.
              </p>
              <div className={styles.actions}>
                <button type="button" disabled={busy} onClick={() => setConfirmVoid(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className={styles.danger}
                  disabled={busy}
                  onClick={() => mutate("void")}
                >
                  Confirm void
                </button>
              </div>
            </div>
          )}
          <InvoicePreview document={current.document} number={current.number} preview />
        </section>
      )}
    </div>
  );
}
