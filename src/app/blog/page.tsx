import { Posts } from "@/components/blog/Posts";
import { DesktopPageHeading } from "@/components/public/DesktopPageHeading";
import desktop from "@/components/public/public-pages.module.scss";
import { getSiteText } from "@/lib/site-text";
import { baseURL, blog, person } from "@/resources";
import { getListings } from "@/utils/utils";
import { Column, Heading, Meta, Schema } from "@once-ui-system/core";

export async function generateMetadata() {
  return Meta.generate({
    title: blog.title,
    description: blog.description,
    baseURL: baseURL,
    image: `/api/og/generate?title=${encodeURIComponent(blog.title)}`,
    path: blog.path,
  });
}

export default async function Blog() {
  const [text, posts] = await Promise.all([getSiteText("blog"), getListings("blog")]);
  return (
    <Column className={desktop.page} maxWidth="m" paddingTop="24">
      <Schema
        as="blogPosting"
        baseURL={baseURL}
        title={blog.title}
        description={blog.description}
        path={blog.path}
        image={`/api/og/generate?title=${encodeURIComponent(blog.title)}`}
        author={{
          name: person.name,
          url: `${baseURL}/blog`,
          image: `${baseURL}${person.avatar}`,
        }}
      />
      <DesktopPageHeading
        eyebrow="THE JOURNAL"
        title="Blog"
        description={text["blog.description"]}
      />
      <Column fillWidth flex={1} gap="40">
        <Posts range={[1, 1]} thumbnail />
        <Posts range={[2, 3]} columns="2" thumbnail direction="column" />
        {posts.length > 3 && (
          <Heading
            className={desktop.sectionTitle}
            as="h2"
            variant="heading-strong-xl"
            marginLeft="l"
          >
            Earlier posts
          </Heading>
        )}
        <Posts range={[4]} columns="2" />
      </Column>
    </Column>
  );
}
