import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { NoteManager } from "@/components/admin/NoteManager";
import { requireAdminSession } from "@/lib/require-admin";
import { Column } from "@once-ui-system/core";

export const metadata = { title: "Notes" };

export default async function AdminPage() {
  await requireAdminSession();
  return (
    <Column fillWidth gap="24">
      <AdminPageHeader
        eyebrow="Content / Writing"
        title="Notes"
        description="A space for your thoughts. Write, refine, and choose what to share."
      />
      <NoteManager />
    </Column>
  );
}
