import { accessFor, getRoutePolicy } from "@/lib/public-routes";
import { baseURL } from "@/resources";
export const dynamic = "force-dynamic";
export default async function robots() {
  const policy = await getRoutePolicy();
  return {
    rules: [
      {
        userAgent: "*",
        disallow: [
          "/admin",
          "/access",
          "/api/",
          ...policy.states
            .filter((r) => !accessFor(policy, r.path).indexable)
            .map((r) => (r.path === "/" ? "/$" : r.path)),
        ],
      },
    ],
    sitemap: `${baseURL}/sitemap.xml`,
  };
}
