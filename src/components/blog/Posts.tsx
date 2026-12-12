import { getListings } from "@/utils/utils";
import { Grid } from "@once-ui-system/core";
import Post from "./Post";
import styles from "./Posts.module.scss";

interface PostsProps {
  range?: [number] | [number, number];
  columns?: "1" | "2" | "3";
  thumbnail?: boolean;
  direction?: "row" | "column";
  exclude?: string[];
}

export async function Posts({
  range,
  columns = "1",
  thumbnail = false,
  exclude = [],
  direction,
}: PostsProps) {
  const sortedBlogs = (await getListings("blog")).filter((post) => !exclude?.includes(post.slug));
  const displayedBlogs = range
    ? sortedBlogs.slice(range[0] - 1, range.length === 2 ? range[1] : sortedBlogs.length)
    : sortedBlogs;

  return (
    <>
      {displayedBlogs.length > 0 && (
        <Grid
          className={styles.grid}
          columns={columns}
          s={{ columns: 1 }}
          fillWidth
          marginBottom="40"
          gap="16"
        >
          {displayedBlogs.map((post) => (
            <Post
              key={post.slug}
              post={{
                slug: post.slug,
                metadata: {
                  title: post.metadata.title,
                  image: post.metadata.image,
                  tag: post.metadata.tag,
                  publishedAt: post.metadata.publishedAt,
                },
              }}
              thumbnail={thumbnail}
              direction={direction}
            />
          ))}
        </Grid>
      )}
    </>
  );
}
