import {
  type InvoiceDocument,
  invoiceDate,
  invoiceMoney,
  invoiceTotals,
} from "@/lib/invoice-document";
import styles from "./invoice.module.scss";

export function InvoicePreview({
  document,
  number,
  preview = false,
}: {
  document: InvoiceDocument;
  number?: string | null;
  preview?: boolean;
}) {
  const Heading = preview ? "h3" : "h1";

  return (
    <article className={styles.document}>
      <header className={styles.documentHeader}>
        <div className={styles.documentLabel}>
          <span>Invoice</span>
          <span>{number ?? "Draft"}</span>
        </div>
        <Heading className={styles.documentTitle}>{document.title}</Heading>
        <dl className={styles.details}>
          <div>
            <dt>From</dt>
            <dd>{document.sender}</dd>
          </div>
          <div>
            <dt>Bill to</dt>
            <dd>{document.recipient}</dd>
          </div>
          <div>
            <dt>Issued</dt>
            <dd>
              <time dateTime={document.issueDate}>{invoiceDate(document.issueDate)}</time>
            </dd>
          </div>
          {document.dueDate && (
            <div>
              <dt>Due</dt>
              <dd>
                <time dateTime={document.dueDate}>{invoiceDate(document.dueDate)}</time>
              </dd>
            </div>
          )}
        </dl>
      </header>

      <div className={styles.tableWrap}>
        <table className={styles.items} aria-label="Invoice line items">
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col">Qty</th>
              <th scope="col">Unit price</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {document.items.map((item, index) => (
              <tr key={`${index}-${item.description}`}>
                <th scope="row">{item.description}</th>
                <td>{item.quantity}</td>
                <td>{invoiceMoney(item.unitPrice, document.currency)}</td>
                <td>{invoiceMoney(item.total, document.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className={styles.totals}>
        {invoiceTotals(document).map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {document.note && (
        <div className={styles.documentNote}>
          <strong>Note</strong>
          <p>{document.note}</p>
        </div>
      )}
    </article>
  );
}
