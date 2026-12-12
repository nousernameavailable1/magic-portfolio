import { RandomMessageManager } from "@/components/admin/RandomMessageManager";
import { requireAdminSession } from "@/lib/require-admin";

export const metadata = { title: "Random message pool" };

export default async function AdminMessagesPage() {
  await requireAdminSession();
  return <RandomMessageManager />;
}
