import { WallModeration } from "@/components/wall/WallModeration";
import { requireAdminSession } from "@/lib/require-admin";

export const metadata = { title: "Uber moderation" };

export default async function AdminUberPage() {
  await requireAdminSession();
  return <WallModeration board="uber" />;
}
