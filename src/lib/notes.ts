import { listQuery } from "./list-page";
import "server-only";

import { database } from "@/lib/database";
import { cookies } from "next/headers";
import { cache } from "react";
import { slugify } from "transliteration";
import { getNoteSessionCookieName, isValidNoteSession } from "./note-auth";

export const NOTE_LIMITS = {
  title: 160,
  slug: 180,
  summary: 400,
  body: 50_000,
} as const;

export type Note = {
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

export type NoteInput = Pick<Note, "title" | "slug" | "summary" | "body" | "public">;

type NoteRow = {
  id: string;
  revision: number;
  title: string;
  slug: string;
  summary: string | null;
  body: string;
  public: boolean;
  private_password_hash?: string | null;
  has_password?: boolean;
  created_at: Date;
  updated_at: Date;
  published_at: Date | null;
};

type PublicNoteRow = Pick<
  NoteRow,
  "id" | "title" | "slug" | "summary" | "updated_at" | "published_at"
>;

export class NoteSlugConflictError extends Error {}

function mapNote(row: NoteRow): Note {
  return {
    id: row.id,
    revision: row.revision,
    title: row.title,
    slug: row.slug,
    summary: row.summary,
    body: row.body,
    public: row.public,
    hasPassword: row.has_password ?? Boolean(row.private_password_hash),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    publishedAt: row.published_at?.toISOString() ?? null,
  };
}

function isUniqueViolation(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "23505");
}

export function normalizeNoteSlug(value: string) {
  return slugify(value, {
    allowedChars: "a-z0-9-",
    lowercase: true,
    separator: "-",
  })
    .replace(/-+/g, "-")
    .slice(0, NOTE_LIMITS.slug)
    .replace(/-+$/g, "");
}

export function validateNoteInput(input: NoteInput) {
  if (!input.title || input.title.length > NOTE_LIMITS.title) {
    return `Title must be between 1 and ${NOTE_LIMITS.title} characters.`;
  }
  if (
    !input.slug ||
    input.slug.length > NOTE_LIMITS.slug ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug)
  ) {
    return "Slug can only contain lowercase letters, numbers, and single hyphens.";
  }
  if (input.summary && input.summary.length > NOTE_LIMITS.summary) {
    return `Summary is limited to ${NOTE_LIMITS.summary} characters.`;
  }
  if (!input.body || input.body.length > NOTE_LIMITS.body) {
    return `Note content must be between 1 and ${NOTE_LIMITS.body.toLocaleString()} characters.`;
  }
  return null;
}

export async function getAllNotes(params: URLSearchParams) {
  const { search, offset, limit } = listQuery(params);
  const db = await database();
  const { rows } = await db.query(
    `SELECT id,title,slug,public,private_password_hash IS NOT NULL AS "hasPassword",
 updated_at AS "updatedAt",count(*) OVER()::int AS total FROM notes
 WHERE strpos(lower(concat_ws(' ',title,summary,slug)),lower($1))>0
 ORDER BY updated_at DESC,id DESC LIMIT $2 OFFSET $3`,
    [search, limit, offset],
  );
  return { notes: rows, total: rows[0]?.total ?? 0 };
}

export async function getAdminNote(id: string) {
  const db = await database();
  const {
    rows: [row],
  } = await db.query<NoteRow>(
    `SELECT id,revision,title,slug,body,summary,public,created_at,updated_at,published_at,
 private_password_hash IS NOT NULL AS has_password FROM notes WHERE id=$1`,
    [id],
  );
  return row ? mapNote(row) : null;
}

export async function getPublicNotes() {
  const db = await database();
  const result = await db.query<PublicNoteRow>(`
    SELECT id, title, slug, summary, updated_at, published_at
    FROM notes
    WHERE public = TRUE
    ORDER BY published_at DESC NULLS LAST, updated_at DESC, id DESC
  `);
  return result.rows.map((row) => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    summary: row.summary,
    updatedAt: row.updated_at.toISOString(),
    publishedAt: row.published_at?.toISOString() ?? null,
  }));
}

export type NoteAccessRecord = {
  id: string;
  slug: string;
  public: boolean;
  passwordHash: string | null;
};

export const getNoteAccessRecordBySlug = cache(
  async (slug: string): Promise<NoteAccessRecord | null> => {
    const db = await database();
    const result = await db.query<{
      id: string;
      slug: string;
      public: boolean;
      private_password_hash: string | null;
    }>(
      `
        SELECT id, slug, public, private_password_hash
        FROM notes
        WHERE slug = $1
      `,
      [slug],
    );
    const row = result.rows[0];
    return row
      ? {
          id: row.id,
          slug: row.slug,
          public: row.public,
          passwordHash: row.private_password_hash,
        }
      : null;
  },
);

export const getAuthorizedNote = cache(async (slug: string) => {
  const db = await database();
  const result = await db.query<NoteRow>(
    `
      SELECT id, revision, title, slug, summary, body, public, private_password_hash,
        created_at, updated_at, published_at
      FROM notes
      WHERE slug = $1
    `,
    [slug],
  );
  const row = result.rows[0];
  if (!row) return null;
  const token = (await cookies()).get(getNoteSessionCookieName(row.id))?.value;
  if (!row.public && !isValidNoteSession(token, row.id, row.private_password_hash ?? null))
    return { locked: true as const, enabled: !!row.private_password_hash };
  return { locked: false as const, note: mapNote(row) };
});

export async function getNoteMutationRecord(id: string) {
  const db = await database();
  const {
    rows: [row],
  } = await db.query<{ slug: string; hasPassword: boolean }>(
    `SELECT slug,private_password_hash IS NOT NULL AS "hasPassword" FROM notes WHERE id=$1`,
    [id],
  );
  return row;
}

export async function createNote(input: NoteInput, passwordHash: string | null) {
  const db = await database();
  try {
    const result = await db.query<NoteRow>(
      `
        INSERT INTO notes (
          title, slug, summary, body, public, private_password_hash, published_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $5 THEN NOW() ELSE NULL END)
        RETURNING id, revision, title, slug, summary, body, public, private_password_hash IS NOT NULL AS has_password,
          created_at, updated_at, published_at
      `,
      [input.title, input.slug, input.summary, input.body, input.public, passwordHash],
    );
    return mapNote(result.rows[0]);
  } catch (error) {
    if (isUniqueViolation(error)) throw new NoteSlugConflictError("That slug is already in use.");
    throw error;
  }
}

export async function updateNote(
  id: string,
  input: NoteInput,
  revision: number,
  passwordHash?: string,
) {
  const db = await database();
  try {
    const result = await db.query<NoteRow>(
      `
        UPDATE notes
        SET
          title = $2,
          slug = $3,
          summary = $4,
          body = $5,
          public = $6,
          revision=revision+1, private_password_hash = CASE WHEN $6 THEN NULL ELSE COALESCE($7,private_password_hash) END,
          updated_at = NOW(),
          published_at = CASE
            WHEN $6 AND NOT public THEN NOW()
            WHEN NOT $6 THEN NULL
            ELSE published_at
          END
        WHERE id = $1 AND revision=$8
        RETURNING id, revision, title, slug, summary, body, public, private_password_hash IS NOT NULL AS has_password,
          created_at, updated_at, published_at
      `,
      [
        id,
        input.title,
        input.slug,
        input.summary,
        input.body,
        input.public,
        passwordHash ?? null,
        revision,
      ],
    );
    return result.rows[0] ? mapNote(result.rows[0]) : null;
  } catch (error) {
    if (isUniqueViolation(error)) throw new NoteSlugConflictError("That slug is already in use.");
    throw error;
  }
}

export async function deleteNote(id: string, revision: number) {
  const db = await database();
  const result = await db.query("DELETE FROM notes WHERE id = $1 AND revision=$2", [id, revision]);
  return Boolean(result.rowCount);
}
