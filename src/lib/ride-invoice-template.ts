import {
  type InvoiceDiscount,
  type InvoiceForm,
  InvoiceValidationError,
  invoiceForm,
  invoiceLimits,
  invoiceToday,
  parseInvoice,
  parseInvoiceDiscount,
} from "./invoice-document";

export const rideInvoiceNoteLimit = invoiceLimits.note - "Rated 5/5 stars.\n\n".length;
export const editableRideRatings = [1, 2, 3, 4] as const;
export type EditableRideRating = (typeof editableRideRatings)[number];

const noDiscount: InvoiceDiscount = { discountType: "none", discount: "0" };
const fiveStarDiscount: InvoiceDiscount = { discountType: "percent", discount: "100" };
export const defaultRideDiscounts = { 1: noDiscount, 2: noDiscount, 3: noDiscount, 4: noDiscount };

export type RideInvoiceOptions = {
  dueInDays: number | null;
  includeRating: boolean;
  discounts: Record<EditableRideRating, InvoiceDiscount>;
};

export type RideInvoiceTemplate = Pick<
  InvoiceForm,
  "title" | "recipient" | "currency" | "vat" | "note"
> &
  RideInvoiceOptions & {
    items: (InvoiceForm["items"][number] & { enabled: boolean; preset: boolean })[];
  };

const originalPresetCount = 3;

const optionalItems = [
  ["“I know a shortcut” consulting fee", "8.00"],
  ["Passenger-side phantom braking", "5.00"],
  ["AUX cord licensing fee", "7.00"],
  ["Speed bump emotional damages", "6.00"],
  ["Front-seat climate treaty", "4.00"],
  ["Unscheduled karak stop", "10.00"],
  ["“I’m outside” grace period", "5.00"],
  ["Excessive door closure surcharge", "7.00"],
  ["“You can drop me here” last-minute rerouting", "6.00"],
  ["Passenger-side AC negotiations", "4.00"],
  ["Roundabout exit reconsideration", "5.00"],
  ["Unrequested traffic commentary", "3.00"],
  ["Speed camera moral support", "4.00"],
  ["Salik emotional processing fee", "4.50"],
  ["Airport goodbye loitering", "8.00"],
  ["Glovebox snack inventory discrepancy", "6.00"],
  ["Holding the grab handle with intent", "4.00"],
  ["Instruction to “just park anywhere”", "9.00"],
].map(([description, unitPrice]) => ({
  description,
  unitPrice,
  quantity: "1",
  enabled: false,
  preset: true,
}));

const optionalPresetDescriptions = new Set(
  optionalItems.map(({ description }) => description.toLowerCase()),
);

export function defaultRideInvoiceTemplate(driver: string): RideInvoiceTemplate {
  return {
    title: "Uber service",
    recipient: driver,
    currency: "AED",
    items: [
      {
        description: "Backseat navigation consultancy",
        quantity: "1",
        unitPrice: "15.00",
        enabled: true,
        preset: true,
      },
      {
        description: "Passenger playlist supervision",
        quantity: "1",
        unitPrice: "7.00",
        enabled: true,
        preset: true,
      },
      {
        description: "Emergency imaginary brake pedal",
        quantity: "1",
        unitPrice: "3.00",
        enabled: true,
        preset: true,
      },
      ...optionalItems,
    ],
    discounts: defaultRideDiscounts,
    vat: "0",
    note: "No payment is due.",
    dueInDays: null,
    includeRating: true,
  };
}

export function parseRideInvoiceTemplate(input: unknown): RideInvoiceTemplate {
  if (!input || typeof input !== "object") {
    throw new InvoiceValidationError("Enter the Uber invoice template.");
  }
  const candidate = input as Record<string, unknown>;
  const { dueInDays, includeRating } = candidate;
  if (
    dueInDays !== null &&
    (typeof dueInDays !== "number" ||
      !Number.isInteger(dueInDays) ||
      dueInDays < 0 ||
      dueInDays > 365)
  ) {
    throw new InvoiceValidationError("Days until due must be a whole number from 0 to 365.");
  }
  if (typeof includeRating !== "boolean") {
    throw new InvoiceValidationError("Choose whether to include the rating in the invoice note.");
  }

  const invoice = parseInvoice({
    ...candidate,
    ...noDiscount,
    sender: "Rider",
    issueDate: invoiceToday(),
    dueDate: "",
  });
  const { title, recipient, currency, items: validatedItems, vat, note } = invoiceForm(invoice);
  const submittedItems = candidate.items as { enabled?: unknown; preset?: unknown }[];
  const items = validatedItems.map((item, index) => {
    const { enabled, preset } = submittedItems[index];
    if (enabled !== undefined && typeof enabled !== "boolean") {
      throw new InvoiceValidationError("Choose whether to include each line item.");
    }
    if (preset !== undefined && typeof preset !== "boolean") {
      throw new InvoiceValidationError("Invalid preset line item.");
    }
    // Older templates stored the original preset rows first, even if their descriptions were edited.
    const legacyPreset =
      index < originalPresetCount || optionalPresetDescriptions.has(item.description.toLowerCase());
    return { ...item, enabled: enabled ?? true, preset: preset ?? legacyPreset };
  });
  // Older templates had no inclusion flags. Keep their lines and add the optional defaults once.
  if (submittedItems.every(({ enabled }) => enabled === undefined)) {
    const descriptions = new Set(items.map(({ description }) => description.toLowerCase()));
    items.push(
      ...optionalItems
        .filter(({ description }) => !descriptions.has(description.toLowerCase()))
        .slice(0, invoiceLimits.items - items.length),
    );
  }
  if (items.length > invoiceLimits.items) {
    throw new InvoiceValidationError(`Use up to ${invoiceLimits.items} line items.`);
  }
  if (!items.some(({ enabled }) => enabled)) {
    throw new InvoiceValidationError("Enable at least one line item.");
  }
  const activeSubtotal = invoice.items.reduce(
    (total, item, index) => total + (items[index].enabled ? item.total : 0),
    0,
  );
  const savedDiscounts = candidate.discounts as
    | Record<string, Partial<InvoiceDiscount> | undefined>
    | undefined;
  const discounts = { ...defaultRideDiscounts };
  for (const stars of editableRideRatings) {
    // Templates saved before per-rating discounts used one rule for all four ratings.
    const rule = savedDiscounts === undefined ? candidate : savedDiscounts?.[stars];
    try {
      const { discountType, discountValue } = parseInvoiceDiscount(
        rule?.discountType,
        rule?.discount,
        activeSubtotal,
      );
      discounts[stars] = { discountType, discount: (discountValue / 100).toFixed(2) };
    } catch (error) {
      if (error instanceof InvoiceValidationError) {
        throw new InvoiceValidationError(`Check the ${stars}-star discount. ${error.message}`);
      }
      throw error;
    }
  }
  if (includeRating && note.length > rideInvoiceNoteLimit) {
    throw new InvoiceValidationError(
      `Use up to ${rideInvoiceNoteLimit} note characters with the rating included.`,
    );
  }
  return {
    title,
    recipient,
    currency,
    items,
    discounts,
    vat,
    note,
    dueInDays,
    includeRating,
  };
}

export function rideInvoiceDocument(template: RideInvoiceTemplate, sender: string, stars: number) {
  const rating = editableRideRatings.find((value) => value === stars);
  const discount = rating ? template.discounts[rating] : fiveStarDiscount;
  if (!rating && stars !== 5)
    throw new InvoiceValidationError("Choose a rating from 1 to 5 stars.");

  const issueDate = invoiceToday();
  const due = new Date(issueDate);
  due.setUTCDate(due.getUTCDate() + (template.dueInDays ?? 0));
  const note = template.includeRating
    ? [`Rated ${stars}/5 stars.`, template.note].filter(Boolean).join("\n\n")
    : template.note;

  return parseInvoice({
    ...template,
    items: template.items.filter(({ enabled }) => enabled),
    sender,
    issueDate,
    dueDate: template.dueInDays === null ? "" : due.toISOString().slice(0, 10),
    ...discount,
    note,
  });
}
