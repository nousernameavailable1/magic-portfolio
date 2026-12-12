import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { database } from "./database";

export const ADMIN_SESSION_COOKIE = "portfolio_admin_session";
export const ADMIN_USERNAME = "Talal Kadli";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function equalsSecret(value: string, secret: string) {
  const valueBuffer = Buffer.from(value);
  const secretBuffer = Buffer.from(secret);
  return valueBuffer.length === secretBuffer.length && timingSafeEqual(valueBuffer, secretBuffer);
}

function sign(value: string, secret: string) {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function isValidAdminPassword(password: string) {
  const configuredPassword = process.env.ADMIN_PASSWORD;
  return Boolean(configuredPassword && equalsSecret(password, configuredPassword));
}

export function isValidAdminUsername(username: string) {
  return username === ADMIN_USERNAME;
}

export async function createAdminSession() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) return null;

  const id = randomUUID();
  const exp = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const db = await database();
  await db.query(
    `WITH expired AS (DELETE FROM admin_sessions WHERE expires_at<=now())
  INSERT INTO admin_sessions(id,expires_at) VALUES ($1,$2)`,
    [id, new Date(exp)],
  );
  const payload = Buffer.from(JSON.stringify({ id, exp })).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

function sessionId(session: string | undefined) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!session || !secret || secret.length < 32) return false;

  const [payload, signature, ...extra] = session.split(".");
  if (
    !payload ||
    !signature ||
    extra.length > 0 ||
    !equalsSecret(signature, sign(payload, secret))
  ) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      id?: unknown;
      exp?: unknown;
    };
    return typeof parsed.id === "string" &&
      typeof parsed.exp === "number" &&
      parsed.exp > Date.now()
      ? parsed.id
      : null;
  } catch {
    return false;
  }
}

export async function isValidAdminSession(session: string | undefined) {
  const id = sessionId(session);
  if (!id) return false;
  try {
    const db = await database();
    const result = await db.query("SELECT 1 FROM admin_sessions WHERE id=$1 AND expires_at>now()", [
      id,
    ]);
    return result.rowCount === 1;
  } catch {
    console.error("Admin session validation unavailable");
    return false;
  }
}
export async function revokeAdminSession(session: string | undefined) {
  const id = sessionId(session);
  if (id) await (await database()).query("DELETE FROM admin_sessions WHERE id=$1", [id]);
}

export const adminSessionCookie = {
  httpOnly: true,
  maxAge: SESSION_MAX_AGE_SECONDS,
  path: "/",
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
};
