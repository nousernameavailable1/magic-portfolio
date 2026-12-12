import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

// Load the server module without a Next runtime or a live database.
function compiled(name) {
  const source = readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
  return ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}
const url = (js) => `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`;
const documents = url(compiled("invoice-document"));
const { invoiceForm, parseInvoice } = await import(documents);
const { invoicePdfResponse } = await import(
  url(
    compiled("invoice-pdf")
      .replace('import "server-only";', "")
      .replace('"./invoice-document"', JSON.stringify(documents))
      .replace("import.meta.url", JSON.stringify(import.meta.url)),
  )
);

test("maximum invoice streams paginated amounts, multilingual text and a long note", async () => {
  const invoice = parseInvoice({
    ...invoiceForm(),
    title: "Invoice 2026",
    sender: "محمد علي",
    recipient: "王小明 🙂",
    items: Array.from({ length: 50 }, (_, i) => ({
      description: i === 0 ? "Website design • تصميم • 网站设计 🎉" : "W".repeat(150),
      quantity: "999",
      unitPrice: "99999.99",
    })),
    vat: "100",
    note: "Payment notes\n" + "Test\n".repeat(96) + "Done",
  });
  const response = await invoicePdfResponse("INV-2026-0001", invoice);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  const bytes = Buffer.from(await response.arrayBuffer());
  const text = bytes.toString("latin1");
  assert.match(text, /^%PDF-/);
  assert.match(text, /%%EOF\s*$/);
  assert.ok((text.match(/\/Type \/Page\b/g) ?? []).length > 5);
  for (const font of ["Geist", "NotoSansArabic", "NotoSansSC", "NotoEmoji"])
    assert.ok(text.includes(font), font);
});
