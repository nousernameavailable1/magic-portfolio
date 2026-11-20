import { WallModeration } from "@/components/wall/WallModeration";

export const metadata = { title: "Uber moderation" };

export default function AdminUberPage() {
  return <WallModeration board="uber" />;
}
