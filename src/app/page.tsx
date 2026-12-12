import { DesktopHome } from "@/components/home/DesktopHome";
import { getSiteText } from "@/lib/site-text";
import { about, baseURL, home, person } from "@/resources";
import { Column, Meta, Schema } from "@once-ui-system/core";
import styles from "./page.module.scss";
export const dynamic = "force-dynamic";

function isAfterHours() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: person.location,
    }).format(new Date()),
  );

  return hour >= 1 && hour < 6;
}

export function generateMetadata() {
  return Meta.generate({
    title: home.title,
    description: home.description,
    baseURL: baseURL,
    path: home.path,
    image: `/api/og/generate?title=${encodeURIComponent(home.title)}`,
  });
}

export default async function Home() {
  const text = await getSiteText("home");
  const afterHours = isAfterHours();
  const headline = afterHours ? text["home.afterHoursHeadline"] : text["home.headline"];
  const subline = afterHours ? text["home.afterHoursDescription"] : text["home.subline"];
  return (
    <div className={styles.page}>
      <Column className={styles.content} maxWidth="m" gap="xl" paddingY="12" horizontal="center">
        <Schema
          as="webPage"
          baseURL={baseURL}
          path={home.path}
          title={home.title}
          description={home.description}
          image={`/api/og/generate?title=${encodeURIComponent(home.title)}`}
          author={{
            name: person.name,
            url: `${baseURL}${about.path}`,
            image: `${baseURL}${person.avatar}`,
          }}
        />
        <Column fillWidth horizontal="center" gap="m">
          <DesktopHome
            headline={headline}
            subline={subline}
            afterHours={afterHours}
            directoryHeading={text["home.directoryHeading"]}
            directoryDescription={text["home.directoryDescription"]}
            featuredDescription={text["home.featuredDescription"]}
          />
        </Column>
      </Column>
    </div>
  );
}
