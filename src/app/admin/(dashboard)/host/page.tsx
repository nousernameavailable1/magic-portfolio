import { HostManager } from "@/components/admin/HostManager";
import { requireAdminSession } from "@/lib/require-admin";

export const metadata = { title: "Host", robots: { index: false, follow: false } };

export default async function AdminHostPage() {
  await requireAdminSession();
  return <HostManager />;
}
