import { RouteMapManager } from "@/components/admin/RouteMapManager";
import { getAdminRouteStates } from "@/lib/public-routes";
import { requireAdminSession } from "@/lib/require-admin";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Site map",
};

export default async function AdminMapPage() {
  await requireAdminSession();
  return <RouteMapManager initialRoutes={await getAdminRouteStates()} />;
}
