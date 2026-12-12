"use client";

import { useEffect, useState } from "react";
import styles from "./wall.module.scss";

const endpoint = "/api/admin/uber/invoices";

async function readSetting(response: Response, fallback: string) {
  const data = (await response.json()) as { enabled?: boolean; error?: string };
  if (!response.ok || typeof data.enabled !== "boolean") throw new Error(data.error ?? fallback);
  return data.enabled;
}

export function RideInvoiceSwitch() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal })
      .then((response) => readSetting(response, "Could not load the invoice setting."))
      .then(setEnabled)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setError(error instanceof Error ? error.message : "Could not load the invoice setting.");
        }
      });
    return () => controller.abort();
  }, []);

  async function update(next: boolean) {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      setEnabled(await readSetting(response, "Could not save the invoice setting."));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the invoice setting.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.rideInvoiceSettings}>
      <label className={styles.rideInvoiceSwitch}>
        <input
          type="checkbox"
          role="switch"
          aria-checked={enabled ?? false}
          checked={enabled ?? false}
          disabled={enabled === null || saving}
          onChange={(event) => void update(event.target.checked)}
        />
        Automatic Uber invoices
      </label>
      <span className={styles.rideInvoiceHint}>
        Create an invoice when a passenger includes a name.
      </span>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
