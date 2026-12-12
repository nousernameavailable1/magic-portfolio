"use client";

import { InvoicePreview } from "@/components/invoices/InvoicePreview";
import {
  type InvoiceDiscount,
  type InvoiceDocument,
  type InvoiceForm,
  invoiceCurrencies,
  invoiceForm,
  invoiceLimits,
  parseInvoice,
} from "@/lib/invoice-document";
import {
  type EditableRideRating,
  type RideInvoiceOptions,
  type RideInvoiceTemplate,
  defaultRideDiscounts,
  editableRideRatings,
  parseRideInvoiceTemplate,
  rideInvoiceDocument,
  rideInvoiceNoteLimit,
} from "@/lib/ride-invoice-template";
import { type FormEvent, useEffect, useRef, useState } from "react";
import styles from "./invoice-manager.module.scss";

const blankItem = { description: "", quantity: "1", unitPrice: "" };
const invoiceTemplates = [
  { id: "ride", label: "Uber service", title: "Uber invoice", description: "Uber fare" },
];

function DiscountFields({
  rule,
  currency,
  onChange,
}: {
  rule: InvoiceDiscount;
  currency: InvoiceForm["currency"];
  onChange: (rule: InvoiceDiscount) => void;
}) {
  return (
    <>
      <label>
        Discount type
        <select
          value={rule.discountType}
          onChange={(event) =>
            onChange({
              ...rule,
              discountType: event.target.value as InvoiceDiscount["discountType"],
            })
          }
        >
          <option value="none">None</option>
          <option value="fixed">Fixed amount</option>
          <option value="percent">Percentage</option>
        </select>
      </label>
      {rule.discountType !== "none" && (
        <label>
          {rule.discountType === "fixed" ? `Discount amount (${currency})` : "Discount (%)"}
          <input
            required
            type="number"
            min="0"
            step="0.01"
            max={rule.discountType === "percent" ? 100 : undefined}
            value={rule.discount}
            onChange={(event) => onChange({ ...rule, discount: event.target.value })}
          />
        </label>
      )}
    </>
  );
}

export function InvoiceEditor({
  initialDocument,
  onDirtyChange,
  senderName,
  busy,
  onSave,
  rideTemplate,
}: {
  onDirtyChange?: (dirty: boolean) => void;
  initialDocument?: InvoiceDocument;
  senderName: string;
  busy: boolean;
  onSave: (form: InvoiceForm, options: RideInvoiceOptions) => void;
  rideTemplate?: RideInvoiceTemplate;
}) {
  const [form, setForm] = useState<InvoiceForm>(() => ({
    ...invoiceForm(initialDocument),
    ...rideTemplate,
  }));
  const [options, setOptions] = useState<RideInvoiceOptions>(() => ({
    dueInDays: rideTemplate?.dueInDays ?? null,
    includeRating: rideTemplate?.includeRating ?? true,
    discounts: rideTemplate?.discounts ?? defaultRideDiscounts,
  }));
  const initial = useRef(JSON.stringify(form));
  useEffect(() => {
    onDirtyChange?.(JSON.stringify(form) !== initial.current);
  }, [form, onDirtyChange]);
  const [previewStars, setPreviewStars] = useState(4);
  const [itemIds, setItemIds] = useState(() => form.items.map((_, index) => index));
  const nextItemId = useRef(itemIds.length);
  const [preview, setPreview] = useState<InvoiceDocument | null>(null);
  const [error, setError] = useState("");

  function applyTemplate(id: string) {
    const template = invoiceTemplates.find((option) => option.id === id);
    if (!template) return;

    setForm((current) => {
      const blankIndex = current.items.findIndex((item) => !item.description.trim());
      return {
        ...current,
        title: current.title.trim() ? current.title : template.title,
        sender: current.sender.trim() ? current.sender : senderName,
        items: current.items.map((item, index) =>
          index === blankIndex ? { ...item, description: template.description } : item,
        ),
      };
    });
    setPreview(null);
    setError("");
  }

  function change<Key extends keyof InvoiceForm>(key: Key, value: InvoiceForm[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
    setPreview(null);
    setError("");
  }

  function changeItem<Key extends keyof InvoiceForm["items"][number]>(
    index: number,
    key: Key,
    value: InvoiceForm["items"][number][Key],
  ) {
    change(
      "items",
      form.items.map((item, itemIndex) => (itemIndex === index ? { ...item, [key]: value } : item)),
    );
  }

  function changeRideDiscount(stars: EditableRideRating, rule: InvoiceDiscount) {
    setOptions((current) => ({ ...current, discounts: { ...current.discounts, [stars]: rule } }));
    setPreview(null);
    setError("");
  }

  function validate(stars = previewStars) {
    try {
      if (!rideTemplate) return parseInvoice(form);
      return rideInvoiceDocument(
        parseRideInvoiceTemplate({ ...form, ...options }),
        "Sample passenger",
        stars,
      );
    } catch (error) {
      setError(error instanceof Error ? error.message : "Check the invoice details.");
      return null;
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (validate()) onSave(form, options);
  }

  const noteField = (
    <label className={styles.wideField}>
      Note (optional)
      <textarea
        rows={3}
        maxLength={
          rideTemplate && options.includeRating ? rideInvoiceNoteLimit : invoiceLimits.note
        }
        value={form.note}
        onChange={(event) => change("note", event.target.value)}
      />
    </label>
  );

  const previewButton = (
    <button
      type="button"
      disabled={busy}
      aria-expanded={Boolean(preview)}
      onClick={() => setPreview(preview ? null : validate())}
    >
      {preview ? "Hide preview" : "Preview invoice"}
    </button>
  );

  return (
    <form className={styles.editor} onSubmit={submit}>
      <header className={styles.heading}>
        <h2>
          {rideTemplate ? "Invoice template" : initialDocument ? "Edit draft" : "New invoice"}
        </h2>
        {!initialDocument && !rideTemplate && (
          <label className={styles.templateControl}>
            Apply template
            <select
              value=""
              disabled={busy}
              onChange={(event) => applyTemplate(event.target.value)}
            >
              <option value="" disabled>
                Choose a template
              </option>
              {invoiceTemplates.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      <fieldset className={styles.editorFields} disabled={busy}>
        <legend>Invoice details</legend>
        <div className={styles.fieldGrid}>
          <label className={styles.wideField}>
            Invoice title
            <input
              required
              maxLength={invoiceLimits.title}
              value={form.title}
              placeholder="e.g. Unauthorized fry consumption"
              onChange={(event) => change("title", event.target.value)}
            />
          </label>
          {rideTemplate ? (
            <div className={styles.templateSender}>
              <strong>Sender</strong>
              <p>Name supplied by the passenger</p>
            </div>
          ) : (
            <label>
              Sender
              <input
                required
                maxLength={invoiceLimits.name}
                value={form.sender}
                onChange={(event) => change("sender", event.target.value)}
              />
            </label>
          )}
          <label>
            Recipient
            <input
              required
              maxLength={invoiceLimits.name}
              value={form.recipient}
              onChange={(event) => change("recipient", event.target.value)}
            />
          </label>
          {rideTemplate ? (
            <label>
              Days until due (optional)
              <input
                type="number"
                min={0}
                max={365}
                value={options.dueInDays ?? ""}
                onChange={(event) => {
                  const value = event.target.value;
                  setOptions({ ...options, dueInDays: value === "" ? null : Number(value) });
                  setPreview(null);
                }}
              />
            </label>
          ) : (
            <>
              <label>
                Issue date
                <input
                  type="date"
                  required
                  value={form.issueDate}
                  onChange={(event) => change("issueDate", event.target.value)}
                />
              </label>
              <label>
                Due date (optional)
                <input
                  type="date"
                  min={form.issueDate}
                  value={form.dueDate}
                  onChange={(event) => change("dueDate", event.target.value)}
                />
              </label>
            </>
          )}
          <label>
            Currency
            <select
              value={form.currency}
              onChange={(event) =>
                change("currency", event.target.value as InvoiceForm["currency"])
              }
            >
              {invoiceCurrencies.map((currency) => (
                <option key={currency}>{currency}</option>
              ))}
            </select>
          </label>
        </div>
      </fieldset>

      <fieldset className={styles.editorFields} disabled={busy}>
        <legend>Line items</legend>
        {rideTemplate && (
          <p className={styles.fieldHint}>
            Only enabled items appear on generated invoices and count toward the total.
          </p>
        )}
        {form.items.map((item, index) => (
          <div className={styles.lineItem} key={itemIds[index]}>
            <div className={styles.lineItemDescription}>
              <label>
                Description
                <input
                  required
                  maxLength={invoiceLimits.description}
                  value={item.description}
                  onChange={(event) => changeItem(index, "description", event.target.value)}
                />
              </label>
            </div>
            <label>
              Quantity
              <input
                required
                type="number"
                min="1"
                max="999"
                value={item.quantity}
                onChange={(event) => changeItem(index, "quantity", event.target.value)}
              />
            </label>
            <label>
              Unit price
              <input
                required
                type="number"
                min="0"
                max="99999.99"
                step="0.01"
                value={item.unitPrice}
                onChange={(event) => changeItem(index, "unitPrice", event.target.value)}
              />
            </label>
            {(rideTemplate || form.items.length > 1) && (
              <div className={styles.lineItemActions}>
                {rideTemplate && (
                  <label className={styles.lineItemToggle}>
                    <input
                      aria-label={`Enable line ${index + 1}`}
                      type="checkbox"
                      checked={item.enabled ?? true}
                      onChange={(event) => changeItem(index, "enabled", event.target.checked)}
                    />
                    Enable
                  </label>
                )}
                {!item.preset && form.items.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove line item ${index + 1}`}
                    onClick={() => {
                      setItemIds(itemIds.filter((_, itemIndex) => itemIndex !== index));
                      change(
                        "items",
                        form.items.filter((_, itemIndex) => itemIndex !== index),
                      );
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
        <button
          type="button"
          disabled={form.items.length >= invoiceLimits.items}
          onClick={() => {
            setItemIds([...itemIds, nextItemId.current++]);
            change("items", [
              ...form.items,
              rideTemplate ? { ...blankItem, enabled: true, preset: false } : blankItem,
            ]);
          }}
        >
          Add line item
        </button>
      </fieldset>

      <fieldset className={styles.editorFields} disabled={busy}>
        <legend>{rideTemplate ? "Discount and VAT" : "Discount, VAT and note"}</legend>
        {rideTemplate && (
          <>
            <div className={styles.ratingDiscounts}>
              {editableRideRatings.map((stars) => (
                <fieldset className={styles.ratingDiscount} key={stars}>
                  <legend>
                    {stars} {stars === 1 ? "star" : "stars"}
                  </legend>
                  <DiscountFields
                    rule={options.discounts[stars]}
                    currency={form.currency}
                    onChange={(rule) => changeRideDiscount(stars, rule)}
                  />
                </fieldset>
              ))}
            </div>
            <p className={styles.fiveStarDiscount}>
              <strong>5 stars</strong> · 100% off
            </p>
          </>
        )}
        <div className={styles.fieldGrid}>
          {!rideTemplate && (
            <DiscountFields
              rule={form}
              currency={form.currency}
              onChange={({ discountType, discount }) => {
                setForm((current) => ({ ...current, discountType, discount }));
                setPreview(null);
                setError("");
              }}
            />
          )}
          <div>
            <label>
              VAT (%)
              <input
                required
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.vat}
                onChange={(event) => change("vat", event.target.value)}
              />
            </label>
            {rideTemplate && (
              <p className={styles.fieldHint}>VAT applies to the amount after the discount.</p>
            )}
          </div>
          {!rideTemplate && noteField}
        </div>
      </fieldset>
      {rideTemplate && (
        <fieldset className={styles.editorFields} disabled={busy}>
          <legend>Note on the invoice</legend>
          <div className={styles.fieldGrid}>
            <div>
              <label>
                Include rating in note
                <select
                  value={options.includeRating ? "yes" : "no"}
                  onChange={(event) => {
                    setOptions({ ...options, includeRating: event.target.value === "yes" });
                    setPreview(null);
                    setError("");
                  }}
                >
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </label>
              <p className={styles.fieldHint}>
                Adds a line like “Rated 3/5 stars.” above the saved note.
              </p>
            </div>
            {noteField}
          </div>
        </fieldset>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={busy}>
          {rideTemplate ? "Save template" : "Save draft"}
        </button>
        {!rideTemplate && previewButton}
      </div>
      {rideTemplate && (
        <fieldset className={styles.editorFields} disabled={busy}>
          <legend>Test the template</legend>
          <p className={styles.fieldHint}>
            Choose a sample rating to see how the current template looks. This rating only affects
            the preview. Use Save template to apply your changes to future invoices.
          </p>
          <div className={styles.previewControls}>
            <label>
              Sample rating
              <select
                value={previewStars}
                onChange={(event) => {
                  const stars = Number(event.target.value);
                  setPreviewStars(stars);
                  if (preview) setPreview(validate(stars));
                }}
              >
                {[1, 2, 3, 4, 5].map((stars) => (
                  <option key={stars} value={stars}>
                    {stars} {stars === 1 ? "star" : "stars"}
                  </option>
                ))}
              </select>
            </label>
            {previewButton}
          </div>
        </fieldset>
      )}
      {preview && <InvoicePreview document={preview} preview />}
    </form>
  );
}
