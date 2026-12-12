import type { InvoiceDocument } from "@/lib/invoice-document";
import { HiArrowDownTray, HiArrowLeft } from "react-icons/hi2";
import { InvoicePreview } from "./InvoicePreview";
import styles from "./invoice.module.scss";

export function InvoiceDetail({
  number,
  document,
  backHref,
  backLabel,
  pdfHref,
}: {
  number: string;
  document: InvoiceDocument;
  backHref: string;
  backLabel: string;
  pdfHref: string;
}) {
  return (
    <main className={styles.detailPage} data-public-site="">
      <nav className={styles.documentNav} aria-label="Invoice actions">
        <a href={backHref}>
          <HiArrowLeft aria-hidden="true" /> {backLabel}
        </a>
        <a className={styles.download} href={pdfHref}>
          <HiArrowDownTray aria-hidden="true" /> Download PDF
        </a>
      </nav>
      <InvoicePreview number={number} document={document} />
    </main>
  );
}
