<div align="center">
  <img src="src/assets/logo-readme.png" alt="Berry House Logo" width="200" />
</div>

# Berry House

![Berry House preview](src/assets/screenshots/screenshot.png)

[![Website](https://img.shields.io/website?url=https%3A%2F%2Fberryhouse.ca)](https://berryhouse.ca)
[![Deploy](https://img.shields.io/badge/Deploy-Netlify-00C7B7?logo=netlify)](https://www.netlify.com/)
![Node](https://img.shields.io/badge/node-24%2B-339933?logo=node.js)
![Eleventy](https://img.shields.io/badge/Eleventy-3.2-000000?logo=eleventy)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4-38B2AC?logo=tailwindcss)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg)](LICENSE)

Berry House is the production website for a small, values-driven studio building fast, accessible websites and community-centered content. It is built with Eleventy, Nunjucks, and Tailwind CSS, with an emphasis on accessibility, performance, privacy, and IndieWeb ownership.

This repository is **not a generic theme or starter**. For the reusable upstream project, see:

- [11ty Indie Web Blog Starter](https://github.com/brennanbrown/11ty-Indie-Web-Blog-Starter)
- [Starter demo](https://indieweb-blog-starter.netlify.app/)

Production links:

- Live site: https://berryhouse.ca/
- Repository: https://github.com/Berry-House-YYC/berryhouse
- Contact: hi@berryhouse.ca

## At a Glance

- Author: Brennan Kenneth Brown
- Location: Calgary, Alberta, Canada
- Focus: accessibility, performance, IndieWeb principles, digital autonomy
- Deployment: Netlify, static output in `_site/`
- Runtime requirement: current Node.js 24 LTS or Node.js 26+

## 💝 Support This Work

Berry House operates on a dual mission: providing professional services at market rates while offering pro bono and pay-what-you-can support to marginalized communities, vulnerable individuals, and low-income nonprofits.

Your support helps sustain this model and enables me to:

- Continue building free, open-source themes and tools for the IndieWeb community
- Offer accessible web development services to those who couldn't otherwise afford them
- Maintain and improve community resources like Write Club and educational content
- Dedicate time to pro bono work for social justice organizations and marginalized creators

Ways to support:

<div align="center">

[![Ko-fi](https://img.shields.io/badge/Ko--fi-F16061?style=for-the-badge&logo=ko-fi&logoColor=white)](https://ko-fi.com/brennan)
[![Patreon](https://img.shields.io/badge/Patreon-F96854?style=for-the-badge&logo=patreon&logoColor=white)](https://www.patreon.com/cw/brennankbrown)
[![GitHub Sponsors](https://img.shields.io/badge/GitHub_Sponsors-EA4AAA?style=for-the-badge&logo=github-sponsors&logoColor=white)](https://github.com/sponsors/brennanbrown)
[![Open Collective](https://img.shields.io/badge/Open_Collective-7FADF2?style=for-the-badge&logo=opencollective&logoColor=white)](https://opencollective.com/berryhouse)

</div>

Every contribution—no matter the size—makes a meaningful difference. Thank you for believing in a more accessible, equitable web. 🍓

---

## Key Sections

- [Portfolio](https://berryhouse.ca/portfolio/): client work, projects, and case studies
- [Résumé](https://berryhouse.ca/resume/): redirects to Brennan's CV site
- [Links](https://berryhouse.ca/links/): curated resources and profile links
- [Bookshelf](https://berryhouse.ca/bookshelf/): reading list and notes
- [Services](https://berryhouse.ca/services/): offerings and engagement model
- [Education](https://berryhouse.ca/education/): guides and learning materials
- [Showcase](https://berryhouse.ca/showcase/): community sites and projects
- Berry House Games: games coverage and the studio project, a sibling site currently in preparation

## Tech Stack

- Eleventy 3.2 for static generation
- Nunjucks templates and Markdown content
- Tailwind CSS 3.4 with custom accessibility and typography rules
- FlexSearch 0.8 for client-side search, lazy-loaded only after search intent
- Self-hosted fonts, syntax highlighting, and inline SVG icons
- Plausible Analytics
- Netlify Forms for the contact form
- Playwright and axe-core for browser and accessibility testing

## Local Development

Use current Node.js 24 LTS or Node.js 26+. The repository includes `.nvmrc`, `.npmrc`, and a committed lockfile.

```bash
git clone git@github.com:Berry-House-YYC/berryhouse.git
cd berryhouse
npm ci
npm run dev
```

Visit http://localhost:8080.

`npm run dev` starts both the Tailwind watcher and Eleventy server. Before the Eleventy server starts, it also generates any missing responsive portfolio-image variants so a fresh checkout works correctly in development.

## Common Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the local development environment |
| `npm run build` | Build production output in `_site/` |
| `npm test` | Build, run static validation, then run Playwright tests |
| `npm run test:build` | Validate generated files, metadata, internal links, and image variants |
| `npm run test:e2e` | Run Playwright tests across configured browsers |
| `npm run dev:images` | Generate missing responsive portfolio and showcase images |
| `npm run build:icons` | Regenerate favicons, touch icons, and brand assets from `new-logo.png` |
| `npm run shots:portfolio:live` | Refresh portfolio screenshots from live project URLs |

## Testing and CI

`npm test` performs a clean production build before running tests. The test suite includes:

- static build validation in `tests/build-test.js`
- Playwright browser tests for navigation, search, responsive layout, SEO, feeds, collections, and portfolio behaviour
- axe-core WCAG 2.1 A/AA checks in both light and dark themes
- generated internal-link and local Open Graph-image validation

GitHub Actions runs installation, `npm audit`, production build, static validation, and Chromium end-to-end tests on pushes and pull requests to `main`.

Playwright browser binaries are not installed by `npm ci`; if they are missing, run:

```bash
npm run test:install
```

## Content and Configuration

Most site-wide settings live in `src/_data/site.json`: identity, URL, social links, analytics, donation links, optional newsletter settings, and repository metadata.

Useful references:

- `GUIDE.md`: production content-editing and maintenance guide
- `docs/NETLIFY_FORMS_SETUP.md`: contact-form operations
- `docs/CHANGELOG.md`: project change log
- `docs/TODO.md`: current maintenance backlog

## Asset Pipelines

### Portfolio and showcase screenshots

Portfolio source screenshots live in `src/assets/screenshots/` as full-size PNGs; showcase sources live in `src/assets/screenshots/showcase/`. `scripts/optimize-responsive-images.js` generates 480px and 960px AVIF, WebP, and JPEG derivatives into `_site/assets/screenshots/generated/` and `_site/assets/screenshots/showcase/generated/`. Generated files are build artifacts and are not committed. Full-size PNG copies are pruned from production output after derivatives are generated.

Portfolio entries use `src/_includes/partials/portfolio-image.njk`, and showcase entries use `src/_includes/partials/showcase-image.njk`; both emit `<picture>` markup with AVIF, WebP, and JPEG fallbacks, explicit dimensions, lazy loading, and async decoding.

### Fonts, icons, and syntax highlighting

The site self-hosts front-end assets that were previously loaded from public CDNs:

- Public Sans and Young Serif are copied from pinned Fontsource packages.
- Font Awesome Free icons are read from the pinned `@fortawesome/fontawesome-free` package and rendered as inline SVGs at build time, with attribution in the footer and the upstream license copied into the build output.
- A compact Highlight.js bundle is generated at build time from the pinned `@highlightjs/cdn-assets` package, includes only the grammars used by site content, and loads only on pages containing code blocks. The build validation fails if a rendered code block introduces an unpackaged language.
- FlexSearch is copied from the pinned npm package and lazy-loaded only when a visitor uses search.

These copies are generated into `_site/` during the Eleventy build. The npm lockfile remains the source of truth for versions and auditing.

### Editorial image provenance

`src/assets/blog/strawberries.jpg` is an optimized local copy of the Unsplash CDN image `photo-1519180392711-496e450edf6a`, used under the [Unsplash license](https://unsplash.com/license); the CDN copy does not expose photographer metadata. `src/assets/blog/help-this-way.jpg` is an optimized local copy of TheDigitalArtist's [Pixabay illustration 4690879](https://pixabay.com/illustrations/help-direction-guide-support-sign-4690879/), used under the [Pixabay Content License](https://pixabay.com/service/license-summary/). Uncompressed source copies are archived in `_archive/image-originals-2026-12-29/blog-external/` for provenance.

### Logo and icons

`npm run build:icons` regenerates favicon, apple-touch-icon, manifest icon, footer/readme logo, and Open Graph assets from `new-logo.png`. The root-level `cover-opencollective.png` and `cover-opencollective.svg` files are the source cover art for the Berry House Open Collective profile.

## Security and Privacy

Production headers are configured in `netlify.toml`, including a restrictive Content Security Policy, `nosniff`, deny framing, a restrictive Permissions Policy, and a strict referrer policy.

Other deliberate choices:

- Third-party webmention and search result content is rendered through DOM APIs and `textContent`, not interpolated HTML.
- Share/copy controls use data attributes and event listeners rather than inline JavaScript.
- The unused legacy service-worker stub was archived rather than registered.
- The contact form uses Netlify's honeypot spam protection.
- No public webmention token is required for rendering mentions.
- Plausible is the only routine third-party script; editorial images, fonts, icons, search code, and syntax highlighting are self-hosted.

## IndieWeb Features

- valid Atom feed at `/feed.xml`, with `/feed`, `/rss`, `/rss.xml`, and `/atom.xml` redirects
- microformats2 markup for posts and identity
- canonical Open Graph, Twitter Card, and JSON-LD metadata
- webmention endpoint discovery and client-side mention rendering
- sitemap, robots.txt, and web manifest emission

Webmention rendering uses the public webmention.io mentions API. The legacy pingback link was removed because the upstream webmention.io XML-RPC endpoint currently returns 404 even for well-established sites.

## Deployment

Netlify builds the site with:

```bash
npm run build
```

and publishes `_site/`. `netlify.toml` pins Node.js 24, feed content types, redirects, and security headers. `/donate` redirects to `/support/`; `/resume` redirects to Brennan's CV site.

For another static host, upload the contents of `_site/` after running `npm run build` and reproduce the redirects/headers where possible.

## Project Structure

```text
src/
├── _data/              # Site configuration and structured data
├── _includes/          # Layouts, partials, icons, portfolio image markup
├── assets/             # CSS, JavaScript, images, screenshots, fonts sources
├── blog/               # Blog posts
├── education/          # Education articles
├── portfolio/          # Portfolio case studies
├── feed.njk            # Atom feed template
├── search.njk          # Search index template
└── *.njk               # Top-level pages
scripts/                # Asset generation and screenshot utilities
tests/                  # Static validation and Playwright specs
docs/                   # Operational documentation
_archive/               # Archived retired files and inherited starter docs
```

## Contributing

Contributions are welcome for production-site fixes: copy corrections, broken links, accessibility, performance, tests, and build reliability. Reusable upstream improvements should generally go to the [11ty Indie Web Blog Starter](https://github.com/brennanbrown/11ty-Indie-Web-Blog-Starter) instead.

Before opening a pull request:

1. Run `npm test`.
2. Include screenshots for visual changes.
3. Update `docs/CHANGELOG.md` and relevant operational docs in the same change.
4. Archive retired material rather than permanently deleting it when practical.

## License

GNU Affero General Public License v3.0 or later: see [LICENSE](./LICENSE) and copyright/notice information in [NOTICE](./NOTICE).

Content is licensed CC BY-NC-SA 4.0 unless otherwise noted.

## Acknowledgments

Built with [Eleventy](https://www.11ty.dev/), [Tailwind CSS](https://tailwindcss.com/), [FlexSearch](https://github.com/nextapps-de/flexsearch), [Fontsource](https://fontsource.org/), [Highlight.js](https://highlightjs.org/), and IndieWeb community tools and principles.
