import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { FakemailManager } from "@/components/admin/FakemailManager";
import { requireAdminSession } from "@/lib/require-admin";
import { Column } from "@once-ui-system/core";

export const metadata = { title: "Fakemail" };

export default async function AdminPage() {
  await requireAdminSession();
  return (
    <Column fillWidth gap="24">
      <AdminPageHeader
        eyebrow="Tools / Email aliases"
        title="Fakemail"
        description="A little distance between your inbox and the internet."
      />
      <FakemailManager />
    </Column>
  );
}
