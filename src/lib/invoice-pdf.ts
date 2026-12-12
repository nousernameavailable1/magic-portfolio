import "server-only";

import { createRequire } from "node:module";
import { join } from "node:path";
import { Readable } from "node:stream";
import { type InvoiceDocument, invoiceDate, invoiceMoney, invoiceTotals } from "./invoice-document";

// PDFKit 0.20 selects its Node build through the CommonJS export.
const PDFDocument = createRequire(import.meta.url)("pdfkit") as typeof import("pdfkit");

const ink = "#162823";
const muted = "#475C53";
const accent = "#12694E";
const line = "#CFDED7";
const tint = "#EAF5EF";
const margin = 46;

const fonts = join(process.cwd(), "src/resources/fonts");
const latin = join(fonts, "Geist-Regular.ttf");
const arabic = join(fonts, "notosansarabic.ttf");
const chinese = join(fonts, "notosanssc.ttf");
const emoji = join(fonts, "notoemoji.ttf");
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

function fontFor(cluster: string) {
  if (/[\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(cluster)) return emoji;
  if (/\p{Script=Arabic}/u.test(cluster)) return arabic;
  if (/[\p{Script=Han}\u3000-\u303f\uff01-\uff60]/u.test(cluster)) return chinese;
  return latin;
}

type Run = { font: string; text: string; width: number };
type Line = { runs: Run[]; height: number };

// Keep script runs intact for shaping. Only split a word at a grapheme boundary
// if it cannot fit by itself (including text without spaces).
function measure(pdf: PDFKit.PDFDocument, text: string, size: number, maxWidth: number) {
  function shape(value: string): Line {
    const runs: Run[] = [];
    for (const { segment } of graphemes.segment(value)) {
      const previous = runs.at(-1);
      const font = fontFor(segment);
      if (previous && (previous.font === font || segment === " ")) previous.text += segment;
      else runs.push({ font, text: segment, width: 0 });
    }
    for (const run of runs)
      run.width = pdf
        .font(run.font)
        .fontSize(size)
        .widthOfString(run.text, { features: run.font === arabic ? [] : undefined });
    return { runs, height: size * (runs.some((run) => run.font === arabic) ? 1.95 : 1.5) };
  }
  const fits = (value: string) =>
    shape(value).runs.reduce((sum, run) => sum + run.width, 0) <= maxWidth;
  const lines: Line[] = [];
  for (const paragraph of text.replace(/\t/g, "    ").split("\n")) {
    let current = "";
    for (const word of paragraph.match(/\S+\s*|\s+/gu) ?? []) {
      if (current && !fits((current + word).trimEnd())) {
        lines.push(shape(current.trimEnd()));
        current = "";
      }
      if (current || fits(word.trimEnd())) current += word;
      else {
        for (const { segment } of graphemes.segment(word.trimEnd())) {
          if (current && !fits(current + segment)) {
            lines.push(shape(current));
            current = "";
          }
          current += segment;
        }
        current += word.slice(word.trimEnd().length);
      }
    }
    lines.push(shape(current.trimEnd()));
  }
  return lines;
}

function heightOf(lines: Line[]) {
  return lines.reduce((height, line) => height + line.height, 0);
}

function renderInvoicePdf(number: string, invoice: InvoiceDocument) {
  const pdf = new PDFDocument({
    size: "A4",
    font: latin,
    margins: { top: margin, left: margin, right: margin, bottom: 62 },
    info: { Title: `${number} - ${invoice.title}` },
  });
  const width = pdf.page.width - margin * 2;
  const right = margin + width;
  const bottom = pdf.page.height - pdf.page.margins.bottom;
  const descriptionWidth = width - 250;
  const quantityX = margin + descriptionWidth + 12;
  const rateX = right - 208;
  const amountX = right - 100;

  let size = 10;
  const style = (points: number, color = ink) => {
    size = points;
    return pdf.font(latin).fontSize(points).fillColor(color);
  };
  const rule = (y: number) => pdf.moveTo(margin, y).lineTo(right, y).strokeColor(line).stroke();
  const rightText = (text: string, x: number, y: number, cellWidth: number) => {
    const measured = pdf.widthOfString(text);
    const scale = Math.min(1, cellWidth / measured);
    pdf
      .fontSize(size * scale)
      .text(text, x + cellWidth - measured * scale, y, { lineBreak: false })
      .fontSize(size);
  };

  function draw(lines: Line[], x: number, top: number, points: number) {
    let y = top;
    pdf.fillColor(ink).fontSize(points);
    for (const line of lines) {
      let offset = x;
      for (const run of line.runs) {
        pdf.font(run.font).text(run.text, offset, y + line.height * 0.73, {
          lineBreak: false,
          baseline: "alphabetic",
          features: run.font === arabic ? [] : undefined,
        });
        offset += run.width;
      }
      y += line.height;
    }
    return y;
  }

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
  const infoY = draw(measure(pdf, invoice.title, 29, width), margin, margin + 36, 29) + 20;
  const columnWidth = (width - 28) / 3;
  const recipientX = margin + columnWidth + 14;
  const dateX = recipientX + columnWidth + 14;
  style(8, muted).text("FROM", margin, infoY);
  const senderEnd = draw(measure(pdf, invoice.sender, 11, columnWidth), margin, infoY + 15, 11);
  style(8, muted).text("BILL TO", recipientX, infoY);
  const recipientEnd = draw(
    measure(pdf, invoice.recipient, 11, columnWidth),
    recipientX,
    infoY + 15,
    11,
  );
  style(8, muted).text("ISSUED", dateX, infoY);
  style(11).text(invoiceDate(invoice.issueDate), dateX, infoY + 15, { width: columnWidth });
  if (invoice.dueDate) {
    style(8, muted).text("DUE", dateX, pdf.y + 9);
    style(11).text(invoiceDate(invoice.dueDate), dateX, pdf.y + 3, { width: columnWidth });
  }

  // Preflight the small list of row positions for page totals. PDFKit can then
  // flush each completed page and the response can consume its stream directly.
  let y = Math.max(senderEnd, recipientEnd, pdf.y) + 24;
  const pages: Array<Array<() => void>> = [[]];
  const place = (drawBlock: () => void) => pages[pages.length - 1].push(drawBlock);
  function nextPage() {
    pages.push([
      () => {
        style(10, accent).text(number, margin, margin);
      },
    ]);
    y = margin + 25;
  }
  for (const [index, item] of invoice.items.entries()) {
    const lines = measure(pdf, item.description, 10, descriptionWidth - 12);
    const height = Math.max(32, heightOf(lines) + 18);
    const newPage = y + height + (index === 0 ? 28 : 0) > bottom;
    if (newPage) nextPage();
    if (index === 0 || newPage) {
      const headerY = y;
      place(() => tableHeader(headerY));
      y += 28;
    }
    const rowY = y;
    place(() => {
      draw(lines, margin + 9, rowY + 8, 10);
      style(10);
      rightText(String(item.quantity), quantityX, rowY + 8, 28);
      rightText(invoiceMoney(item.unitPrice, invoice.currency), rateX, rowY + 8, 92);
      rightText(invoiceMoney(item.total, invoice.currency), amountX, rowY + 8, 91);
      rule(rowY + height);
    });
    y += height;
  }

  const totals = invoiceTotals(invoice);
  if (y + 42 + totals.length * 24 > bottom) nextPage();
  y += 16;
  for (const { label, value } of totals) {
    const rowY = y;
    place(() => {
      const isTotal = label === "Total";
      if (isTotal) pdf.roundedRect(right - 253, rowY - 6, 253, 30, 4).fill(tint);
      style(isTotal ? 12 : 10, isTotal ? accent : ink).text(label, right - 243, rowY);
      rightText(value, right - 130, rowY, 121);
    });
    y += 24;
  }

  if (invoice.note) {
    const lines = measure(pdf, invoice.note, 10, width);
    const height = heightOf(lines) + 30;
    if (y + height > bottom && height <= bottom - margin - 25) nextPage();
    for (const [index, line] of lines.entries()) {
      const overflow = y + line.height + (index === 0 ? 30 : 0) > bottom;
      if (overflow) nextPage();
      if (index === 0 || overflow) {
        const labelY = y + 13;
        place(() => {
          style(8, muted).text(index === 0 ? "NOTE" : "NOTE (CONTINUED)", margin, labelY);
        });
        y += 30;
      }
      const lineY = y;
      place(() => draw([line], margin, lineY, 10));
      y += line.height;
    }
  }

  for (const [page, blocks] of pages.entries()) {
    if (page) pdf.addPage();
    for (const block of blocks) block();
    const footer = pdf.page.height - margin + 6;
    const bottomMargin = pdf.page.margins.bottom;
    pdf.page.margins.bottom = 0;
    rule(footer - 10);
    style(8, muted).text(number, margin, footer);
    rightText(`${page + 1} / ${pages.length}`, right - 80, footer, 80);
    pdf.page.margins.bottom = bottomMargin;
  }
  const stream = Readable.toWeb(pdf as unknown as Readable) as ReadableStream<Uint8Array>;
  pdf.end();
  return stream;
}

export async function invoicePdfResponse(number: string, document: InvoiceDocument) {
  return new Response(renderInvoicePdf(number, document), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${number}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
