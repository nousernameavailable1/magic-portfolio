import { getRoutePolicy } from "@/lib/public-routes";
export const dynamic = "force-dynamic";
export async function GET() {
  const policy = await getRoutePolicy().catch(() => null);
  return new Response(null, {
    status: policy ? 204 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
