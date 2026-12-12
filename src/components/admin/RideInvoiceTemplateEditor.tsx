"use client";

import type { InvoiceForm } from "@/lib/invoice-document";
import type { RideInvoiceOptions, RideInvoiceTemplate } from "@/lib/ride-invoice-template";
import { useState } from "react";
import { InvoiceEditor } from "./InvoiceEditor";
import styles from "./invoice-manager.module.scss";

export function RideInvoiceTemplateEditor({ template }: { template: RideInvoiceTemplate }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function saveTemplate(form: InvoiceForm, options: RideInvoiceOptions) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/uber/invoices", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template: { ...form, ...options } }),
      });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        throw new Error(result.error ?? "Could not save the invoice template.");
      }
      setNotice("Template saved.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the invoice template.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={styles.panel}>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {notice && <output className={styles.notice}>{notice}</output>}
      <InvoiceEditor rideTemplate={template} senderName="" busy={saving} onSave={saveTemplate} />
    </section>
  );
}
