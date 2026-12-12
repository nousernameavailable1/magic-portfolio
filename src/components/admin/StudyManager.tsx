"use client";
import { useCollectionEditor } from "./useCollectionEditor";

import { STUDY_LIMITS, type StudyEntry, type StudyEntryInput } from "@/lib/about-section-data";
import { Button, Input, Text, Textarea } from "@once-ui-system/core";
import styles from "./work-experience-manager.module.scss";

type StudyManagerProps = { onDirtyChange?: (dirty: boolean) => void };
const emptyDraft: StudyEntryInput = { name: "", description: "" };

function toDraft(study: StudyEntry): StudyEntryInput {
  return { name: study.name, description: study.description };
}

export function StudyManager({ onDirtyChange }: StudyManagerProps) {
  const {
    items: studies,
    selected: selectedStudy,
    selectedId,
    draft,
    setDraft,
    creating,
    dirty,
    loading,
    busyAction,
    replaceDraft,
    select: selectStudy,
    startNew,
    save: saveStudy,
    remove: deleteStudy,
  } = useCollectionEditor(
    "/api/admin/studies",
    "studies",
    "study",
    emptyDraft,
    toDraft,
    onDirtyChange,
  );
  const canSave = Boolean(
    draft.name.trim() &&
      draft.description.trim() &&
      draft.name.trim().length <= STUDY_LIMITS.name &&
      draft.description.trim().length <= STUDY_LIMITS.description &&
      dirty,
  );

  return (
    <section className={styles.section} aria-labelledby="studies-editor-title">
      <div className={styles.sectionHeader}>
        <div>
          <Text id="studies-editor-title" variant="heading-strong-l">
            Studies
          </Text>
          <Text variant="body-default-s" onBackground="neutral-weak">
            Manage each institution and its description on the About page.
          </Text>
        </div>
        <Button disabled={loading || Boolean(busyAction)} onClick={startNew} size="s">
          Add entry
        </Button>
      </div>
      <div className={styles.manager}>
        <aside className={styles.entryPanel} aria-label="Study entries">
          <div className={styles.entryPanelHeader}>
            <Text variant="label-strong-m">Entries</Text>
            <Text variant="body-default-xs" onBackground="neutral-weak">
              {loading ? "Loading…" : studies.length}
            </Text>
          </div>
          <div className={styles.entries}>
            {!loading && studies.length === 0 && (
              <Text
                className={styles.emptyEntries}
                variant="body-default-s"
                onBackground="neutral-weak"
              >
                No entries yet. Add one to get started.
              </Text>
            )}
            {studies.map((study) => (
              <button
                aria-current={selectedId === study.id ? "true" : undefined}
                className={`${styles.entryButton} ${selectedId === study.id ? styles.selectedEntry : ""}`}
                disabled={loading || Boolean(busyAction)}
                key={study.id}
                onClick={() => selectStudy(study)}
                type="button"
              >
                <strong>{study.name}</strong>
                <span>{study.description}</span>
              </button>
            ))}
          </div>
        </aside>
        <form className={styles.editor} onSubmit={saveStudy}>
          <div className={styles.editorHeader}>
            <div>
              <Text variant="heading-strong-m">{creating ? "New entry" : "Edit entry"}</Text>
              <Text variant="body-default-xs" onBackground="neutral-weak">
                {creating ? "Create another study block." : selectedStudy?.name}
              </Text>
            </div>
          </div>
          <Input
            disabled={loading || Boolean(busyAction)}
            id="study-name"
            label="Institution or heading"
            maxLength={STUDY_LIMITS.name}
            onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
            placeholder="Institution name"
            required
            value={draft.name}
          />
          <Textarea
            characterCount
            disabled={loading || Boolean(busyAction)}
            id="study-description"
            label="Description"
            lines={3}
            maxLength={STUDY_LIMITS.description}
            onChange={(event) =>
              setDraft((current) => ({ ...current, description: event.target.value }))
            }
            placeholder="What did you study?"
            required
            resize="vertical"
            value={draft.description}
          />
          <div className={styles.editorActions}>
            <div>
              <Button
                disabled={loading || !canSave || Boolean(busyAction)}
                loading={busyAction === "save"}
                type="submit"
              >
                {creating ? "Create entry" : "Save changes"}
              </Button>
              {!creating && (
                <Button
                  disabled={loading || !dirty || Boolean(busyAction)}
                  onClick={() => selectedStudy && replaceDraft(selectedStudy)}
                  type="button"
                  variant="secondary"
                >
                  Discard changes
                </Button>
              )}
            </div>
            {!creating && (
              <Button
                disabled={loading || Boolean(busyAction)}
                loading={busyAction === "delete"}
                onClick={() => void deleteStudy()}
                type="button"
                variant="danger"
              >
                Delete entry
              </Button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
