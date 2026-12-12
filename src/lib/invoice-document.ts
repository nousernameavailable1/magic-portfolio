export const invoiceCurrencies = ["AED", "USD", "EUR", "GBP"] as const;
export const invoiceStatuses = ["draft", "issued", "sent", "paid", "void"] as const;
export const invoiceLimits = { title: 100, name: 80, description: 150, note: 500, items: 50 };

type Currency = (typeof invoiceCurrencies)[number];
export type InvoiceStatus = (typeof invoiceStatuses)[number];
type DiscountType = "none" | "fixed" | "percent";

export type InvoiceDiscount = { discountType: DiscountType; discount: string };

export type InvoiceForm = {
  title: string;
  sender: string;
  recipient: string;
  issueDate: string;
  dueDate: string;
  currency: Currency;
  items: {
    description: string;
    quantity: string;
    unitPrice: string;
    enabled?: boolean;
    preset?: boolean;
  }[];
  discountType: DiscountType;
  discount: string;
  vat: string;
  note: string;
};

export type InvoiceDocument = {
  title: string;
  sender: string;
  recipient: string;
  issueDate: string;
  dueDate: string;
  currency: Currency;
  items: { description: string; quantity: number; unitPrice: number; total: number }[];
  discountType: DiscountType;
  discountValue: number;
  vatRate: number;
  note: string;
  subtotal: number;
  discount: number;
  vat: number;
  total: number;
};

export type InvoiceRecord = {
  id: string;
  number: string | null;
  document: InvoiceDocument;
  source: "manual" | "ride";
  status: InvoiceStatus;
  revision: number;
  published: boolean;
};

export class InvoiceValidationError extends Error {}

export function invoiceToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Dubai" }).format(new Date());
}

function validDate(value: string) {
  if (!/^[2-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function inputText(value: unknown, label: string, max: number, required = false) {
  if (typeof value !== "string" || value.length > max) {
    throw new InvoiceValidationError(`${label} must be ${max} characters or fewer.`);
  }
  // biome-ignore lint/suspicious/noControlCharactersInRegex: Text may use line breaks and tabs, but must not contain other ASCII control characters.
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(value)) {
    throw new InvoiceValidationError(`${label} contains an unsupported control character.`);
  }
  const cleaned = value.trim();
  if (required && !cleaned) throw new InvoiceValidationError(`Enter ${label.toLowerCase()}.`);
  return cleaned;
}

function hundredths(value: unknown, label: string, max: number) {
  if (typeof value === "string" && /^\d{1,10}(\.\d{1,2})?$/.test(value)) {
    const [whole, fraction = ""] = value.split(".");
    const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (amount <= max) return amount;
  }
  throw new InvoiceValidationError(
    `${label} must be between 0 and ${max / 100}, with up to two decimal places.`,
  );
}

function percentOf(amount: number, basisPoints: number) {
  return Math.floor((amount * basisPoints + 5_000) / 10_000);
}

export function parseInvoiceDiscount(
  discountType: unknown,
  value: unknown,
  subtotal: number,
): Pick<InvoiceDocument, "discountType" | "discountValue" | "discount"> {
  if (discountType !== "none" && discountType !== "fixed" && discountType !== "percent") {
    throw new InvoiceValidationError("Choose a discount type.");
  }
  const discountValue =
    discountType === "none"
      ? 0
      : hundredths(value, "Discount", discountType === "fixed" ? subtotal : 10_000);
  const discount = discountType === "percent" ? percentOf(subtotal, discountValue) : discountValue;
  return { discountType, discountValue, discount };
}

export function parseInvoice(input: unknown): InvoiceDocument {
  if (!input || typeof input !== "object") throw new InvoiceValidationError("Invalid invoice.");
  const fields = input as Record<keyof InvoiceForm, unknown>;
  const title = inputText(fields.title, "An invoice title", invoiceLimits.title, true).replace(
    /\s+/g,
    " ",
  );
  const sender = inputText(fields.sender, "A sender name", invoiceLimits.name, true).replace(
    /\s+/g,
    " ",
  );
  const recipient = inputText(
    fields.recipient,
    "A recipient name",
    invoiceLimits.name,
    true,
  ).replace(/\s+/g, " ");
  const note = inputText(fields.note, "The note", invoiceLimits.note).replace(/\r\n?/g, "\n");

  const { currency, issueDate, dueDate } = fields;
  if (typeof issueDate !== "string" || !validDate(issueDate)) {
    throw new InvoiceValidationError("Choose a valid issue date.");
  }
  if (typeof dueDate !== "string" || (dueDate && (!validDate(dueDate) || dueDate < issueDate))) {
    throw new InvoiceValidationError("Choose a due date on or after the issue date.");
  }
  if (!invoiceCurrencies.some((supported) => supported === currency)) {
    throw new InvoiceValidationError("Choose a supported currency.");
  }
  if (
    !Array.isArray(fields.items) ||
    !fields.items.length ||
    fields.items.length > invoiceLimits.items
  ) {
    throw new InvoiceValidationError(`Add between 1 and ${invoiceLimits.items} line items.`);
  }

  const items = fields.items.map((item, index) => {
    const label = `Item ${index + 1}`;
    if (!item || typeof item !== "object") throw new InvoiceValidationError(`${label} is invalid.`);
    const description = inputText(
      item.description,
      `${label} description`,
      invoiceLimits.description,
    ).replace(/\s+/g, " ");
    if (!description)
      throw new InvoiceValidationError(`Enter a description for item ${index + 1}.`);
    if (typeof item.quantity !== "string" || !/^[1-9]\d{0,2}$/.test(item.quantity)) {
      throw new InvoiceValidationError(`${label} quantity must be a whole number from 1 to 999.`);
    }
    const quantity = Number(item.quantity);
    const unitPrice = hundredths(item.unitPrice, `${label} unit price`, 9_999_999);
    return { description, quantity, unitPrice, total: quantity * unitPrice };
  });

  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const { discountType, discountValue, discount } = parseInvoiceDiscount(
    fields.discountType,
    fields.discount,
    subtotal,
  );
  const vatRate = hundredths(fields.vat, "VAT rate", 10_000);
  const taxable = subtotal - discount;
  const vat = percentOf(taxable, vatRate);

  return {
    title,
    sender,
    recipient,
    issueDate,
    dueDate,
    currency: currency as Currency,
    items,
    discountType,
    discountValue,
    vatRate,
    note,
    subtotal,
    discount,
    vat,
    total: taxable + vat,
  };
}

export function invoiceForm(document?: InvoiceDocument): InvoiceForm {
  if (!document) {
    return {
      title: "",
      sender: "",
      recipient: "",
      issueDate: invoiceToday(),
      dueDate: "",
      currency: "AED",
      items: [{ description: "", quantity: "1", unitPrice: "" }],
      discountType: "none",
      discount: "0",
      vat: "0",
      note: "",
    };
  }

  return {
    ...document,
    discount: (document.discountValue / 100).toFixed(2),
    vat: String(document.vatRate / 100),
    items: document.items.map(({ description, quantity, unitPrice }) => ({
      description,
      quantity: String(quantity),
      unitPrice: (unitPrice / 100).toFixed(2),
    })),
  };
}

const moneyFormats = new Map(
  invoiceCurrencies.map((currency) => [
    currency,
    new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      currencyDisplay: "code",
    }),
  ]),
);
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

export function invoiceMoney(amount: number, currency: Currency) {
  const formatter = moneyFormats.get(currency);
  if (!formatter) throw new InvoiceValidationError("Unsupported currency.");
  return formatter.format(amount / 100);
}

export function invoiceDate(value: string) {
  return dateFormat.format(new Date(value));
}

export function invoiceTotals(document: InvoiceDocument) {
  const { currency, subtotal, discount, discountType, discountValue, vat, vatRate, total } =
    document;
  return [
    { label: "Subtotal", value: invoiceMoney(subtotal, currency) },
    ...(discountType === "none"
      ? []
      : [
          {
            label: discountType === "percent" ? `Discount (${discountValue / 100}%)` : "Discount",
            value: invoiceMoney(-discount, currency),
          },
        ]),
    { label: `VAT (${vatRate / 100}%)`, value: invoiceMoney(vat, currency) },
    { label: "Total", value: invoiceMoney(total, currency) },
  ];
}

export type AdminInvoiceSummary = Omit<InvoiceRecord, "document"> & {
  document: Pick<
    InvoiceDocument,
    "title" | "sender" | "recipient" | "currency" | "issueDate" | "dueDate" | "total"
  >;
};
export function isInvoiceOverdue({ status, document }: AdminInvoiceSummary, today: string) {
  return (
    (status === "issued" || status === "sent") &&
    Boolean(document.dueDate) &&
    document.dueDate < today
  );
}
