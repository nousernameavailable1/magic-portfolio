import styles from "@/components/invoices/invoice.module.scss";
import { invoiceDate, invoiceMoney } from "@/lib/invoice-document";
import { listPublishedInvoices } from "@/lib/invoices";
import { HiArrowUpRight, HiOutlineReceiptPercent } from "react-icons/hi2";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Invoices",
  description: "A running list of invoices for life's petty offenses.",
};

export default async function InvoiceDirectory() {
  const invoices = await listPublishedInvoices().catch(() => null);

  return (
    <main className={styles.directory} data-public-site="">
      <header className={styles.directoryHeader}>
        <div>
          <h1>
            Invoices<span>.</span>
          </h1>
          <p>A running tab for life’s petty offenses.</p>
        </div>
        <div className={styles.directoryIcon} aria-hidden="true">
          <HiOutlineReceiptPercent />
        </div>
      </header>
      {invoices?.length ? (
        <ul className={styles.directoryList} aria-label="Live invoices">
          {invoices.map(({ number, title, issueDate, total, currency }) => (
            <li key={number}>
              <a className={styles.directoryLink} href={`/invoice/${number}`}>
                <span className={styles.directoryNumber}>{number}</span>
                <strong>{title}</strong>
                <time dateTime={issueDate}>{invoiceDate(issueDate)}</time>
                <span className={styles.directoryTotal}>{invoiceMoney(total, currency)}</span>
                <HiArrowUpRight aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.directoryMessage}>
          {invoices ? "No live invoices yet." : "Invoices are temporarily unavailable."}
        </p>
      )}
    </main>
  );
}
