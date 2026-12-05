# Resources section template

Extracted from the Crochets site (`qosha1/crochet-patterns`, live at https://crochets.site) and used to build the public Resources section of this app. Part 1 describes the source; part 2 describes how this repo implements it.

## 1. How the Crochets Resources section works

### Routes and files

| Route | File | Notes |
|---|---|---|
| `/resources` | `src/app/resources/page.tsx` | Index. Posts come from a headless CMS (`fetchPosts`), 20 per page, paginated with `?page=N`. |
| `/resources/[slug]` | `src/app/resources/[slug]/page.tsx` | CMS article rendered from Markdown. |
| `/resources/crochet-hook-sizes`, `/crochet-stitch-guide`, `/yarn-weight-guide`, `/yarn-calculator` | one `page.tsx` each | Hand-written guides, static data in the file. |
| `resources/layout.tsx` | | Wraps all of the above in site `Header`/`Footer` and sets section-level metadata. |

Sibling content pages (`how-to-crochet`, `crocheting`, `double-crochet`, `half-double-crochet`, `free-crochet-patterns`, `about`, `pricing`, `creators`) follow the same pattern: a hero, repeated `py-16` sections alternating `bg-white` and `bg-cream-50`, and a coral CTA band at the end. `pricing` keeps its metadata in a sibling `layout.tsx` because the page is a client component.

### Page anatomy (guide pages)

1. **Hero**: gradient band, a `Badge` ("Guide"), the `h1`, a one-paragraph intro, two buttons (primary: generate a pattern; secondary: the next guide).
2. **Content cards**: each section is a `Card` with a `CardTitle` (`h2`-level) and body.
3. **Comparison tables**: plain `<table>` in an `overflow-x-auto` wrapper; first column bold; rows from a `const` array in the page file (hook chart, yarn weight to hook, yarn-weight table). A footnote cites the data source (Craft Yarn Council) with an outbound link.
4. **Callouts**: small muted `text-xs` notes under tables ("hook sizing can vary by brand").
5. **FAQ**: a `faqs` array rendered as question/answer blocks and also fed to `generateFAQSchema`.
6. **Related links / next steps**: a final card of `Button`s linking to the other guides.
7. **CTA**: on `how-to-crochet` and similar pages, a full-width coral band with a white button.

The CMS article page (`[slug]`) is different: a dark hero with a breadcrumb `nav`, title and badges (author, read time); then a three-column grid: left rail `TableOfContents` (built by regex over `#`/`##`/`###` headings, anchors from a slugified heading), centre `article` (`MarkdownRenderer`), right rail promotional sidebar (create-a-pattern CTA, popular resources). Share button and back link sit under the article.

The index page: hero, a "Tools & guides" row (`ToolsAndGuides`, five icon cards from a hard-coded array), then a card grid of CMS posts (image, title, excerpt, author, read time, date), pagination, and an `ItemList`/`CollectionPage` JSON-LD block. A skeleton and an empty state exist for loading and no posts.

### Shared components

`Header`, `Footer`, `SiteLink` (layout); `Card`, `Badge`, `Button`, `Skeleton`, `Pagination` (ui); `ToolsAndGuides`, `MarkdownRenderer`, `ShareButton`; `JsonLd` plus generators in `src/lib/structured-data.tsx`.

### Metadata and SEO pattern

- Each page exports `metadata` (or `generateMetadata` when data is dynamic): `title`, `description`, `keywords`, `alternates.canonical` (absolute, from `siteUrl`), `openGraph` (`type: "article"` for guides, `"website"` for indexes, `siteName`, `url`), `twitter` (`summary_large_image`), `robots` (index/follow with googleBot preview limits).
- Index pages set `robots.index` from whether content exists, and put the page number in title, description and canonical for `?page=N`.
- CMS articles are indexable only when their slug is on a curated keep-list (`isIndexedPostSlug`); the sitemap applies the same filter.
- JSON-LD via `<JsonLd data={[...]}/>`: guides emit `WebPage` + `BreadcrumbList` + `FAQPage` (+ `HowTo` on `how-to-crochet`); CMS articles emit `Article` + `BreadcrumbList`; the index emits `ItemList` + `CollectionPage` (the glossary terms exist for `DefinedTermSet`). The generator library also has `Organization`, `WebSite`, `SoftwareApplication`, `Review`.

### Internal linking

Hero buttons link the next guide and the product CTA; a closing "Next steps" card links sibling guides; body copy links to `/how-to-crochet`; the index links every guide through `ToolsAndGuides`; breadcrumbs link Home and Resources.

### Sitemap and robots

`src/app/sitemap.ts` lists static routes with priority and change frequency (resources 0.7 to 0.8), then category, blog and pattern entries fetched at request time (`force-dynamic`), each wrapped in try/catch so the sitemap survives a CMS outage. `robots.ts` allows `/`, disallows `/api/`, settings and previews, and names the sitemap.

### How content is authored

Two modes. **Hard-coded**: each guide is a `.tsx` file with its tables, FAQ and copy as `const` arrays and inline JSX; adding a guide means adding code and a sitemap line. **Data-driven**: blog posts live in a CMS and render through one route and one Markdown renderer; adding a post means adding data. The weakness of the first mode, which this repo's version removes, is that metadata, JSON-LD, FAQ markup and sitemap entries are repeated by hand on every page.

## 2. How this repo implements it

Everything is data-driven. Adding an article is one file plus one line.

### Routes (all outside the sign-in wall)

| Route | Source |
|---|---|
| `/welcome` | `src/app/(public)/welcome/page.tsx`, copy in `src/content/public/landing.ts` |
| `/resources` | `src/app/(public)/resources/page.tsx` |
| `/resources/[slug]` | `src/app/(public)/resources/[slug]/page.tsx`, pre-rendered from the registry, unknown slugs 404 |
| `/sitemap.xml`, `/robots.txt` | `src/app/sitemap.ts`, `src/app/robots.ts` |

`/` stays the signed-in dashboard, so the landing page lives at `/welcome`. `(public)/layout.tsx` is separate from `(dashboard)/layout.tsx` and supplies the marketing header and footer (Sign in, Get started) and a skip link.

### Adding an article

1. Create `src/content/public/resources/<slug>.ts` exporting a `ResourceArticle` (see `types.ts`): `slug`, `title`, `description`, `excerpt`, `category`, `keywords`, dates, `readMinutes`, `takeaways`, `body` (Markdown), `faq`, `related`, `cta`, optional `howTo` and `glossary`.
2. Add it to `RESOURCES` in `src/content/public/resources/index.ts`.

The index card, route, metadata, JSON-LD, sitemap entry, footer link and related-link cards all follow. `src/content/public/__tests__/content.test.ts` fails on bad slugs, over-long descriptions, missing FAQ or takeaways, links to routes that do not exist, unknown related slugs, placeholder text and emoji.

### Page anatomy in this repo

Breadcrumb, `h1`, excerpt and date line; "Key takeaways" box; table-of-contents rail (shared `TableOfContents`); Markdown body rendered by the shared `MarkdownRenderer` (GFM tables are the comparison tables; blockquotes are the callouts); FAQ as native `<details>`; "Keep reading" cards from `related`; closing CTA band. Components: `src/components/public/` (`ArticleView`, `LandingView`, `blocks.tsx` with `Section`, `CardGrid`, `FaqList`, `CtaBand`, `ResourceCard`).

### SEO

`src/lib/public-seo.ts` builds metadata (title, description, keywords, canonical, Open Graph, Twitter, robots) and JSON-LD. Article pages emit `Article`, `BreadcrumbList`, `FAQPage`, plus `HowTo` or `DefinedTermSet` when the article has those fields; the index emits `CollectionPage`, `ItemList`, `BreadcrumbList`; the landing page emits `Organization`, `WebSite`, `WebPage`, `FAQPage`. Generators come from `@startsimpli/api/blog`. The origin comes from `NEXT_PUBLIC_SITE_URL` (set it at build time).

### Indexing

The root layout marks the app `noindex, nofollow`; public pages override with `index, follow`. `robots.txt` allows `/welcome`, `/resources`, `/logo.svg` and `/_next/static/`, disallows everything else, and lists the sitemap, which contains only public routes.

### Providers

`AppProviders` (client) wraps the auth, query and toast providers that used to sit in the root layout and skips them on public paths, so public visits make no session-refresh request. App routes are unchanged.
