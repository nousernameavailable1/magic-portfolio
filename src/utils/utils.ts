import "server-only";

import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

import { PAGE_SESSION_COOKIE, isValidPageSession } from "@/lib/page-auth";
import { accessFor, getRoutePolicy } from "@/lib/public-routes";
import { cookies } from "next/headers";
import { cache } from "react";

export type Team = {
  name: string;
  role: string;
  avatar: string;
  linkedIn: string;
};

export type PostMetadata = {
  title: string;
  subtitle?: string;
  publishedAt: string;
  summary: string;
  image?: string;
  images: string[];
  tag?: string;
  team: Team[];
  link?: string;
};

type Collection = "blog" | "projects";
export type PostSummary = {
  slug: string;
  metadata: Pick<PostMetadata, "title" | "image" | "tag" | "publishedAt">;
};
export type ProjectSummary = { slug: string; metadata: PostMetadata; hasContent: boolean };

// Keep both filesystem roots literal. An indirect directory lookup makes
// Turbopack trace the entire repository into the standalone server.
function getMDXFiles(collection: Collection) {
  const entries =
    collection === "blog"
      ? fs.readdirSync(path.join(process.cwd(), "src/app/blog/posts"))
      : fs.readdirSync(path.join(process.cwd(), "src/app/projects/projects"));
  return entries.filter((file) => path.extname(file) === ".mdx");
}

function readMDXFile(collection: Collection, file: string) {
  const rawContent =
    collection === "blog"
      ? fs.readFileSync(path.join(process.cwd(), "src/app/blog/posts", file), "utf8")
      : fs.readFileSync(path.join(process.cwd(), "src/app/projects/projects", file), "utf8");
  const { data, content } = matter(rawContent);

  const metadata: PostMetadata = {
    title: data.title || "",
    subtitle: data.subtitle || "",
    publishedAt: data.publishedAt,
    summary: data.summary || "",
    image: data.image || "",
    images: data.images || [],
    tag: data.tag || undefined,
    team: data.team || [],
    link: data.link || "",
  };

  return { metadata, content };
}

function makeIndex(collection: Collection) {
  const posts = getMDXFiles(collection).map((file) => {
    const { metadata, content } = readMDXFile(collection, file);
    return { slug: path.basename(file, ".mdx"), metadata, hasContent: !!content.trim() };
  });
  return posts.sort(
    (a, b) => Date.parse(b.metadata.publishedAt) - Date.parse(a.metadata.publishedAt),
  );
}
const indexes = new Map<Collection, ProjectSummary[]>();
const index = cache((collection: Collection) => {
  if (process.env.NODE_ENV !== "production") return makeIndex(collection);
  const posts = indexes.get(collection) ?? makeIndex(collection);
  indexes.set(collection, posts);
  return posts;
});

export function listPosts(
  collection: Collection,
  policy: Awaited<ReturnType<typeof getRoutePolicy>>,
  authorized: boolean,
) {
  return index(collection).filter(({ slug }) => {
    const access = accessFor(policy, `/${collection}/${slug}`);
    return access.listed && (!access.locked || authorized);
  });
}

export const getListings = cache(async (collection: Collection) => {
  const session = (await cookies()).get(PAGE_SESSION_COOKIE)?.value;
  return listPosts(collection, await getRoutePolicy(), isValidPageSession(session));
});

export const getArticle = cache(async (collection: Collection, slug: string) => {
  const post = index(collection).find((p) => p.slug === slug);
  if (!post) return;
  const session = (await cookies()).get(PAGE_SESSION_COOKIE)?.value;
  const access = accessFor(await getRoutePolicy(), `/${collection}/${slug}`);
  if (!access.enabled || (access.locked && !isValidPageSession(session))) return;
  return {
    ...post,
    content: readMDXFile(collection, `${post.slug}.mdx`).content,
  };
});
