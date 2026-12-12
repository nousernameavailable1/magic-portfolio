# Editing and publishing content

Start with the surface you want to change. Admin edits take effect through PostgreSQL. Source changes reach production with the next [website release](database.md#release-procedure).

## Where do I change this?

| Content | Edit here | What to check |
|---|---|---|
| Name, role, location, languages, social links, page titles and descriptions | [content.tsx](../src/resources/content.tsx) | [About](../src/components/about/DesktopAboutHero.tsx) uses `essential` links. [Footer](../src/components/Footer.tsx) filters LinkedIn, Instagram and Threads by name. Register new icons in [icons.ts](../src/resources/icons.ts). |
| Home headline, subline, directory text and section descriptions | **Admin → Site content** at `/admin/text` | [Home](../src/app/page.tsx) selects alternate fields from 01:00 through 05:59 in the configured location. Visible text and metadata can differ. |
| Work experience, studies or technical skills | Collection editors under **Site content** | Each collection has a revision. If saving returns 409, keep the draft, compare it to the latest version and reapply the intended changes. See [About image mapping](../src/lib/about-images.ts) and [asset sources](../public/images/about/SOURCES.md). |
| Theme, fonts, effects, sharing buttons and canonical origin | [once-ui.config.ts](../src/resources/once-ui.config.ts) | Check the `system` theme in light and dark modes. Shared overrides live in [custom.css](../src/resources/custom.css). Keep feature styles in their SCSS modules. |
| Avatar, favicon and social preview | [Profile image](../public/images/profilepic.png), [favicon](../src/app/favicon.ico) and [OG renderer](../src/app/api/og/generate/route.tsx) | The renderer reads the profile file directly. Update its path too if renaming the avatar. Check a title containing spaces or punctuation. |
| Blog and project articles | [Blog posts](../src/app/blog/posts/) and [project files](../src/app/projects/projects/) | Use the [publishing checklist](#publishing-checklist). A file alone does not create independent map controls. |
| Notes, messages, moderation and invoices | Dedicated admin pages | See the [feature map](architecture.md). Notes and visitor text stay outside the MDX compiler. |
| Visibility and access | **Admin → Site map → Public pages** at `/admin/map` | Check both the section and any child. See [route controls](#route-controls). |

### Why a text edit may be invisible

[Site text](../src/lib/site-text.ts) resolves each key in this order, using the first available value.

1. A saved override in `site_text`.
2. A database default in `site_text_defaults`.
3. The built-in definition in `src/lib/site-text.ts`.

**Save** sets the override. **Set default** stores a new database default and clears the override. **Reset to default** clears the override, so it can reveal a database default even after the built-in copy changes. Structured About entries use `about_collections` separately. Update the [source record](../public/images/about/SOURCES.md) whenever an About asset changes.

## MDX authoring

Use a unique lowercase, hyphenated filename. For example, `src/app/blog/posts/build-notes.mdx` maps to `/blog/build-notes`. Keep files directly in the collection directory. The [loader](../src/utils/utils.ts) reads frontmatter with `gray-matter` and sorts by `publishedAt` descending. Use a valid, quoted ISO date. A future date does not schedule publication.

```yaml
---
title: "What changed in the gallery"
publishedAt: "2026-12-12"
summary: "How the gallery chooses images for the site."
tag: "Development"
image: "/images/gallery/horizontal-1.jpg"
---
```

Use `title`, `publishedAt` and `summary` for both collections. The loader also accepts `subtitle`. Blog RSS uses the summary and optional singular `tag`. A static `image` can override a detail page's generated social image. Use site-root paths for files under `public/`.

For projects, `images` is an ordered list of media paths. The first image is the regular detail cover. `team` is a list of records with `name`, `role`, `avatar` and `linkedIn`. `link` is the optional project destination. See a [real project file](../src/app/projects/projects/self-hosted-vpn.mdx). Give articles a body so the card can offer a detail view.

### Components

Only trusted repository authors should edit MDX. The [renderer](../src/components/mdx.tsx) maps Markdown headings, paragraphs, links, images, lists and code to React components. Use a language on fenced code blocks. For custom JSX, import the component in the renderer and expose it in its `components` object before using that name in an article. Check headings with and without links. See the [component demonstration](../src/app/blog/posts/components.mdx). Never interpolate visitor submissions or saved database text into MDX source.

### Project exceptions

- `magic-portfolio` and `self-hosted-vpn` use `projects.magicPortfolio.summary` and `projects.selfHostedVpn.summary` where [getProjectSummary](../src/lib/site-text.ts) is used. Check the project list and detail metadata after editing an MDX summary.
- The [project page](../src/app/projects/%5Bslug%5D/page.tsx) renders [MagicPortfolioCaseStudy](../src/components/projects/MagicPortfolioCaseStudy.tsx) when source metrics load. The MDX body is the fallback. Review both when updating the story. The project also excludes `simple-portfolio-builder` from its related cards.
- The featured project is selected by `home.featured.href` from permitted projects. Its home description is a separate editable field. The historical Once UI walkthrough and the VPN case study describe their own subjects. Neither provides deployment instructions for this app.

## Route controls

| Control | Owner | Effect |
|---|---|---|
| Enabled | [Route registry](../src/lib/route-registry.ts) | A disabled managed path or disabled parent blocks the page. [RouteGuard](../src/components/RouteGuard.tsx) also checks client rendering. |
| Navigation | Registry `navigation` and [Header](../src/components/Header.tsx) | Enabled entries can appear in primary, secondary or more navigation. The theme configuration imports a derived route map. |
| Listed | Registry default plus saved **In map / Hidden** setting | Controls the public directory and article listings. Hiding a parent hides its children. A direct link or header item may still work. |
| Locked | Registry default plus saved **Public / Locked** setting | [Proxy](../src/proxy.ts) requires the page session for a locked route or ancestor. Unlocking a section leaves each child's own setting in effect. |
| Indexable | [Effective policy](../src/lib/public-routes.ts) | Only eligible, enabled, listed and unlocked registry entries enter the sitemap. A page session does not make locked content indexable. |

## Publishing checklist

1. Check the file path, frontmatter, body, asset paths and component names. Review changes to trusted MDX as executable content. Production caches its index per process, so publish changes through a new build and release.
2. Add an explicit child entry with the exact path and parent to the registry for separate controls. An unregistered slug can inherit the nearest parent without getting its own map or sitemap row. A new top-level route also needs a page, coverage in the static [Proxy matcher](../src/proxy.ts) and a navigation choice.
3. Inspect saved settings for both parent and child. Test a signed-out direct visit and a visit with the page password. Check the directory, header, section list, featured and related cards. A hidden, unlocked article should remain reachable by URL. A locked article should require access even by URL.
4. Check the title, summary, generated or static image and structured metadata. Compare `/api/rss`, `/sitemap.xml` and `/robots.txt`. RSS can return 401 for a locked blog and filters child entries for each visitor. Protected content must stay out of anonymous results.
5. Before renaming or retiring a file, review [redirects](../next.config.mjs), saved path settings, internal links, featured references, project overrides, [permission fixtures](../scripts/test-permissions.mjs) and [standalone asset checks](../.github/workflows/validate.yml). Plan any saved-path migration alongside the rename. Preserve existing URLs where possible.

## Gallery

Prepare a web copy, check metadata and add its `src`, meaningful `alt`, width and height to `gallery.images` in [content.tsx](../src/resources/content.tsx). Check the rendered aspect ratio, keyboard navigation and focus return after closing the viewer.

`npm run optimize:gallery` [processes existing files](../scripts/optimize-gallery-images.mjs) matching `img_*.avif` directly under `public/images/gallery/`. It replaces oversized files in place, limiting the long edge to 3200 pixels. Review the image diff and dimensions. Prepare AVIF copies separately from HEIC or JPEG originals.

Tracked masters under `public/images/gallery/originals/` are excluded from the production Docker build context by [.dockerignore](../.dockerignore). They remain in Git and can be served in a local checkout. Review privacy and embedded metadata before adding any asset.
