# Berry House Production Guide

This guide covers routine content and maintenance work for the production Berry House website. It is not a starter-template setup guide; inherited generic starter documentation is preserved in `_archive/starter-docs-2026-12-29/`.

## Before You Start

Use current Node.js 24 LTS or Node.js 26+, then install dependencies from the lockfile:

```bash
npm ci
```

Useful commands:

```bash
npm run dev          # local server and CSS watcher
npm run build        # production build
npm test             # build, static validation, and browser tests
npm run test:build   # static generated-output validation only
npm run test:e2e     # Playwright browser tests only
```

The production output directory is `_site/`. Do not edit files there directly; they are regenerated.

## Adding a Blog Post

Create a Markdown file in `src/blog/`. Use this front matter shape:

```yaml
---
layout: layouts/post.njk
title: Post title
subtitle: Optional subtitle
author: Brennan Kenneth Brown
date: 2026-12-29
description: One or two sentences used for metadata, search, and cards.
tags: [tag-one, tag-two]
category: announcements
featuredImage: /assets/blog/example.jpg
featuredImageAlt: Concise description of the image, or '' if decorative
---
```

Then write Markdown below the second `---` line.

Before publishing, check:

- the date is correct and in `YYYY-MM-DD` form
- every external link is correct
- `featuredImage` points at an existing file when present
- `featuredImageAlt` describes informative images; use an empty string for decorative images rather than generic filler alt text
- tags use lowercase, hyphenated names
- the post renders correctly with `npm run dev`
- `npm test` passes before deployment

Dates are rendered in UTC so local builds and Netlify builds produce the same visible date.

## Adding or Updating a Portfolio Entry

Portfolio entries are Markdown files in `src/portfolio/`. They use an explicit editorial `order`, not publication date, to control the portfolio index.

Typical front matter:

```yaml
---
layout: layouts/portfolio.njk
title: Project Name
description: >-
  Short factual summary shown on the portfolio index and detail page.
links:
  repo: 'https://github.com/example/project'
  demo: 'https://example.com'
tech:
  - Eleventy
  - Netlify
order: 120
---
```

Optional status fields:

```yaml
status: in-progress    # in-progress, early-access, paused, archived, or offline
statusNote: >-
  Short public explanation of the current state.
repoPrivate: true      # renders a private-repository note instead of a repo link
demoOffline: true      # renders an offline note instead of a demo link
```

Use `repoPrivate` or `demoOffline` instead of publishing links that are dead, private, or intentionally retired. Keep archived projects factual rather than quietly removing them.

### Portfolio ordering

Orders are assigned in increments of 10 so new entries can be inserted without renumbering everything. Lower numbers appear first. Calgary Groups is currently first; legacy and less representative work appears later.

### Portfolio screenshots

Screenshots are named after the portfolio slug:

```text
src/assets/screenshots/<slug>-live.png
```

For `src/portfolio/calgary-groups.md`, the expected file is:

```text
src/assets/screenshots/calgary-groups-live.png
```

The build generates responsive AVIF, WebP, and JPEG variants automatically for both portfolio and showcase screenshots. You do not need to commit generated variants. If portfolio images look stale, retake them with:

```bash
npm run shots:portfolio:live
```


## Search

The search index is generated at `/search.json` from blog post titles, descriptions, tags, and content. The main search box lazy-loads the FlexSearch engine and index only after a visitor starts searching. The dedicated `/search/` page loads them immediately because search intent is explicit.

If search behaviour changes, run:

```bash
npx playwright test tests/e2e/search.spec.js --project=chromium
```

## Icons, Fonts, and Syntax Highlighting

Do not add CDN links for these assets.

- Icons use the `icon()` Nunjucks macro in `src/_includes/partials/icons.njk`.
- Icon SVG data comes from the pinned `@fortawesome/fontawesome-free` package.
- Fonts come from pinned Fontsource packages and are copied into `_site/assets/fonts/`.
- Highlight.js is bundled at build time from `@highlightjs/cdn-assets` with only the grammars used by site content, and emitted only for pages containing `<pre>` blocks. If a new code language is added to content, add that grammar to the bundle list in `.eleventy.js`; the build validation is designed to catch omissions.
- FlexSearch is copied from the pinned `flexsearch` package.

If a new icon is needed, add its mapping in `src/_data/fontawesome.js`, then use the macro. Keep Font Awesome's embedded attribution comments intact.

## Accessibility Expectations

The site treats accessibility as a production requirement:

- semantic headings and landmarks
- keyboard-visible focus states
- sufficient colour contrast in light and dark themes
- reduced-motion and contrast toggles
- no horizontal overflow on mobile
- images need meaningful alt text unless decorative
- controls need labels or accessible names

Run the WCAG browser checks before merging broad template or CSS changes:

```bash
npx playwright test tests/e2e/accessibility-contrast.spec.js --project=chromium
npx playwright test tests/e2e/accessibility.spec.js --project=chromium
```

## Feeds, Metadata, and Links

The build generates:

- `/feed.xml` as valid Atom XML
- `/sitemap.xml`
- `/robots.txt`
- `/manifest.webmanifest`
- canonical, Open Graph, Twitter Card, and JSON-LD metadata

Local Open Graph images and internal links are validated by `npm run test:build`. If a link intentionally depends on a Netlify redirect, prefer linking the final destination when it is stable.

## Contact Form Operations

The contact form uses Netlify Forms and a honeypot field. Operational setup is documented in `docs/NETLIFY_FORMS_SETUP.md`.

Do not remove these pieces from the form:

- `data-netlify="true"`
- `name="contact"`
- the hidden `form-name` input
- `netlify-honeypot="bot-field"`
- the honeypot input itself

## Security and Privacy Practices

- Keep dependencies pinned and use the committed lockfile.
- Do not commit secrets or API tokens.
- Render third-party content with DOM APIs and `textContent`.
- Avoid inline JavaScript event handlers.
- Preserve the Content Security Policy in `netlify.toml` when adding third-party assets.
- Prefer self-hosted static assets when practical.

## Deployment

Netlify runs `npm run build` and publishes `_site/`. `netlify.toml` controls the Node version, redirects, feed content type, and security headers.

Before deploying significant work:

```bash
npm test
```

Then inspect the deploy preview or production deploy for:

- feed validity
- canonical/OG metadata
- portfolio images
- mobile layout
- browser console errors

## Archiving Convention

Prefer archiving retired files under `_archive/` rather than permanently deleting them. Archived material should have a dated directory name, for example:

```text
_archive/example-retirement-2026-12-29/
```

Do not treat `_archive/` as active source code; it is not part of the Eleventy input tree.
