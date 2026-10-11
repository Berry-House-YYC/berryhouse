const fs = require("fs");
const path = require("path");
const tagColors = require("./src/_data/tagColors.json");
const fontawesome = require("./src/_data/fontawesome.js");
const matter = require("gray-matter");
let techColors = {};
try { techColors = require("./src/_data/techColors.json"); } catch {}


function colorChannel(value) {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hexColor) {
  const hex = String(hexColor || "").trim().replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  const red = colorChannel(parseInt(hex.slice(0, 2), 16) / 255);
  const green = colorChannel(parseInt(hex.slice(2, 4), 16) / 255);
  const blue = colorChannel(parseInt(hex.slice(4, 6), 16) / 255);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(first, second) {
  const firstLum = relativeLuminance(first);
  const secondLum = relativeLuminance(second);
  if (firstLum === null || secondLum === null) return 0;
  const lighter = Math.max(firstLum, secondLum);
  const darker = Math.min(firstLum, secondLum);
  return (lighter + 0.05) / (darker + 0.05);
}


function readImageDimensions(imagePath) {
  try {
    const buffer = fs.readFileSync(imagePath);

    if (buffer.length >= 24 && buffer.subarray(1, 4).toString() === "PNG") {
      return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
    }

    if (buffer.length >= 10 && buffer.subarray(0, 6).toString().startsWith("GIF")) {
      return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
    }

    if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
      let offset = 2;
      while (offset + 9 < buffer.length) {
        if (buffer[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const marker = buffer[offset + 1];
        const length = buffer.readUInt16BE(offset + 2);
        const isStartOfFrame = (marker >= 0xc0 && marker <= 0xc3) ||
          (marker >= 0xc5 && marker <= 0xc7) ||
          (marker >= 0xc9 && marker <= 0xcb) ||
          (marker >= 0xcd && marker <= 0xcf);
        if (isStartOfFrame) {
          return { width: buffer.readUInt16BE(offset + 7), height: buffer.readUInt16BE(offset + 5) };
        }
        offset += 2 + length;
      }
    }
  } catch {}
  return null;
}

function markdownToText(value) {
  return String(value || "")
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\{%[\s\S]*?%\}/g, " ")
    .replace(/\{\{[\s\S]*?\}\}/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#>*_~|]+/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function htmlToText(value) {
  return String(value || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

module.exports = function (eleventyConfig) {
  // Passthrough static assets
  eleventyConfig.addPassthroughCopy({
    "src/assets": "/assets",
    "src/robots.txt": "/robots.txt",
    "src/manifest.webmanifest": "/manifest.webmanifest",
    "src/assets/favicon.ico": "/favicon.ico",
    "src/assets/apple-touch-icon.png": "/apple-touch-icon.png",
  });

  eleventyConfig.on("eleventy.after", ({ dir } = {}) => {
    const outputDir = (dir && dir.output) || "_site";
    const sourceRoot = "node_modules/@highlightjs/cdn-assets";
    const targetDir = `${outputDir}/assets/vendor/highlight`;
    fs.mkdirSync(`${targetDir}/styles`, { recursive: true });
    for (const file of [
      ["styles/tokyo-night-light.min.css", "styles/tokyo-night-light.min.css"],
      ["styles/tokyo-night-dark.min.css", "styles/tokyo-night-dark.min.css"],
      ["LICENSE", "LICENSE"],
    ]) {
      fs.copyFileSync(`${sourceRoot}/${file[0]}`, `${targetDir}/${file[1]}`);
    }

    // Build a small single-file Highlight.js bundle containing only the
    // grammars used by site content. The upstream CDN package keeps core and
    // grammars as ES modules with deterministic export tails; fail loudly if
    // that format changes after a dependency update rather than shipping a
    // silently broken bundle.
    const coreExport = "export{te as default};";
    const coreSource = fs.readFileSync(`${sourceRoot}/es/core.min.js`, "utf8");
    if (!coreSource.endsWith(coreExport)) {
      throw new Error("Unable to build Highlight.js bundle: unexpected core module export format");
    }
    const bundleParts = [coreSource.slice(0, -coreExport.length)];
    const languages = ["xml", "css", "bash", "json", "markdown", "javascript", "yaml"];
    for (const language of languages) {
      const languageSource = fs.readFileSync(`${sourceRoot}/es/languages/${language}.min.js`, "utf8");
      const languagePrefix = "var hljsGrammar=";
      const languageSuffix = ";export default hljsGrammar;";
      const prefixIndex = languageSource.indexOf(languagePrefix);
      if (prefixIndex === -1 || !languageSource.endsWith(languageSuffix)) {
        throw new Error(`Unable to build Highlight.js bundle: unexpected ${language} grammar format`);
      }
      const banner = languageSource.slice(0, prefixIndex);
      const grammar = languageSource.slice(prefixIndex + languagePrefix.length, -languageSuffix.length);
      bundleParts.push(`${banner}
const ${language}Grammar=${grammar};`);
    }
    bundleParts.push(`
const hljs = te;
${languages.map((language) => `hljs.registerLanguage(${JSON.stringify(language)}, ${language}Grammar);`).join("\n")}
window.hljs = hljs;
`);
    fs.writeFileSync(`${targetDir}/highlight.min.js`, bundleParts.join("\n"));
    fs.mkdirSync(`${outputDir}/assets/vendor/flexsearch`, { recursive: true });
    fs.copyFileSync(
      "node_modules/flexsearch/dist/flexsearch.compact.min.js",
      `${outputDir}/assets/vendor/flexsearch/flexsearch.compact.min.js`
    );
    fs.copyFileSync(
      "node_modules/flexsearch/LICENSE",
      `${outputDir}/assets/vendor/flexsearch/LICENSE`
    );
    fs.mkdirSync(`${outputDir}/assets/vendor/fontawesome`, { recursive: true });
    fs.copyFileSync(
      "node_modules/@fortawesome/fontawesome-free/LICENSE.txt",
      `${outputDir}/assets/vendor/fontawesome/LICENSE.txt`
    );

    const fontTargetDir = `${outputDir}/assets/fonts`;
    fs.mkdirSync(fontTargetDir, { recursive: true });
    for (const [packageName, files] of [
      ["@fontsource/public-sans", [
        "public-sans-latin-300-normal.woff2",
        "public-sans-latin-400-normal.woff2",
        "public-sans-latin-500-normal.woff2",
        "public-sans-latin-600-normal.woff2",
        "public-sans-latin-700-normal.woff2",
        "public-sans-latin-400-italic.woff2",
        "public-sans-latin-600-italic.woff2"
      ]],
      ["@fontsource/young-serif", ["young-serif-latin-400-normal.woff2"]]
    ]) {
      for (const file of files) {
        fs.copyFileSync(`node_modules/${packageName}/files/${file}`, `${fontTargetDir}/${file}`);
      }
      fs.copyFileSync(`node_modules/${packageName}/LICENSE`, `${fontTargetDir}/${packageName.replace('@fontsource/', '')}-LICENSE`);
    }
  });
  eleventyConfig.amendLibrary("md", (mdLib) => {
    const defaultImageRenderer = mdLib.renderer.rules.image ||
      ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
    mdLib.renderer.rules.image = (tokens, idx, options, env, self) => {
      const token = tokens[idx];
      const src = token.attrGet("src");
      if (typeof src === "string" && src.startsWith("/") && !src.startsWith("//")) {
        const dimensions = readImageDimensions(path.join("src", src.replace(/^\/+/, "")));
        if (dimensions) {
          if (!token.attrGet("width")) token.attrSet("width", String(dimensions.width));
          if (!token.attrGet("height")) token.attrSet("height", String(dimensions.height));
        }
        if (!token.attrGet("loading")) token.attrSet("loading", "lazy");
        if (!token.attrGet("decoding")) token.attrSet("decoding", "async");
      }
      return defaultImageRenderer(tokens, idx, options, env, self);
    };
  });

  eleventyConfig.addGlobalData("buildYear", new Date().getUTCFullYear());

  // Date filters used in templates
  eleventyConfig.addNunjucksFilter("htmlDateString", (dateObj) => {
    try {
      if (!dateObj) return "";
      const d = new Date(dateObj);
      if (Number.isNaN(d.getTime())) return "";
      return d.toISOString().slice(0, 10); // YYYY-MM-DD
    } catch {
      return "";
    }
  });

  eleventyConfig.addNunjucksFilter("trimTrailingSlash", (value) => {
    return String(value || "").replace(/\/+$/, "");
  });

  eleventyConfig.addNunjucksFilter("absoluteUrl", (path, base) => {
    if (!base) return path || "";
    const value = String(path || "/");
    if (/^https?:\/\//i.test(value) || value.startsWith("//")) return value;
    const normalizedBase = String(base).replace(/\/+$/, "");
    const normalizedPath = value.startsWith("/") ? value : `/${value}`;
    return normalizedBase + normalizedPath;
  });

  eleventyConfig.addNunjucksFilter("htmlAbsoluteUrls", (html, base) => {
    if (!base) return html || "";
    const normalizedBase = String(base).replace(/\/+$/, "");
    const absolutePath = (value) => normalizedBase + (value.startsWith("/") ? value : `/${value}`);
    return String(html || "")
      .replace(/\b(href|src)=(['"])(\/(?!\/)[^'"]*)\2/g, (match, attribute, quote, url) => `${attribute}=${quote}${absolutePath(url)}${quote}`)
      .replace(/\bsrcset=(['"])([^'"]+)\1/g, (match, quote, srcset) => {
        const rewritten = srcset.split(",").map((candidate) => {
          const parts = candidate.trim().split(/\s+/);
          if (parts[0] && parts[0].startsWith("/") && !parts[0].startsWith("//")) parts[0] = absolutePath(parts[0]);
          return parts.join(" ");
        }).join(", ");
        return `srcset=${quote}${rewritten}${quote}`;
      });
  });

  eleventyConfig.addNunjucksFilter("isPostLikeUrl", (value) => {
    return /^\/(?:blog|notes|poetry|journal)\/(?!page\/)[^/]+\/$/.test(String(value || ""));
  });

  eleventyConfig.addNunjucksFilter("breadcrumbTrail", (value, title, base) => {
    const pathValue = String(value || "/");
    const normalizedBase = String(base || "").replace(/\/+$/, "");
    const absolutePath = (urlPath) => normalizedBase + (urlPath.startsWith("/") ? urlPath : `/${urlPath}`);
    const items = [{ name: "Home", item: absolutePath("/") }];
    if (pathValue === "/") return items;

    const postSections = {
      blog: "Blog",
      notes: "Notes",
      poetry: "Poetry",
      journal: "Journal"
    };
    const segments = pathValue.split("/").filter(Boolean);
    const section = segments[0];
    if (postSections[section] && segments.length > 1 && segments[1] !== "page") {
      items.push({ name: postSections[section], item: absolutePath(`/${section}/`) });
    }
    items.push({ name: title || "Current page", item: absolutePath(pathValue) });
    return items;
  });

  eleventyConfig.addNunjucksFilter("hasCodeBlocks", (value) => {
    return /<pre(?:\s|>)/i.test(String(value || ""));
  });

  // Color helpers for badges
  eleventyConfig.addNunjucksFilter("tagColor", (tag) => {
    if (!tag) return "#6b7280"; // gray-500 fallback
    const key = String(tag).trim().toLowerCase();
    return tagColors[key] || "#6b7280";
  });

  eleventyConfig.addNunjucksFilter("contrastText", (backgroundColor) => {
    const whiteContrast = contrastRatio(backgroundColor, "#ffffff");
    const blackContrast = contrastRatio(backgroundColor, "#000000");
    return whiteContrast >= blackContrast ? "#ffffff" : "#000000";
  });

  eleventyConfig.addNunjucksFilter("techColor", (tech) => {
    if (!tech) return "#64748b"; // slate-500
    const key = String(tech).toLowerCase();
    return techColors[key] || "#64748b";
  });

  // Sort an array of templates by date descending (newest first)
  eleventyConfig.addNunjucksFilter("sortByDateDesc", (arr) => {
    if (!Array.isArray(arr)) return arr;
    return [...arr].sort((a, b) => {
      const ad = new Date(a.date || a.data?.date || 0).getTime();
      const bd = new Date(b.date || b.data?.date || 0).getTime();
      return bd - ad;
    });
  });

  // Sort portfolio items by their explicit editorial order, then title.
  eleventyConfig.addNunjucksFilter("sortPortfolio", (arr) => {
    if (!Array.isArray(arr)) return arr;
    return [...arr].sort((a, b) => {
      const ao = Number.isFinite(a.data?.order) ? a.data.order : 9999;
      const bo = Number.isFinite(b.data?.order) ? b.data.order : 9999;
      if (ao !== bo) return ao - bo;
      return String(a.data?.title || a.fileSlug || "").localeCompare(String(b.data?.title || b.fileSlug || ""));
    });
  });

  eleventyConfig.addNunjucksFilter("pngDimensions", (slug) => {
    return readImageDimensions(path.join("src", "assets", "screenshots", `${slug}-live.png`));
  });

  eleventyConfig.addNunjucksFilter("imageDimensions", (src) => {
    if (typeof src !== "string" || !src.startsWith("/") || src.startsWith("//")) return null;
    return readImageDimensions(path.join("src", src.replace(/^\/+/, "")));
  });


  eleventyConfig.addNunjucksFilter("inlineIcon", (name, className = "w-4 h-4") => {
    const glyph = fontawesome.icons[name] || fontawesome.icons.circle;
    const safeClass = String(className).replace(/[^a-zA-Z0-9_:\-\[\]\/\. ]/g, "");
    return `<svg class="${safeClass} inline-block shrink-0" viewBox="${glyph.viewBox}" aria-hidden="true" focusable="false" fill="currentColor" xmlns="http://www.w3.org/2000/svg">${glyph.body}</svg>`;
  });

  // Collections
  eleventyConfig.addCollection("posts", (collectionApi) => {
    return collectionApi.getFilteredByGlob("src/blog/**/*.md").sort((a, b) => b.date - a.date);
  });

  // Portfolio collection from markdown files in src/portfolio
  eleventyConfig.addCollection("portfolio", (collectionApi) => {
    return collectionApi.getFilteredByGlob("src/portfolio/*.md");
  });

  // Group posts into descending years and months for the archive page.
  eleventyConfig.addCollection("archiveTree", (collectionApi) => {
    const posts = collectionApi.getFilteredByGlob("src/blog/**/*.md").sort((a, b) => b.date - a.date);
    const years = new Map();

    for (const post of posts) {
      const year = post.date.getUTCFullYear();
      const month = post.date.getUTCMonth();
      if (!years.has(year)) years.set(year, new Map());
      const months = years.get(year);
      if (!months.has(month)) months.set(month, []);
      months.get(month).push(post);
    }

    return Array.from(years.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([year, months]) => ({
        year,
        months: Array.from(months.entries())
          .sort((a, b) => b[0] - a[0])
          .map(([month, monthPosts]) => ({
            month,
            label: new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(year, month, 1))),
            posts: monthPosts,
          })),
      }));
  });

  // Build a lightweight search index from blog posts and the main static pages.
  eleventyConfig.addCollection("searchIndex", (collectionApi) => {
    const posts = collectionApi.getFilteredByGlob("src/blog/**/*.md");
    const items = posts.map((item) => ({
      id: item.url,
      url: item.url,
      title: (item.data && item.data.title) || item.fileSlug || "",
      description: (item.data && item.data.description) || "",
      tags: (item.data && item.data.tags) || [],
      content: (() => {
        try {
          return markdownToText(fs.readFileSync(item.inputPath, "utf8"));
        } catch {
          return "";
        }
      })(),
      date: item.date,
    }));

    const searchablePages = [
      "index.njk",
      "about.njk",
      "services.njk",
      "portfolio.njk",
      "education.njk",
      "showcase.njk",
      "links.njk",
      "now.njk",
      "uses.njk",
      "contact.njk",
      "accessibility.njk",
      "privacy.njk",
      "work-policy.njk",
      "vaccine-policy.njk",
      "bookshelf.njk",
      "blogroll.njk",
      "sitemap.njk",
      "style.njk",
      "type.njk",
      "donate.njk",
    ];

    for (const file of searchablePages) {
      try {
        const source = fs.readFileSync(path.join("src", file), "utf8");
        const parsed = matter(source);
        const permalink = parsed.data.permalink;
        if (typeof permalink !== "string" || !permalink.startsWith("/")) continue;
        items.push({
          id: permalink,
          url: permalink,
          title: parsed.data.title || file.replace(/\.njk$/, ""),
          description: parsed.data.description || "",
          tags: [],
          content: markdownToText(parsed.content),
        });
      } catch {}
    }

    return items;
  });

  // Build tagList collection: unique tags across all posts
  eleventyConfig.addCollection("tagList", (collectionApi) => {
    const tagSet = new Set();
    collectionApi.getFilteredByGlob("src/blog/**/*.md").forEach((item) => {
      if (item.data.tags && Array.isArray(item.data.tags)) {
        item.data.tags.forEach((tag) => tagSet.add(tag));
      }
    });
    return Array.from(tagSet).sort();
  });

  // Build popularTagList collection: tags sorted by frequency, then alphabetically
  eleventyConfig.addCollection("popularTagList", (collectionApi) => {
    const counts = new Map();
    collectionApi.getFilteredByGlob("src/blog/**/*.md").forEach((item) => {
      if (item.data.tags && Array.isArray(item.data.tags)) {
        item.data.tags.forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1));
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  });

  // Build categoryList collection: unique categories across all posts
  eleventyConfig.addCollection("categoryList", (collectionApi) => {
    const categorySet = new Set();
    collectionApi.getFilteredByGlob("src/blog/**/*.md").forEach((item) => {
      if (item.data.category) {
        categorySet.add(item.data.category);
      }
    });
    return Array.from(categorySet).sort();
  });

  // Utility: take first or last N items from an array (mirrors Eleventy base blog)
  eleventyConfig.addNunjucksFilter("head", (arr, n) => {
    if (!Array.isArray(arr)) return arr;
    if (typeof n !== "number") return arr;
    if (n < 0) {
      return arr.slice(n);
    }
    return arr.slice(0, n);
  });

  // JSON stringify helper for Nunjucks (used by search.json)
  eleventyConfig.addNunjucksFilter("json", (value) => {
    try {
      const serialized = JSON.stringify(value);
      if (serialized === undefined) return "null";
      return serialized.replace(/[<>&\u2028\u2029]/g, (char) => ({
        "<": "\\u003c",
        ">": "\\u003e",
        "&": "\\u0026",
        "\u2028": "\\u2028",
        "\u2029": "\\u2029",
      })[char]);
    } catch {
      return "null";
    }
  });

  // Estimate reading time (approx. 200 words per minute)
  eleventyConfig.addNunjucksFilter("readingTime", (text) => {
    if (!text || typeof text !== "string") return "1 min read";
    const words = htmlToText(text).split(/\s+/).filter(Boolean).length;
    const minutes = Math.max(1, Math.round(words / 200));
    return `${minutes} min read`;
  });

  eleventyConfig.addNunjucksFilter("readableDate", (dateObj, format) => {
    try {
      if (!dateObj) return "";
      const d = new Date(dateObj);
      if (Number.isNaN(d.getTime())) return "";

      if (format === "MMMM") {
        return new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(d);
      }
      if (format === "MMM dd") {
        const parts = new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "2-digit",
          timeZone: "UTC",
        }).formatToParts(d);
        const month = parts.find((part) => part.type === "month")?.value || "";
        const day = parts.find((part) => part.type === "day")?.value || "";
        return `${month} ${day}`;
      }

      return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "2-digit",
        timeZone: "UTC",
      }).format(d);
    } catch {
      return "";
    }
  });

  return {
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    dir: {
      input: "src",
      includes: "_includes",
      data: "_data",
      output: "_site",
    },
  };
};
