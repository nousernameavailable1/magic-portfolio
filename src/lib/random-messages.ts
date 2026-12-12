import "server-only";
import { listQuery } from "./list-page";

import { database } from "@/lib/database";
import {
  RANDOM_MESSAGE_LIMITS,
  type RandomMessage,
  type RandomMessageCategory,
  type RandomMessageInput,
  isRandomMessageCategory,
} from "@/lib/random-message-data";

export { isRandomMessageCategory } from "@/lib/random-message-data";

type RandomMessageRow = {
  id: string;
  body: string;
  category: RandomMessageCategory;
  source: string | null;
  active: boolean;
  created_at: Date;
  updated_at: Date;
};

function mapRandomMessage(row: RandomMessageRow): RandomMessage {
  return {
    id: row.id,
    body: row.body,
    category: row.category,
    source: row.source,
    active: row.active,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export function validateRandomMessageInput(input: RandomMessageInput) {
  if (!input.body || input.body.length > RANDOM_MESSAGE_LIMITS.body) {
    return `Message must be between 1 and ${RANDOM_MESSAGE_LIMITS.body.toLocaleString()} characters.`;
  }
  if (!isRandomMessageCategory(input.category)) return "Choose a valid category.";
  if (input.source && input.source.length > RANDOM_MESSAGE_LIMITS.source) {
    return `Source is limited to ${RANDOM_MESSAGE_LIMITS.source} characters.`;
  }
  return null;
}

export async function getAllRandomMessages(params: URLSearchParams) {
  const db = await database();
  const { limit, offset, search } = listQuery(params);
  const { rows } = await db.query<
    RandomMessageRow & { total: number; active_count: number; categories: number }
  >(
    `
 WITH filtered AS (SELECT id,body,category,source,active,created_at,updated_at FROM random_messages
 WHERE ($1='all' OR category=$1) AND strpos(lower(concat_ws(' ',body,source)),lower($2))>0)
 SELECT *,count(*) OVER()::int AS total,count(*) FILTER(WHERE active) OVER()::int AS active_count,
 (SELECT count(DISTINCT category)::int FROM filtered WHERE active) AS categories
 FROM filtered ORDER BY updated_at DESC,id DESC LIMIT $3 OFFSET $4`,
    [params.get("category") || "all", search, limit, offset],
  );
  return {
    messages: rows.map(mapRandomMessage),
    total: rows[0]?.total ?? 0,
    active: rows[0]?.active_count ?? 0,
    categories: rows[0]?.categories ?? 0,
  };
}

export async function getRandomMessage(category?: RandomMessageCategory) {
  const db = await database();
  const result = await db.query<RandomMessageRow>(
    `
      SELECT id, body, category, source, active, created_at, updated_at
      FROM random_messages
      WHERE active = TRUE AND ($1::text IS NULL OR category = $1)
      ORDER BY id
      LIMIT 1 OFFSET (SELECT floor(random()*count(*))::bigint FROM random_messages WHERE active AND ($1::text IS NULL OR category=$1))
    `,
    [category ?? null],
  );
  return result.rows[0] ? mapRandomMessage(result.rows[0]) : null;
}

export async function createRandomMessage(input: RandomMessageInput) {
  const db = await database();
  const result = await db.query<RandomMessageRow>(
    `
      INSERT INTO random_messages (body, category, source, active)
      VALUES ($1, $2, $3, $4)
      RETURNING id, body, category, source, active, created_at, updated_at
    `,
    [input.body, input.category, input.source, input.active],
  );
  return mapRandomMessage(result.rows[0]);
}

export async function updateRandomMessage(id: string, input: RandomMessageInput) {
  const db = await database();
  const result = await db.query<RandomMessageRow>(
    `
      UPDATE random_messages
      SET body = $2, category = $3, source = $4, active = $5, updated_at = NOW()
      WHERE id = $1
      RETURNING id, body, category, source, active, created_at, updated_at
    `,
    [id, input.body, input.category, input.source, input.active],
  );
  return result.rows[0] ? mapRandomMessage(result.rows[0]) : null;
}

export async function deleteRandomMessage(id: string) {
  const db = await database();
  const result = await db.query("DELETE FROM random_messages WHERE id = $1", [id]);
  return Boolean(result.rowCount);
}
