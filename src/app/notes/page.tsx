import { DesktopPageHeading } from "@/components/public/DesktopPageHeading";
import { getPublicNotes } from "@/lib/notes";
import { getSiteText } from "@/lib/site-text";
import { baseURL } from "@/resources";
import { Meta } from "@once-ui-system/core";
import Link from "next/link";
import styles from "./notes.module.scss";

export const dynamic = "force-dynamic";

const title = "Notes";
export async function generateMetadata() {
  const text = await getSiteText("notes");
  return Meta.generate({
    title,
    description: text["notes.description"],
    baseURL,
    path: "/notes",
    image: `/api/og/generate?title=${encodeURIComponent(title)}`,
  });
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "Asia/Dubai",
  }).format(new Date(value));
}

export default async function NotesPage() {
  const [notes, text] = await Promise.all([getPublicNotes(), getSiteText("notes")]);

  return (
    <main className={styles.page}>
      <DesktopPageHeading
        eyebrow="THE NOTEBOOK"
        title="Notes"
        description={text["notes.description"]}
      />
      <section className={styles.notes} aria-label="Published notes">
        {notes.length === 0 ? (
          <p className={styles.empty}>{text["notes.emptyDescription"]}</p>
        ) : (
          notes.map((note) => (
            <Link className={styles.noteCard} href={`/notes/${note.slug}`} key={note.id}>
              <span className={styles.cardHeading}>
                <h2>{note.title}</h2>
                <time dateTime={note.publishedAt ?? note.updatedAt}>
                  {formatDate(note.publishedAt ?? note.updatedAt)}
                </time>
              </span>
              {note.summary && <p>{note.summary}</p>}
              <span className={styles.readMore}>Read note →</span>
            </Link>
          ))
        )}
      </section>
    </main>
  );
}
