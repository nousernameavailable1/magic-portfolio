"use client";
import { useAdminList, useProtectDraft } from "./ListPager";

import { formatDubaiDateTime } from "@/utils/formatDate";
import {
  Button,
  Input,
  PasswordInput,
  Row,
  SegmentedControl,
  Text,
  Textarea,
  useToast,
} from "@once-ui-system/core";
import Link from "next/link";
import { type FormEvent, useRef, useState } from "react";
import { slugify } from "transliteration";
import styles from "./note-manager.module.scss";

type Note = {
  id: string;
  revision: number;
  title: string;
  slug: string;
  summary: string | null;
  body: string;
  public: boolean;
  hasPassword: boolean;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

type NoteDraft = {
  title: string;
  slug: string;
  summary: string;
  body: string;
  public: boolean;
  privatePassword: string;
};

const emptyDraft: NoteDraft = {
  title: "",
  slug: "",
  summary: "",
  body: "",
  public: false,
  privatePassword: "",
};

function toDraft(note: Note): NoteDraft {
  return {
    title: note.title,
    slug: note.slug,
    summary: note.summary ?? "",
    body: note.body,
    public: note.public,
    privatePassword: "",
  };
}

function noteSlug(value: string) {
  return slugify(value.toLowerCase(), {
    allowedChars: "a-z0-9-",
    lowercase: true,
    separator: "-",
  })
    .replace(/-+/g, "-")
    .slice(0, 180)
    .replace(/-+$/g, "");
}

export function NoteManager() {
  const [search, setSearch] = useState("");
  const {
    loading,
    error: loadError,
    refresh: loadNotes,
    data,
    pager,
    total,
  } = useAdminList<{
    notes: Pick<Note, "id" | "title" | "updatedAt" | "public" | "hasPassword">[];
  }>("/api/admin/notes", { q: search });
  const matchingNotes = data?.notes ?? [];
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const selectedId = selectedNote?.id;
  const [draft, setDraft] = useState<NoteDraft>(emptyDraft);
  const [busyAction, setBusyAction] = useState<"save" | "delete" | "open" | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const { addToast } = useToast();
  const addToastRef = useRef(addToast);
  addToastRef.current = addToast;

  const creating = !selectedNote;
  const dirty = selectedNote
    ? JSON.stringify(draft) !== JSON.stringify(toDraft(selectedNote))
    : Object.values(draft).some((value) => Boolean(value));

  useProtectDraft(dirty);
  const selectNote = async ({ id }: { id: string }) => {
    if (busyAction || loading || (dirty && !window.confirm("Discard your unsaved changes?")))
      return;
    setBusyAction("open");
    try {
      const response = await fetch(`/api/admin/notes?id=${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      const { note, error } = await response.json();
      if (!response.ok || !note) throw new Error(error);
      setSelectedNote(note);
      setDraft(toDraft(note));
      setSlugTouched(true);
    } catch (error) {
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not load note.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const startNewNote = () => {
    if (busyAction) return;
    if (dirty && !window.confirm("Discard your unsaved changes?")) return;
    setSelectedNote(null);
    setDraft(emptyDraft);
    setSlugTouched(false);
  };

  const updateTitle = (title: string) => {
    setDraft((current) => ({
      ...current,
      title,
      slug: slugTouched ? current.slug : noteSlug(title),
    }));
  };

  const saveNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave || loading || busyAction) return;
    setBusyAction("save");
    try {
      const response = await fetch("/api/admin/notes", {
        method: creating ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          slug: noteSlug(draft.slug),
          id: selectedId,
          revision: selectedNote?.revision,
        }),
      });
      const data = (await response.json()) as { note?: Note; error?: string };
      if (!response.ok || !data.note) throw new Error(data.error);

      const saved = data.note;
      setSelectedNote(saved);
      loadNotes();
      setDraft(toDraft(saved));
      setSlugTouched(true);
      addToastRef.current({
        variant: "success",
        message: creating ? "Note created." : "Note saved.",
      });
    } catch (error) {
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not save this note.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const removeNote = async () => {
    if (
      !selectedNote ||
      !window.confirm(`Delete “${selectedNote.title}”? This cannot be undone.`)
    ) {
      return;
    }
    setBusyAction("delete");
    try {
      const response = await fetch(
        `/api/admin/notes?id=${encodeURIComponent(selectedNote.id)}&revision=${selectedNote.revision}`,
        {
          method: "DELETE",
        },
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error);

      loadNotes();
      setSelectedNote(null);
      setDraft(emptyDraft);
      setSlugTouched(false);
      addToastRef.current({ variant: "success", message: "Note deleted." });
    } catch (error) {
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not delete this note.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const enteredPasswordIsValid =
    draft.public ||
    !draft.privatePassword ||
    (draft.privatePassword.length >= 8 && draft.privatePassword.length <= 128);
  const privateNoteHasPassword =
    draft.public || Boolean(selectedNote?.hasPassword) || draft.privatePassword.length >= 8;
  const canSave = Boolean(
    draft.title.trim() &&
      noteSlug(draft.slug) &&
      draft.body.trim() &&
      dirty &&
      enteredPasswordIsValid &&
      privateNoteHasPassword,
  );

  return (
    <div className={styles.manager}>
      <aside className={styles.noteList} aria-label="Notes">
        <div className={styles.listHeader}>
          <div>
            <Text variant="heading-strong-l">All notes</Text>
            <Text variant="body-default-s" onBackground="neutral-weak">
              {loading
                ? "Loading…"
                : loadError
                  ? "Unavailable"
                  : `${total} ${total === 1 ? "note" : "notes"}`}
            </Text>
          </div>
          <Button disabled={loading || Boolean(busyAction)} onClick={startNewNote} size="s">
            New note
          </Button>
        </div>
        <div className={styles.search}>
          <label htmlFor="note-search">Search notes</label>
          <input
            id="note-search"
            type="search"
            placeholder="Search your notes…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        {loadError && (
          <div className={styles.emptyList} role="alert">
            <Text onBackground="neutral-weak">{loadError}</Text>
            <Button
              disabled={loading || Boolean(busyAction)}
              onClick={() => {
                if (dirty && !window.confirm("Discard your unsaved changes?")) return;
                void loadNotes();
              }}
              variant="secondary"
              size="s"
            >
              Try again
            </Button>
          </div>
        )}
        <div className={styles.notes}>
          {!loading && !loadError && search.trim() && matchingNotes.length === 0 && (
            <Text className={styles.emptyList} onBackground="neutral-weak">
              No matching notes. Try a different search.
            </Text>
          )}
          {!loading && !loadError && !search.trim() && total === 0 && (
            <Text className={styles.emptyList} onBackground="neutral-weak">
              No notes yet. Create your first one.
            </Text>
          )}
          {matchingNotes.map((note) => (
            <button
              aria-current={selectedId === note.id ? "true" : undefined}
              className={`${styles.noteItem} ${selectedId === note.id ? styles.selectedNote : ""}`}
              disabled={loading || Boolean(busyAction)}
              key={note.id}
              onClick={() => selectNote(note)}
              type="button"
            >
              <span className={styles.noteItemHeading}>
                <strong>{note.title}</strong>
                <span className={note.public ? styles.publicBadge : styles.privateBadge}>
                  {note.public ? "Public" : note.hasPassword ? "Private" : "Needs password"}
                </span>
              </span>
              <span>{formatDubaiDateTime(note.updatedAt)}</span>
            </button>
          ))}
        </div>
        {pager}
      </aside>

      <form
        inert={loading || !!busyAction}
        aria-busy={loading || !!busyAction}
        className={styles.editor}
        onSubmit={saveNote}
      >
        <div className={styles.editorHeader}>
          <div>
            <Text variant="heading-strong-l">{creating ? "Create note" : "Edit note"}</Text>
            <Text variant="body-default-s" onBackground="neutral-weak">
              {creating
                ? "New notes start private until you choose to publish them."
                : `Last saved ${formatDubaiDateTime(
                    selectedNote?.updatedAt ?? new Date().toISOString(),
                  )}`}
            </Text>
          </div>
          {selectedNote && (selectedNote.public || selectedNote.hasPassword) && (
            <Link className={styles.viewLink} href={`/notes/${selectedNote.slug}`} target="_blank">
              View note
            </Link>
          )}
        </div>

        <Input
          id="note-title"
          label="Title"
          maxLength={160}
          onChange={(event) => updateTitle(event.target.value)}
          placeholder="A useful thought"
          required
          value={draft.title}
        />
        <Input
          description="Used in the public URL. Changing it changes the note link."
          id="note-slug"
          label="Slug"
          maxLength={180}
          onChange={(event) => {
            setSlugTouched(true);
            setDraft((current) => ({ ...current, slug: event.target.value }));
          }}
          onBlur={() => setDraft((d) => ({ ...d, slug: noteSlug(d.slug) }))}
          placeholder="a-useful-thought"
          required
          value={draft.slug}
        />
        <Textarea
          characterCount
          description="Optional text shown on the notes index."
          id="note-summary"
          label="Summary"
          lines={3}
          maxLength={400}
          onChange={(event) => setDraft((current) => ({ ...current, summary: event.target.value }))}
          placeholder="A short introduction to this note…"
          resize="vertical"
          value={draft.summary}
        />
        <Textarea
          characterCount
          id="note-body"
          label="Note"
          lines={14}
          maxLength={50_000}
          onChange={(event) => setDraft((current) => ({ ...current, body: event.target.value }))}
          placeholder="Write your note here…"
          required
          resize="vertical"
          value={draft.body}
        />

        <div className={styles.visibilityField}>
          <div>
            <Text variant="label-strong-s">Note visibility</Text>
            <Text variant="body-default-xs" onBackground="neutral-weak">
              Private notes stay reachable by slug and require their own password. This is
              independent from the overall /notes page access setting.
            </Text>
          </div>
          <SegmentedControl
            buttons={[
              { value: "private", label: "Private", type: "button" },
              { value: "public", label: "Public", type: "button" },
            ]}
            onToggle={(value) =>
              setDraft((current) => ({
                ...current,
                public: value === "public",
                privatePassword: "",
              }))
            }
            selected={draft.public ? "public" : "private"}
          />
        </div>

        {!draft.public && (
          <PasswordInput
            autoComplete="new-password"
            description={
              selectedNote?.hasPassword
                ? "Leave blank to keep the current password, or enter a new one to replace it. Changing it signs out previous visitors."
                : "Required for private notes. Use between 8 and 128 characters."
            }
            id="note-private-password"
            label={selectedNote?.hasPassword ? "Change private password" : "Private note password"}
            maxLength={128}
            minLength={8}
            onChange={(event) =>
              setDraft((current) => ({ ...current, privatePassword: event.target.value }))
            }
            placeholder={
              selectedNote?.hasPassword ? "Keep current password" : "Set access password"
            }
            required={!selectedNote?.hasPassword}
            value={draft.privatePassword}
          />
        )}

        <Row className={styles.editorActions} gap="8" horizontal="between" wrap>
          <Row gap="8" wrap>
            <Button
              disabled={!canSave || Boolean(busyAction)}
              loading={busyAction === "save"}
              type="submit"
            >
              {creating ? "Create note" : "Save changes"}
            </Button>
            {!creating && (
              <Button
                disabled={!dirty || Boolean(busyAction)}
                onClick={() => {
                  if (selectedNote) setDraft(toDraft(selectedNote));
                }}
                type="button"
                variant="secondary"
              >
                Discard changes
              </Button>
            )}
          </Row>
          {!creating && (
            <Button
              disabled={loading || Boolean(busyAction)}
              loading={busyAction === "delete"}
              onClick={() => void removeNote()}
              type="button"
              variant="danger"
            >
              Delete
            </Button>
          )}
        </Row>
      </form>
    </div>
  );
}
