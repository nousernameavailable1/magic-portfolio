import "server-only";

import { createRequire } from "node:module";
import { join } from "node:path";
import { type InvoiceDocument, invoiceDate, invoiceMoney, invoiceTotals } from "./invoice-document";

// PDFKit 0.20 selects its Node build through the CommonJS export.
const PDFDocument = createRequire(import.meta.url)("pdfkit") as typeof import("pdfkit");

const ink = "#162823";
const muted = "#475C53";
const accent = "#12694E";
const line = "#CFDED7";
const tint = "#EAF5EF";
const margin = 46;

async function renderInvoicePdf(number: string, invoice: InvoiceDocument) {
  const pdf = new PDFDocument({
    size: "A4",
    font: join(process.cwd(), "src/resources/fonts/Geist-Regular.ttf"),
    bufferPages: true,
    margins: { top: margin, left: margin, right: margin, bottom: 62 },
    info: { Title: `${number} - ${invoice.title}` },
  });
  const chunks: Buffer[] = [];
  const complete = new Promise<Buffer>((resolve, reject) => {
    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });
  const width = pdf.page.width - margin * 2;
  const right = margin + width;
  const bottom = pdf.page.height - pdf.page.margins.bottom;
  const descriptionWidth = width - 250;
  const quantityX = margin + descriptionWidth + 12;
  const rateX = right - 208;
  const amountX = right - 100;

  const style = (size: number, color = ink) => pdf.fontSize(size).fillColor(color);
  const rule = (y: number) => pdf.moveTo(margin, y).lineTo(right, y).strokeColor(line).stroke();
  const rightText = (text: string, x: number, y: number, cellWidth: number) =>
    pdf.text(text, x, y, { width: cellWidth, align: "right" });

  const tableHeader = (y: number) => {
    pdf.roundedRect(margin, y, width, 26, 4).fill(tint);
    style(8, accent).text("DESCRIPTION", margin + 9, y + 8);
    rightText("QTY", quantityX, y + 8, 28);
    rightText("UNIT PRICE", rateX, y + 8, 92);
    rightText("AMOUNT", amountX, y + 8, 91);
    return y + 28;
  };

  pdf.rect(margin, margin, 22, 3).fill(accent);
  style(10, accent).text("INVOICE", margin, margin + 14);
  rightText(number, right - 180, margin + 14, 180);
  style(29).text(invoice.title, margin, margin + 36, { width });

  const infoY = pdf.y + 20;
  const columnWidth = (width - 28) / 3;
  const recipientX = margin + columnWidth + 14;
  const dateX = recipientX + columnWidth + 14;
  style(8, muted).text("FROM", margin, infoY);
  style(11).text(invoice.sender, margin, infoY + 15, { width: columnWidth });
  const senderEnd = pdf.y;
  style(8, muted).text("BILL TO", recipientX, infoY);
  style(11).text(invoice.recipient, recipientX, infoY + 15, { width: columnWidth });
  const recipientEnd = pdf.y;
  style(8, muted).text("ISSUED", dateX, infoY);
  style(11).text(invoiceDate(invoice.issueDate), dateX, infoY + 15, { width: columnWidth });
  if (invoice.dueDate) {
    style(8, muted).text("DUE", dateX, pdf.y + 9);
    style(11).text(invoiceDate(invoice.dueDate), dateX, pdf.y + 3, { width: columnWidth });
  }

  let y = tableHeader(Math.max(senderEnd, recipientEnd, pdf.y) + 24);
  for (const item of invoice.items) {
    style(10);
    const height = Math.max(
      32,
      pdf.heightOfString(item.description, { width: descriptionWidth - 10 }) + 18,
    );
    if (y + height > bottom) {
      pdf.addPage();
      style(10, accent).text(number, margin, margin);
      y = tableHeader(margin + 25);
    }
    style(10).text(item.description, margin + 9, y + 8, { width: descriptionWidth - 10 });
    rightText(String(item.quantity), quantityX, y + 8, 28);
    rightText(invoiceMoney(item.unitPrice, invoice.currency), rateX, y + 8, 92);
    rightText(invoiceMoney(item.total, invoice.currency), amountX, y + 8, 91);
    y += height;
    rule(y);
  }

  const totals = invoiceTotals(invoice);
  if (y + 42 + totals.length * 24 > bottom) {
    pdf.addPage();
    style(10, accent).text(number, margin, margin);
    y = margin + 15;
  }
  y += 16;
  for (const { label, value } of totals) {
    const isTotal = label === "Total";
    if (isTotal) pdf.roundedRect(right - 253, y - 6, 253, 30, 4).fill(tint);
    style(isTotal ? 12 : 10, isTotal ? accent : ink).text(label, right - 243, y);
    rightText(value, right - 130, y, 121);
    y += 24;
  }

  if (invoice.note) {
    if (y + 70 > bottom) {
      pdf.addPage();
      style(10, accent).text(number, margin, margin);
      y = margin + 20;
    }
    style(8, muted).text("NOTE", margin, y + 13);
    style(10).text(invoice.note, margin, y + 30, { width, lineGap: 3 });
  }

  const { count } = pdf.bufferedPageRange();
  for (let page = 0; page < count; page++) {
    pdf.switchToPage(page);
    const footer = pdf.page.height - margin + 6;
    const bottomMargin = pdf.page.margins.bottom;
    pdf.page.margins.bottom = 0;
    rule(footer - 10);
    style(8, muted).text(number, margin, footer);
    rightText(`${page + 1} / ${count}`, right - 80, footer, 80);
    pdf.page.margins.bottom = bottomMargin;
  }
  pdf.end();
  return complete;
}

export async function invoicePdfResponse(number: string, document: InvoiceDocument) {
  const bytes = await renderInvoicePdf(number, document);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${number}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
