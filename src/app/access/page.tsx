import { PageAccessForm } from "@/components/PageAccessForm";
import { getSiteText } from "@/lib/site-text";

export const dynamic = "force-dynamic";

type AccessPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

import { getReturnPath } from "@/lib/return-path";

export default async function AccessPage({ searchParams }: AccessPageProps) {
  const [params, text] = await Promise.all([searchParams, getSiteText("access")]);

  return (
    <PageAccessForm
      returnTo={getReturnPath(params.next)}
      headline={text["access.headline"]}
      description={text["access.description"]}
      formHeading={text["access.formHeading"]}
    />
  );
}
