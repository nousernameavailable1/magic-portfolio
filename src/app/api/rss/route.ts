import { PAGE_SESSION_COOKIE, isValidPageSession } from "@/lib/page-auth";
import { accessFor, getRoutePolicy } from "@/lib/public-routes";
import { baseURL, blog, person } from "@/resources";
import { listPosts } from "@/utils/utils";
import { type NextRequest, NextResponse } from "next/server";

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, (character) => {
    const entities: Record<string, string> = {
      "<": "&lt;",
      ">": "&gt;",
      "&": "&amp;",
      '"': "&quot;",
      "'": "&apos;",
    };
    return entities[character];
  });
}

function toCdata(value: string) {
  return `<![CDATA[${value.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
}

export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  const policy = await getRoutePolicy().catch(() => null);
  if (!policy) return new NextResponse(null, { status: 503, headers });
  const access = accessFor(policy, "/blog");
  if (!access.enabled) return new NextResponse(null, { status: 404, headers });
  const session = isValidPageSession(request.cookies.get(PAGE_SESSION_COOKIE)?.value);
  if (access.locked && !session)
    return NextResponse.json({ error: "Password required." }, { status: 401, headers });
  const sortedPosts = listPosts("blog", policy, session);
  // Generate RSS XML
  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(blog.title)}</title>
    <link>${baseURL}/blog</link>
    <description>${escapeXml(blog.description)}</description>
    <language>${escapeXml(person.locale ?? "en")}</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${baseURL}/api/rss" rel="self" type="application/rss+xml" />
    <managingEditor>${escapeXml(person.email || "noreply@example.com")} (${escapeXml(person.name)})</managingEditor>
    <webMaster>${escapeXml(person.email || "noreply@example.com")} (${escapeXml(person.name)})</webMaster>
    <image>
      <url>${baseURL}${person.avatar || "/images/profilepic.png"}</url>
      <title>${escapeXml(blog.title)}</title>
      <link>${baseURL}/blog</link>
    </image>
    ${sortedPosts
      .map(
        (post) => `
    <item>
      <title>${escapeXml(post.metadata.title)}</title>
      <link>${baseURL}/blog/${post.slug}</link>
      <guid>${baseURL}/blog/${post.slug}</guid>
      <pubDate>${new Date(post.metadata.publishedAt).toUTCString()}</pubDate>
      <description>${toCdata(post.metadata.summary)}</description>
      ${post.metadata.tag ? `<category>${escapeXml(post.metadata.tag)}</category>` : ""}
      <author>${escapeXml(person.email || "noreply@example.com")} (${escapeXml(person.name)})</author>
    </item>`,
      )
      .join("")}
  </channel>
</rss>`;

  // Return the RSS XML with the appropriate content type
  return new NextResponse(rssXml, {
    headers: {
      "Content-Type": "application/xml",
      ...headers,
    },
  });
}
