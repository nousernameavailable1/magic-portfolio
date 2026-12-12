import { auditMutation } from "./audit";
import "server-only";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { ADMIN_SESSION_COOKIE, isValidAdminSession } from "./admin-auth";
import { database } from "./database";

export function getCollection<T>(key: string, parse: (value: string | undefined) => T[]) {
  return async () => {
    const db = await database();
    const {
      rows: [row],
    } = await db.query<{ value: string; revision: number }>(
      "SELECT value,revision FROM about_collections WHERE key=$1",
      [key],
    );
    return { key, items: parse(row?.value), revision: row?.revision ?? 0 };
  };
}

export function aboutHandlers<T extends { id: string }, I extends object>(
  list: string,
  item: string,
  read: () => Promise<{ key: string; items: T[]; revision: number }>,
  parse: (input: unknown) => { input?: I; error?: string },
  defaults: object = {},
) {
  const conflict = () =>
    Response.json(
      { error: "This section changed in another tab. Reload it before saving." },
      { status: 409 },
    );
  const handle = async (request: NextRequest) => {
    if (!(await isValidAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)))
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    try {
      const { items, revision, key } = await read();
      const method = request.method;
      if (method === "GET")
        return Response.json({ [list]: items }, { headers: { "X-Revision": String(revision) } });
      if (request.headers.get("If-Match") !== `"${revision}"`) return conflict();
      const payload = method === "DELETE" ? null : await request.json().catch(() => null);
      const id = method === "DELETE" ? request.nextUrl.searchParams.get("id") : payload?.id;
      const index = items.findIndex((entry) => entry.id === id);
      if (method !== "POST" && index < 0)
        return Response.json({ error: "Entry not found." }, { status: 404 });
      let saved: object | undefined;
      const next: object[] = [...items];
      if (method === "DELETE") next.splice(index, 1);
      else {
        const parsed = parse(payload);
        if (!parsed.input) return Response.json({ error: parsed.error }, { status: 400 });
        saved = {
          ...(method === "POST" ? { ...defaults, id: randomUUID() } : items[index]),
          ...parsed.input,
        };
        if (method === "POST") next.push(saved);
        else next[index] = saved;
      }
      const db = await database();
      const result = await db.query(
        `INSERT INTO about_collections AS c(key,value)
 VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, revision=c.revision+1
 WHERE c.revision=$3 RETURNING revision`,
        [key, JSON.stringify(next), revision],
      );
      if (!result.rowCount) return conflict();
      revalidatePath("/about");
      return Response.json(saved ? { [item]: saved } : { ok: true }, {
        status: method === "POST" ? 201 : 200,
        headers: { "X-Revision": String(result.rows[0].revision) },
      });
    } catch {
      return Response.json({ error: "Could not access this section." }, { status: 503 });
    }
  };
  return {
    GET: handle,
    POST: auditMutation(`admin.${list}.post`, handle),
    PATCH: auditMutation(`admin.${list}.patch`, handle),
    DELETE: auditMutation(`admin.${list}.delete`, handle),
  };
}
