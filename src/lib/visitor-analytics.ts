import "server-only";

import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { database } from "./database";

export const VISITOR_COOKIE = "portfolio_visitor";

const visitorCookie = {
  httpOnly: true,
  maxAge: 60 * 60 * 24 * 365,
  path: "/",
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function getExistingVisitorId(request: NextRequest) {
  const visitorId = request.cookies.get(VISITOR_COOKIE)?.value;
  return visitorId && UUID_PATTERN.test(visitorId) ? visitorId : null;
}

export function getVisitor(request: NextRequest) {
  const visitorId = getExistingVisitorId(request);
  return visitorId ? { visitorId, created: false } : { visitorId: randomUUID(), created: true };
}

export function setVisitorCookie(response: NextResponse, visitorId: string) {
  response.cookies.set(VISITOR_COOKIE, visitorId, visitorCookie);
}

export function clearVisitorCookie(response: NextResponse) {
  response.cookies.set(VISITOR_COOKIE, "", { ...visitorCookie, maxAge: 0 });
}

export async function recordVisit(visitorId: string) {
  const db = await database();
  // Count at most one visit per visitor every 30 minutes, even across concurrent tabs.
  await db.query(
    `WITH seen AS (
    INSERT INTO site_visitors (id) VALUES ($1::uuid)
    ON CONFLICT (id) DO UPDATE SET last_seen_at=now()
    WHERE site_visitors.last_seen_at <= now() - interval '30 minutes'
    RETURNING id
  ) INSERT INTO site_visits(visitor_id) SELECT id FROM seen`,
    [visitorId],
  );
  const now = Date.now();
  if (now >= cleanupAfter) {
    cleanupAfter = now + 60 * 60 * 1000;
    await db.query(`DELETE FROM site_visits WHERE id IN
      (SELECT id FROM site_visits WHERE created_at<now()-interval '90 days' ORDER BY created_at LIMIT 5000)`);
    await db.query(`DELETE FROM site_visitors WHERE id IN
      (SELECT id FROM site_visitors WHERE last_seen_at<now()-interval '90 days' LIMIT 1000)
      AND last_seen_at<now()-interval '90 days'`);
  }
}
let cleanupAfter = 0;

export async function removeVisitor(visitorId: string) {
  const db = await database();
  await db.query("DELETE FROM site_visitors WHERE id = $1::uuid", [visitorId]);
}
