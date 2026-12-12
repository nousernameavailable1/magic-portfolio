"use client";
import { useCollectionEditor } from "./useCollectionEditor";

import {
  WORK_EXPERIENCE_LIMITS,
  type WorkExperience,
  type WorkExperienceInput,
} from "@/lib/work-experience-data";
import { Button, Input, Text, Textarea } from "@once-ui-system/core";
import { useState } from "react";
import styles from "./work-experience-manager.module.scss";

type WorkExperienceManagerProps = {
  onDirtyChange?: (dirty: boolean) => void;
};

const emptyDraft: WorkExperienceInput = {
  company: "",
  role: "",
  timeframe: "",
  achievements: [""],
};

function toDraft(experience: WorkExperience): WorkExperienceInput {
  return {
    company: experience.company,
    role: experience.role,
    timeframe: experience.timeframe,
    achievements: [...experience.achievements],
  };
}

function createAchievementKeys(count: number) {
  return Array.from({ length: count }, () => crypto.randomUUID());
}

export function WorkExperienceManager({ onDirtyChange }: WorkExperienceManagerProps) {
  const [achievementKeys, setAchievementKeys] = useState(["new-achievement"]);
  const {
    items: experiences,
    selected: selectedExperience,
    selectedId,
    draft,
    setDraft,
    creating,
    dirty,
    loading,
    busyAction,
    replaceDraft,
    select: selectExperience,
    startNew,
    save: saveExperience,
    remove: deleteExperience,
  } = useCollectionEditor(
    "/api/admin/work-experience",
    "experiences",
    "experience",
    emptyDraft,
    toDraft,
    onDirtyChange,
    (next) => setAchievementKeys(createAchievementKeys(next.achievements.length)),
  );
  const updateAchievement = (index: number, value: string) => {
    setDraft((current) => ({
      ...current,
      achievements: current.achievements.map((achievement, achievementIndex) =>
        achievementIndex === index ? value : achievement,
      ),
    }));
  };

  const removeAchievement = (index: number) => {
    setDraft((current) => ({
      ...current,
      achievements: current.achievements.filter(
        (_, achievementIndex) => achievementIndex !== index,
      ),
    }));
    setAchievementKeys((current) =>
      current.filter((_, achievementIndex) => achievementIndex !== index),
    );
  };

  const validAchievements = draft.achievements.every(
    (achievement) =>
      achievement.trim().length > 0 &&
      achievement.trim().length <= WORK_EXPERIENCE_LIMITS.achievement,
  );
  const canSave = Boolean(
    draft.company.trim() &&
      draft.role.trim() &&
      draft.timeframe.trim() &&
      draft.company.trim().length <= WORK_EXPERIENCE_LIMITS.company &&
      draft.role.trim().length <= WORK_EXPERIENCE_LIMITS.role &&
      draft.timeframe.trim().length <= WORK_EXPERIENCE_LIMITS.timeframe &&
      draft.achievements.length <= WORK_EXPERIENCE_LIMITS.achievements &&
      validAchievements &&
      dirty,
  );

  return (
    <section className={styles.section} aria-labelledby="work-experience-editor-title">
      <div className={styles.sectionHeader}>
        <div>
          <Text id="work-experience-editor-title" variant="heading-strong-l">
            Work experience
          </Text>
          <Text variant="body-default-s" onBackground="neutral-weak">
            Add, remove, and edit the entry blocks shown on the About page.
          </Text>
        </div>
        <Button disabled={loading || Boolean(busyAction)} onClick={startNew} size="s">
          Add entry
        </Button>
      </div>

      <div className={styles.manager}>
        <aside className={styles.entryPanel} aria-label="Work experience entries">
          <div className={styles.entryPanelHeader}>
            <Text variant="label-strong-m">Entries</Text>
            <Text variant="body-default-xs" onBackground="neutral-weak">
              {loading ? "Loading…" : experiences.length}
            </Text>
          </div>
          <div className={styles.entries}>
            {!loading && experiences.length === 0 && (
              <Text
                className={styles.emptyEntries}
                variant="body-default-s"
                onBackground="neutral-weak"
              >
                No entries yet. Add one to get started.
              </Text>
            )}
            {experiences.map((experience) => (
              <button
                aria-current={selectedId === experience.id ? "true" : undefined}
                className={`${styles.entryButton} ${
                  selectedId === experience.id ? styles.selectedEntry : ""
                }`}
                disabled={loading || Boolean(busyAction)}
                key={experience.id}
                onClick={() => selectExperience(experience)}
                type="button"
              >
                <strong>{experience.company}</strong>
                <span>{experience.role}</span>
                <small>{experience.timeframe}</small>
              </button>
            ))}
          </div>
        </aside>

        <form className={styles.editor} onSubmit={saveExperience}>
          <div className={styles.editorHeader}>
            <div>
              <Text variant="heading-strong-m">{creating ? "New entry" : "Edit entry"}</Text>
              <Text variant="body-default-xs" onBackground="neutral-weak">
                {creating ? "Create another work experience block." : selectedExperience?.company}
              </Text>
            </div>
            {selectedExperience && selectedExperience.images.length > 0 && (
              <span className={styles.mediaBadge}>
                {selectedExperience.images.length} attached image
              </span>
            )}
          </div>

          <div className={styles.primaryFields}>
            <Input
              disabled={loading || Boolean(busyAction)}
              id="work-experience-company"
              label="Company"
              maxLength={WORK_EXPERIENCE_LIMITS.company}
              onChange={(event) =>
                setDraft((current) => ({ ...current, company: event.target.value }))
              }
              placeholder="Company or organization"
              required
              value={draft.company}
            />
            <Input
              disabled={loading || Boolean(busyAction)}
              id="work-experience-timeframe"
              label="Timeframe"
              maxLength={WORK_EXPERIENCE_LIMITS.timeframe}
              onChange={(event) =>
                setDraft((current) => ({ ...current, timeframe: event.target.value }))
              }
              placeholder="2024 – Present"
              required
              value={draft.timeframe}
            />
          </div>
          <Input
            disabled={loading || Boolean(busyAction)}
            id="work-experience-role"
            label="Role"
            maxLength={WORK_EXPERIENCE_LIMITS.role}
            onChange={(event) => setDraft((current) => ({ ...current, role: event.target.value }))}
            placeholder="Your role"
            required
            value={draft.role}
          />

          <div className={styles.achievementSection}>
            <div className={styles.achievementHeader}>
              <div>
                <Text variant="label-strong-m">Bullet points</Text>
                <Text variant="body-default-xs" onBackground="neutral-weak">
                  Each item appears as its own bullet beneath the role.
                </Text>
              </div>
              <Button
                disabled={
                  loading ||
                  Boolean(busyAction) ||
                  draft.achievements.length >= WORK_EXPERIENCE_LIMITS.achievements
                }
                onClick={() => {
                  setDraft((current) => ({
                    ...current,
                    achievements: [...current.achievements, ""],
                  }));
                  setAchievementKeys((current) => [...current, crypto.randomUUID()]);
                }}
                size="s"
                type="button"
                variant="secondary"
              >
                Add bullet
              </Button>
            </div>
            <div className={styles.achievements}>
              {draft.achievements.length === 0 && (
                <Text
                  className={styles.emptyBullets}
                  variant="body-default-s"
                  onBackground="neutral-weak"
                >
                  This entry has no bullet points.
                </Text>
              )}
              {draft.achievements.map((achievement, index) => (
                <div className={styles.achievementRow} key={achievementKeys[index]}>
                  <Textarea
                    characterCount
                    disabled={loading || Boolean(busyAction)}
                    id={`work-experience-achievement-${index}`}
                    label={`Bullet ${index + 1}`}
                    lines={2}
                    maxLength={WORK_EXPERIENCE_LIMITS.achievement}
                    onChange={(event) => updateAchievement(index, event.target.value)}
                    placeholder="What did you do or accomplish?"
                    required
                    resize="vertical"
                    value={achievement}
                  />
                  <Button
                    aria-label={`Remove bullet ${index + 1}`}
                    disabled={loading || Boolean(busyAction)}
                    onClick={() => removeAchievement(index)}
                    size="s"
                    type="button"
                    variant="secondary"
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </div>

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
                  onClick={() => {
                    if (selectedExperience) replaceDraft(selectedExperience);
                  }}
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
                onClick={() => void deleteExperience()}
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
