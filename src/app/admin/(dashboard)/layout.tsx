import { AdminShell } from "@/components/admin/AdminShell";
import { requireAdminSession } from "@/lib/require-admin";

export default async function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  await requireAdminSession();
  return <AdminShell>{children}</AdminShell>;
}
