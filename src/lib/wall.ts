import { randomUUID } from "node:crypto";
import { database } from "@/lib/database";

export const WALL_STATUSES = ["pending", "approved", "rejected"] as const;
export type WallStatus = (typeof WALL_STATUSES)[number];
export type ModerationBoard = "wall" | "uber";
const WALL_BYPASS_SUFFIX_MAX_LENGTH = 80;

export type WallBypassSettings = {
  suffix: string;
  enabled: boolean;
};

export type WallSubmission = {
  id: number;
  body: string;
  comment: string | null;
  reactionCount: number;
  reacted: boolean;
  status: WallStatus;
  pinned: boolean;
  createdAt: string;
  reviewedAt: string | null;
  publishedAt: string | null;
};

export type RideReview = WallSubmission & { reviewerName: string | null; stars: number };

type SubmissionRow = {
  id: string;
  body: string;
  admin_note: string | null;
  status: WallStatus;
  pinned: boolean;
  created_at: Date;
  reviewed_at: Date | null;
  published_at: Date | null;
  reaction_count?: string;
  reacted?: boolean;
};

function mapSubmission(row: SubmissionRow): WallSubmission {
  return {
    id: Number(row.id),
    body: row.body,
    comment: row.admin_note,
    reactionCount: Number(row.reaction_count ?? 0),
    reacted: row.reacted ?? false,
    status: row.status,
    pinned: row.pinned,
    createdAt: row.created_at.toISOString(),
    reviewedAt: row.reviewed_at?.toISOString() ?? null,
    publishedAt: row.published_at?.toISOString() ?? null,
  };
}

export function isWallStatus(value: unknown): value is WallStatus {
  return typeof value === "string" && WALL_STATUSES.includes(value as WallStatus);
}

export async function getPublishedSubmissions(
  visitorId: string | undefined,
  params: URLSearchParams,
) {
  const db = await database();
  const loved = params.get("sort") === "loved";
  const page = Number(params.get("page"));
  const offset = Number.isSafeInteger(page) && page > 0 && page <= 1000000 ? (page - 1) * 25 : 0;
  const count = "(SELECT count(*) FROM wall_reactions r WHERE r.submission_id=s.id)";
  const { rows } = await db.query<SubmissionRow & { total: number }>(
    `
 WITH page AS MATERIALIZED (
 SELECT s.*,count(*) OVER()::int AS total ${loved ? `,${count} AS loves` : ""}
 FROM wall_submissions s WHERE s.status='approved'
 ORDER BY pinned DESC,${loved ? "loves DESC," : ""} published_at DESC,id DESC LIMIT 25 OFFSET $2)
 SELECT s.*,${loved ? "s.loves" : count} AS reaction_count,
 EXISTS(SELECT FROM wall_reactions WHERE submission_id=s.id AND visitor_id=$1::uuid) AS reacted
 FROM page s ORDER BY pinned DESC,${loved ? "loves DESC," : ""} published_at DESC,id DESC`,
    [visitorId ?? null, offset],
  );
  return { submissions: rows.map(mapSubmission), total: rows[0]?.total ?? 0 };
}

export function isValidWallBypassSuffix(value: string) {
  const suffix = value.trim();
  return (
    suffix.length > 0 &&
    suffix.toLowerCase() !== "--bypass" &&
    suffix.length <= WALL_BYPASS_SUFFIX_MAX_LENGTH &&
    !suffix.includes("\n") &&
    !suffix.includes("\r")
  );
}

function bypassTable(board: ModerationBoard) {
  return board === "uber" ? "uber_bypass_settings" : "wall_bypass_settings";
}

export async function getWallBypassSettings(
  board: ModerationBoard = "wall",
): Promise<WallBypassSettings> {
  const db = await database();
  const result = await db.query<{ suffix: string; enabled: boolean }>(
    `SELECT suffix, enabled FROM ${bypassTable(board)} WHERE id = TRUE`,
  );
  const settings = result.rows[0];
  return settings ?? { suffix: randomUUID(), enabled: false };
}

export async function saveWallBypassSettings(
  settings: Partial<WallBypassSettings>,
  board: ModerationBoard = "wall",
) {
  const suffix = settings.suffix?.trim();
  if (suffix !== undefined && !isValidWallBypassSuffix(suffix))
    throw new Error("Invalid bypass suffix.");

  const db = await database();
  const result = await db.query<WallBypassSettings>(
    `
      INSERT INTO ${bypassTable(board)} AS settings (id, suffix, enabled)
      VALUES (TRUE, COALESCE($1::text, $3), COALESCE($2::boolean, $4))
      ON CONFLICT (id) DO UPDATE
      SET suffix = COALESCE($1, settings.suffix), enabled = COALESCE($2, settings.enabled), updated_at = NOW()
      RETURNING suffix, enabled
    `,
    [suffix ?? null, settings.enabled ?? null, randomUUID(), false],
  );
  return result.rows[0];
}

export async function prepareSubmission(body: string, board: ModerationBoard = "wall") {
  const settings = await getWallBypassSettings(board);
  if (!settings.enabled || !body.toLowerCase().endsWith(settings.suffix.toLowerCase())) {
    return { body, publishImmediately: false };
  }

  const message = body.slice(0, -settings.suffix.length).trimEnd();
  return { body: message, publishImmediately: Boolean(message) };
}

export async function createSubmission(body: string, publishImmediately = false) {
  const db = await database();
  const status: WallStatus = publishImmediately ? "approved" : "pending";
  const result = await db.query<SubmissionRow>(
    `
    INSERT INTO wall_submissions (body, status, reviewed_at, published_at)
    VALUES (
      $1,
      $2,
      CASE WHEN $2 = 'approved' THEN NOW() ELSE NULL END,
      CASE WHEN $2 = 'approved' THEN NOW() ELSE NULL END
    )
    RETURNING id, body, admin_note, status, pinned, created_at, reviewed_at, published_at
  `,
    [body, status],
  );
  return mapSubmission(result.rows[0]);
}

export async function toggleWallReaction(submissionId: number, visitorId: string) {
  const db = await database();
  const client = await db.connect();

  try {
    await client.query("BEGIN");
    const submission = await client.query(
      "SELECT 1 FROM wall_submissions WHERE id = $1 AND status = 'approved' FOR UPDATE",
      [submissionId],
    );
    if (!submission.rowCount) {
      await client.query("COMMIT");
      return null;
    }

    const existingReaction = await client.query(
      "SELECT 1 FROM wall_reactions WHERE submission_id = $1 AND visitor_id = $2",
      [submissionId, visitorId],
    );
    const reacted = !existingReaction.rowCount;

    if (reacted) {
      await client.query("INSERT INTO wall_reactions (submission_id, visitor_id) VALUES ($1, $2)", [
        submissionId,
        visitorId,
      ]);
    } else {
      await client.query(
        "DELETE FROM wall_reactions WHERE submission_id = $1 AND visitor_id = $2",
        [submissionId, visitorId],
      );
    }

    const count = await client.query<{ reaction_count: string }>(
      "SELECT COUNT(*) AS reaction_count FROM wall_reactions WHERE submission_id = $1",
      [submissionId],
    );
    await client.query("COMMIT");
    return { count: Number(count.rows[0]?.reaction_count ?? 0), reacted };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export const RIDE_REVIEWS_PER_PAGE = 20;

export async function getRideReviews({ page }: { page: number }): Promise<RideReview[]> {
  const db = await database();
  const { rows } = await db.query<SubmissionRow & { reviewer_name: string | null; stars: number }>(
    `SELECT id,reviewer_name,stars,body,admin_note,status,pinned,created_at,reviewed_at,published_at
 FROM ride_reviews WHERE status='approved' ORDER BY pinned DESC,published_at DESC,id DESC LIMIT $1 OFFSET $2`,
    [RIDE_REVIEWS_PER_PAGE, (page - 1) * RIDE_REVIEWS_PER_PAGE],
  );
  return rows.map((row) => ({
    ...mapSubmission(row),
    reviewerName: row.reviewer_name,
    stars: row.stars,
  }));
}

export async function getModerationSubmissions(
  status: WallStatus | undefined,
  board: ModerationBoard,
  params: URLSearchParams,
) {
  const db = await database();
  const rides = board === "uber";
  const cursor = Number(params.get("before"));
  const filter = `($1::text IS NULL OR status=$1) AND strpos(lower(concat_ws(' ',body,admin_note${rides ? ",reviewer_name" : ""})),lower($2))>0`;
  const table = rides ? "ride_reviews" : "wall_submissions";
  const { rows } = await db.query<
    SubmissionRow & { reviewer_name: string | null; stars: number; total: number }
  >(
    `
 WITH page AS (SELECT id,body,admin_note,status,pinned,created_at,reviewed_at,published_at${rides ? ",reviewer_name,stars" : ""} FROM ${table}
 WHERE ${filter} AND ($3::bigint IS NULL OR id<$3) ORDER BY id DESC LIMIT 26)
 SELECT p.*, (SELECT count(*)::int FROM ${table} WHERE ${filter}) AS total
 ${rides ? "" : ", (SELECT count(*) FROM wall_reactions WHERE submission_id=p.id) AS reaction_count"}
 FROM page p ORDER BY id DESC`,
    [
      status ?? null,
      (params.get("q") ?? "").trim().slice(0, 160),
      Number.isSafeInteger(cursor) && cursor > 0 ? cursor : null,
    ],
  );
  const submissions = rows.slice(0, 25).map((row) => ({
    ...mapSubmission(row),
    ...(rides ? { reviewerName: row.reviewer_name, stars: row.stars } : {}),
  }));
  return {
    submissions,
    total: rows[0]?.total ?? 0,
    next: rows.length > 25 ? submissions.at(-1)?.id : null,
  };
}

export async function clearWallReactions(submissionId: number) {
  const db = await database();
  const client = await db.connect();

  try {
    await client.query("BEGIN");
    const submission = await client.query(
      "SELECT 1 FROM wall_submissions WHERE id = $1 AND status = 'approved' FOR UPDATE",
      [submissionId],
    );
    if (!submission.rowCount) {
      await client.query("COMMIT");
      return null;
    }

    const result = await client.query("DELETE FROM wall_reactions WHERE submission_id = $1", [
      submissionId,
    ]);
    await client.query("COMMIT");
    return result.rowCount ?? 0;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateSubmission(
  id: number,
  status: WallStatus,
  pinned: boolean,
  comment?: string | null,
  board: ModerationBoard = "wall",
) {
  const db = await database();
  const result = await db.query<SubmissionRow>(
    `
    UPDATE ${board === "uber" ? "ride_reviews" : "wall_submissions"}
    SET
      status = $2,
      pinned = CASE WHEN $2 = 'approved' THEN $3 ELSE FALSE END,
      admin_note = CASE
        WHEN $2 <> 'approved' THEN NULL
        WHEN $5 THEN $4
        ELSE admin_note
      END,
      reviewed_at = NOW(),
      published_at = CASE
        WHEN $2 = 'approved' THEN COALESCE(published_at, NOW())
        ELSE NULL
      END
    WHERE id = $1
    RETURNING id, body, admin_note, status, pinned, created_at, reviewed_at, published_at
  `,
    [id, status, pinned, comment ?? null, comment !== undefined],
  );
  return result.rows[0] ? mapSubmission(result.rows[0]) : null;
}

export async function deleteSubmission(id: number, board: ModerationBoard = "wall") {
  const db = await database();
  const result = await db.query(
    `DELETE FROM ${board === "uber" ? "ride_reviews" : "wall_submissions"} WHERE id = $1`,
    [id],
  );
  return result.rowCount === 1;
}
