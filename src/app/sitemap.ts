import { accessFor, getRoutePolicy } from "@/lib/public-routes";
import { baseURL } from "@/resources";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  const policy = await getRoutePolicy();
  return policy.states
    .filter((r) => accessFor(policy, r.path).indexable)
    .map(({ path }) => ({ url: baseURL + (path === "/" ? "" : path) }));
}
