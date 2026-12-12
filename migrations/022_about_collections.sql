CREATE TABLE IF NOT EXISTS about_collections(
 key text PRIMARY KEY, value text NOT NULL, revision integer NOT NULL DEFAULT 1
);
INSERT INTO about_collections(key,value) SELECT key,value FROM site_text
 WHERE key IN ('about.studyEntries','about.technicalSkillEntries','about.workExperiences')
 ON CONFLICT(key) DO NOTHING;
ALTER TABLE notes ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1;
