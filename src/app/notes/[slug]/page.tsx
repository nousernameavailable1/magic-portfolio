import { PrivateNoteAccessForm } from "@/components/notes/PrivateNoteAccessForm";
import { getAuthorizedNote } from "@/lib/notes";
import { baseURL } from "@/resources";
import { Meta } from "@once-ui-system/core";
import type { Metadata } from "next";

import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "../notes.module.scss";

export const dynamic = "force-dynamic";

type NotePageProps = { params: Promise<{ slug: string }> };

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "long",
    timeZone: "Asia/Dubai",
  }).format(new Date(value));
}

export async function generateMetadata({ params }: NotePageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getAuthorizedNote(slug);
  if (!result) return {};
  if (result.locked) {
    return {
      title: "Private note",
      description: "This note requires its own access password.",
      robots: { index: false, follow: false },
    };
  }
  const { note } = result;
  return {
    ...Meta.generate({
      title: note.title,
      description: note.summary ?? `A note titled ${note.title}.`,
      baseURL,
      path: `/notes/${note.slug}`,
      image: `/api/og/generate?title=${encodeURIComponent(note.title)}`,
    }),
    ...(note.public ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function NotePage({ params }: NotePageProps) {
  const { slug } = await params;
  const result = await getAuthorizedNote(slug);
  if (!result) notFound();
  if (result.locked) return <PrivateNoteAccessForm enabled={result.enabled} slug={slug} />;
  const { note } = result;
  const displayDate = note.publishedAt ?? note.updatedAt;

  return (
    <main className={styles.detailPage}>
      <Link className={styles.backLink} href="/notes">
        ← All notes
      </Link>
      <article>
        <header className={styles.noteHeader}>
          <span className={styles.eyebrow}>Note</span>
          <h1>{note.title}</h1>
          {note.summary && <p>{note.summary}</p>}
          <time className={styles.noteMeta} dateTime={displayDate}>
            {note.public ? "Published" : "Updated"} {formatDate(displayDate)}
          </time>
        </header>
        <div className={styles.noteBody}>{note.body}</div>
      </article>
    </main>
  );
}
