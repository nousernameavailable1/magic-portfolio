import { WallModeration } from "@/components/wall/WallModeration";
import { requireAdminSession } from "@/lib/require-admin";

export const metadata = { title: "Wall moderation" };

export default async function AdminWallPage() {
  await requireAdminSession();
  return <WallModeration />;
}
