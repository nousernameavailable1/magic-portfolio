import "server-only";
import { cache } from "react";
import { database } from "./database";
import { publicRoutes, routeEnabled, routeFor } from "./route-registry";

export type PublicRouteState = (typeof publicRoutes)[number] & { locked: boolean; listed: boolean };
type Settings = Pick<PublicRouteState, "path" | "locked" | "listed">;
type Snapshot = {
  version: string;
  states: PublicRouteState[];
  index: Map<string, PublicRouteState>;
};

let last: Snapshot | undefined;

// A trigger changes the version in the same transaction as any policy edit.
// Never trust a previous allow decision without confirming the version, even across replicas.
export const getRoutePolicy = cache(async (): Promise<Snapshot> => {
  const previous = last;
  try {
    const db = await database();
    const {
      rows: [row],
    } = await db.query<{ version: string; settings: Settings[] | null }>(
      `
   SELECT version, CASE WHEN version IS DISTINCT FROM $1::uuid THEN
     (SELECT coalesce(json_agg(r), '[]') FROM (SELECT path, locked, listed FROM public_route_locks) r)
   END AS settings FROM route_policy_version WHERE id`,
      [previous?.version ?? null],
    );
    if (!row?.version) throw new Error();
    if (previous?.version === row.version) return previous;
    if (
      !Array.isArray(row.settings) ||
      row.settings.some(
        (r) =>
          typeof r.path !== "string" ||
          typeof r.locked !== "boolean" ||
          typeof r.listed !== "boolean",
      )
    )
      throw new Error();
    const settings = new Map(row.settings.map((r) => [r.path, r]));
    const states = publicRoutes.map((route) => ({
      ...route,
      locked: settings.get(route.path)?.locked ?? route.lockedByDefault,
      listed: settings.get(route.path)?.listed ?? route.listedByDefault,
    }));
    last = { version: row.version, states, index: new Map(states.map((r) => [r.path, r])) };
    return last;
  } catch {
    console.error("Route policy is unavailable");
    throw new Error("Route policy is unavailable.");
  }
});

export function accessFor(policy: Snapshot, path: string) {
  const definition = routeFor(path);
  let route = definition && policy.index.get(definition.path);
  if (!route || !routeEnabled(path))
    return { enabled: false, locked: true, listed: false, indexable: false };
  let locked = false;
  let listed = true;
  let indexable = true;
  while (route) {
    locked ||= route.locked;
    listed &&= route.listed;
    indexable &&= route.indexable;
    route = route.parent ? policy.index.get(route.parent) : undefined;
  }
  return { enabled: true, locked, listed, indexable: indexable && listed && !locked };
}

export async function getPublicRouteStates() {
  const policy = await getRoutePolicy();
  return policy.states.filter((r) => accessFor(policy, r.path).listed);
}
export async function getAdminRouteStates() {
  return (await getRoutePolicy()).states.map((route) =>
    route.path === "/uber" ? { ...route, label: "Uber" } : route,
  );
}
export async function updatePublicRouteSettings(
  path: string,
  updates: { locked?: boolean; listed?: boolean },
) {
  const route = publicRoutes.find((r) => r.path === path);
  if (!route) throw new Error("Unknown public route.");
  if (updates.locked === undefined && updates.listed === undefined) {
    throw new Error("No route settings were provided.");
  }

  const db = await database();

  const {
    rows: [saved],
  } = await db.query<Settings>(
    `
 INSERT INTO public_route_locks AS current (path,locked,listed)
 VALUES ($1,coalesce($2::boolean,$4),coalesce($3::boolean,$5))
 ON CONFLICT (path) DO UPDATE SET
 locked=coalesce($2,current.locked),listed=coalesce($3,current.listed),updated_at=now()
 RETURNING path,locked,listed`,
    [path, updates.locked, updates.listed, route.lockedByDefault, route.listedByDefault],
  );
  last = undefined;
  console.info(
    JSON.stringify({
      event: "portfolio.audit.permissions",
      at: new Date().toISOString(),
      ...saved,
    }),
  );
  return saved;
}
