import { randomBytes, randomUUID } from "node:crypto";
import { maxLocalPartLength, validAlias } from "./alias-name";
import "server-only";
import { listQuery } from "./list-page";

import { database } from "./database";

// Personal @kadli.org mail is hosted by iCloud; disposable mail uses Cloudflare.
const DEFAULT_DOMAIN = "temp.kadli.org";
const EXPIRATION_DURATIONS = {
  "1h": 60 * 60 * 1000,
  "1d": 24 * 60 * 60 * 1000,
  "1w": 7 * 24 * 60 * 60 * 1000,
  never: null,
} as const;

export type FakemailExpiration = keyof typeof EXPIRATION_DURATIONS;
export type FakemailAlias = {
  id: string;
  email: string;
  expiresAt: string | null;
  createdAt: string;
};
export type FakemailSettings = {
  aliases: FakemailAlias[];
  configured: boolean;
  domain: string;
};

type FakemailAliasRow = {
  id: string;
  local_part: string;
  email: string;
  cloudflare_rule_id: string | null;
  operation_id: string;
  attempts: number;
  expires_at: Date | string | null;
  created_at: Date | string;
};

type CloudflareResponse<T> = {
  result_info?: { total_pages: number };
  errors?: Array<{ message?: string }>;
  result?: T;
  success?: boolean;
};

type CloudflareRule = {
  id?: string;
  name?: string;
  matchers?: Array<{ type: string; field: string; value: string }>;
};

export class FakemailError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "FakemailError";
  }
}

function getFakemailDomain() {
  const domain = (process.env.FAKEMAIL_DOMAIN?.trim() || DEFAULT_DOMAIN).toLowerCase();
  if (
    !domain ||
    domain.length > 253 ||
    !domain.includes(".") ||
    domain.startsWith(".") ||
    domain.endsWith(".") ||
    domain.includes("..") ||
    !/^[a-z0-9.-]+$/.test(domain)
  ) {
    throw new FakemailError("FAKEMAIL_DOMAIN is invalid.", 500);
  }

  return domain;
}

function getConfiguration() {
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
  const forwardTo = process.env.FAKEMAIL_FORWARD_TO?.trim().toLowerCase();

  if (!apiToken || !zoneId || !forwardTo) {
    throw new FakemailError(
      "Fakemail is not configured. Add the Cloudflare token, zone ID, and forwarding address.",
      503,
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forwardTo)) {
    throw new FakemailError("FAKEMAIL_FORWARD_TO is invalid.", 500);
  }

  return { apiToken, domain: getFakemailDomain(), forwardTo, zoneId };
}

function normalizeLocalPart(localPart: string, domain: string) {
  const normalized = localPart.trim().toLowerCase();
  const maxLength = maxLocalPartLength(domain);
  if (!validAlias(normalized, domain)) {
    throw new FakemailError(
      `Aliases must use 1-${maxLength} lowercase letters, numbers, dots, underscores, pluses, or hyphens.`,
      400,
    );
  }

  return normalized;
}

function getExpiration(expiresIn: FakemailExpiration) {
  const duration = EXPIRATION_DURATIONS[expiresIn];
  if (duration === undefined) throw new FakemailError("Invalid expiry duration.", 400);
  return duration === null ? null : new Date(Date.now() + duration);
}

function getRandomLocalPart() {
  return `mail-${randomBytes(6).toString("hex")}`;
}

function serializeAlias(row: FakemailAliasRow): FakemailAlias {
  return {
    id: row.id,
    email: row.email,
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function getCloudflareErrorMessage(payload: CloudflareResponse<unknown> | null) {
  return (
    payload?.errors
      ?.map((error) => error.message)
      .filter(Boolean)
      .join(" ") || null
  );
}

async function createCloudflareRule(email: string, operation: string) {
  const configuration = getConfiguration();
  let response: Response;

  try {
    response = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${configuration.zoneId}/email/routing/rules`,
      {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
        headers: {
          Authorization: `Bearer ${configuration.apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          actions: [{ type: "forward", value: [configuration.forwardTo] }],
          enabled: true,
          matchers: [{ type: "literal", field: "to", value: email }],
          name: `Fakemail ${operation}`,
        }),
      },
    );
  } catch {
    throw new FakemailError("Cloudflare could not be reached.", 502);
  }

  const payload = (await response
    .json()
    .catch(() => null)) as CloudflareResponse<CloudflareRule> | null;
  const ruleId = payload?.result?.id;
  if (!response.ok || !payload?.success || !ruleId) {
    throw new FakemailError(
      getCloudflareErrorMessage(payload) ?? "Cloudflare could not create the forwarding rule.",
      502,
    );
  }

  return ruleId;
}

async function deleteCloudflareRule(ruleId: string) {
  const configuration = getConfiguration();
  let response: Response;

  try {
    response = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${configuration.zoneId}/email/routing/rules/${encodeURIComponent(ruleId)}`,
      {
        method: "DELETE",
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
        headers: { Authorization: `Bearer ${configuration.apiToken}` },
      },
    );
  } catch {
    throw new FakemailError("Cloudflare could not be reached.", 502);
  }

  if (response.status === 404) return;

  const payload = (await response.json().catch(() => null)) as CloudflareResponse<unknown> | null;
  if (!response.ok || !payload?.success) {
    throw new FakemailError(
      getCloudflareErrorMessage(payload) ?? "Cloudflare could not delete the forwarding rule.",
      502,
    );
  }
}

async function getAliasById(id: string) {
  const db = await database();
  const result = await db.query<FakemailAliasRow>(
    `
      SELECT id::TEXT, local_part, email, cloudflare_rule_id, expires_at, created_at
      FROM fakemail_aliases
      WHERE id = $1 AND deleted_at IS NULL
    `,
    [id],
  );
  return result.rows[0] ?? null;
}

async function markAliasDeleted(id: string) {
  const db = await database();
  await db.query("UPDATE fakemail_aliases SET deleted_at = NOW() WHERE id = $1", [id]);
}

export function getFakemailSettings(): Pick<FakemailSettings, "configured" | "domain"> {
  try {
    return { configured: true, domain: getConfiguration().domain };
  } catch {
    return { configured: false, domain: getFakemailDomain() };
  }
}

export async function getActiveFakemailAliases(params: URLSearchParams) {
  const { limit, offset, search } = listQuery(params);
  const db = await database();
  const { rows } = await db.query<FakemailAliasRow & { total: number }>(
    `SELECT id,email,expires_at,created_at,count(*) OVER()::int AS total
 FROM fakemail_aliases WHERE deleted_at IS NULL AND cloudflare_rule_id IS NOT NULL AND strpos(lower(email),lower($1))>0
 ORDER BY created_at DESC,id DESC LIMIT $2 OFFSET $3`,
    [search, limit, offset],
  );
  return { aliases: rows.map(serializeAlias), total: rows[0]?.total ?? 0 };
}

export async function createFakemailAlias({
  expiresIn,
  localPart,
  mode,
}: {
  expiresIn: FakemailExpiration;
  localPart?: string;
  mode: "custom" | "random";
}) {
  if (mode !== "custom" && mode !== "random") {
    throw new FakemailError("Invalid alias type.", 400);
  }

  const configuration = getConfiguration();
  const expiresAt = getExpiration(expiresIn);
  const db = await database();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const normalizedLocalPart =
      mode === "random"
        ? getRandomLocalPart()
        : normalizeLocalPart(typeof localPart === "string" ? localPart : "", configuration.domain);
    const email = `${normalizedLocalPart}@${configuration.domain}`;
    // Reserve the address before any external side effect. The operation ID survives
    // a lost POST response or a crash between Cloudflare and the database.
    const operation = randomUUID();
    const reservation = await db.query<{ id: string }>(
      `
      INSERT INTO fakemail_aliases(local_part,email,expires_at,operation_id,retry_at)
      VALUES ($1,$2,$3,$4,now()+interval '2 minutes')
      ON CONFLICT (email) WHERE deleted_at IS NULL DO NOTHING RETURNING id`,
      [normalizedLocalPart, email, expiresAt, operation],
    );
    if (!reservation.rowCount) {
      if (mode === "random") continue;
      throw new FakemailError("That alias exists or is awaiting cleanup.", 409);
    }
    const id = reservation.rows[0].id;
    try {
      const rule = await createCloudflareRule(email, operation);
      const result = await db.query<FakemailAliasRow>(
        `UPDATE fakemail_aliases SET cloudflare_rule_id=$2,retry_at=NULL
       WHERE id=$1 AND deleted_at IS NULL AND attempts=0 RETURNING *`,
        [id, rule],
      );
      if (!result.rowCount) throw new FakemailError("Alias creation timed out.", 503);
      return serializeAlias(result.rows[0]);
    } catch (error) {
      // Never delete a rule on ambiguous commit. Cleanup only owns unconfirmed reservations.
      await db
        .query(
          "UPDATE fakemail_aliases SET cleanup_error='Unconfirmed creation' WHERE id=$1 AND cloudflare_rule_id IS NULL",
          [id],
        )
        .catch(() => console.error("Alias reconciliation pending", operation));
      throw error;
    }
  }

  throw new FakemailError("Could not generate a unique alias. Please try again.", 503);
}

export async function deleteFakemailAlias(id: string) {
  if (!/^\d+$/.test(id)) throw new FakemailError("Invalid alias.", 400);

  const alias = await getAliasById(id);
  if (!alias) throw new FakemailError("That alias no longer exists.", 404);

  if (!alias.cloudflare_rule_id) throw new FakemailError("Alias is awaiting reconciliation.", 409);
  await dbDeleteRequest(alias.id);
  await deleteCloudflareRule(alias.cloudflare_rule_id);
  await markAliasDeleted(alias.id);
}

async function dbDeleteRequest(id: string) {
  const db = await database();
  await db.query("UPDATE fakemail_aliases SET retry_at=now()+interval '1 minute' WHERE id=$1", [
    id,
  ]);
}

// Only compensate for rules created by this exact operation and matching address.
async function findPendingRule(alias: FakemailAliasRow) {
  const config = getConfiguration();
  const signal = AbortSignal.timeout(10000);
  for (let page = 1; ; page++) {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${config.zoneId}/email/routing/rules?page=${page}&per_page=50`,
      { signal, cache: "no-store", headers: { Authorization: `Bearer ${config.apiToken}` } },
    );
    const data = (await response.json()) as CloudflareResponse<CloudflareRule[]>;
    if (
      !response.ok ||
      !data.success ||
      !Array.isArray(data.result) ||
      !Number.isInteger(data.result_info?.total_pages)
    )
      throw new Error("Cannot reconcile aliases");
    const match = data.result.find((rule) => rule.name === `Fakemail ${alias.operation_id}`);
    if (match) {
      const matcher = match.matchers?.[0];
      if (
        !match.id ||
        match.matchers?.length !== 1 ||
        matcher?.type !== "literal" ||
        matcher.field !== "to" ||
        matcher.value !== alias.email
      )
        throw new Error("Rule mismatch");
      return match.id;
    }
    if (page >= (data.result_info?.total_pages ?? 0)) return null;
  }
}

export async function cleanupBacklog() {
  const db = await database();
  const result = await db.query(`SELECT count(*)::int AS total FROM fakemail_aliases
 WHERE deleted_at IS NULL AND (expires_at<=now() OR retry_at IS NOT NULL)`);
  return result.rows[0].total as number;
}

export async function cleanupExpiredFakemailAliases() {
  const db = await database();
  // Lease a small batch. Skip failed jobs until their own retry times.
  const { rows } = await db.query<FakemailAliasRow>(`WITH due AS(
 SELECT id FROM fakemail_aliases WHERE deleted_at IS NULL
 AND coalesce(retry_at,expires_at)<=now()
 ORDER BY coalesce(retry_at,expires_at),id LIMIT 12 FOR UPDATE SKIP LOCKED)
 UPDATE fakemail_aliases a SET retry_at=now()+interval '2 minutes',attempts=attempts+1
 FROM due WHERE a.id=due.id RETURNING a.*`);
  let deleted = 0;
  let failed = 0;
  async function worker() {
    for (let alias = rows.shift(); alias; alias = rows.shift()) {
      try {
        const ruleId = alias.cloudflare_rule_id ?? (await findPendingRule(alias));
        if (ruleId) await deleteCloudflareRule(ruleId);
        // Allow time for newly created rules to appear in list responses.
        else if (Date.now() - new Date(alias.created_at).getTime() < 600000)
          throw new Error("Waiting for confirmation");
        await markAliasDeleted(alias.id);
        deleted++;
      } catch {
        failed++;
        await db.query(
          `UPDATE fakemail_aliases SET cleanup_error='Cleanup pending',
 retry_at=now()+make_interval(mins=>least(least(attempts,8)^2,60)::int) WHERE id=$1 AND deleted_at IS NULL`,
          [alias.id],
        );
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  return { deleted, failed, backlog: await cleanupBacklog() };
}
