import { ProjectCard } from "@/components";
import { type SiteTextValues, getProjectSummary } from "@/lib/site-text";
import { getListings } from "@/utils/utils";
import { Column } from "@once-ui-system/core";
import type { ReactNode } from "react";
import styles from "./Projects.module.scss";

interface ProjectsProps {
  range?: [number, number?];
  exclude?: string[];
  portfolioPreview?: ReactNode;
  text?: SiteTextValues;
}

export async function Projects({ range, exclude, portfolioPreview, text }: ProjectsProps) {
  const sortedProjects = (await getListings("projects")).filter(
    (post) => !exclude?.includes(post.slug),
  );
  const displayedProjects = range
    ? sortedProjects.slice(range[0] - 1, range[1] ?? sortedProjects.length)
    : sortedProjects;

  return (
    <Column className={styles.list} fillWidth gap="xl" marginBottom="40" paddingX="l">
      {displayedProjects.map((post) => (
        <ProjectCard
          key={post.slug}
          href={`/projects/${post.slug}`}
          images={post.metadata.images}
          title={post.metadata.title}
          description={
            text ? getProjectSummary(text, post.slug, post.metadata.summary) : post.metadata.summary
          }
          hasContent={post.hasContent}
          avatars={
            post.metadata.team?.map((member) => ({
              src: member.avatar,
              unoptimized: member.avatar === "/images/profilepic.png",
            })) || []
          }
          link={post.metadata.link || ""}
          desktopPreview={post.slug === "magic-portfolio" ? portfolioPreview : undefined}
        />
      ))}
    </Column>
  );
}
