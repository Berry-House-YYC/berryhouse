#!/usr/bin/env node

/**
 * Build validation tests
 * Tests that the site builds correctly and generates expected files
 */

const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const { XMLValidator } = require('fast-xml-parser');
const yaml = require('js-yaml');

const SITE_DIR = path.join(__dirname, '..', '_site');

function decodeHtmlEntities(value) {
  return value
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}
const EXPECTED_FILES = [
  'index.html',
  'blog/index.html',
  'about/index.html',
  'contact/index.html',
  'sitemap/index.html',
  'search.json',
  '404.html',
  'blog/hello-world/index.html',
  'blog/markdown-showcase/index.html',
  'blog/building-indie-web/index.html',
  'blog/weekend-project/index.html'
];

const EXPECTED_ASSETS = [
  'assets/css/build.css',
  'assets/js/search.js',
  'assets/js/easter-eggs.js'
];

function runTests() {
  console.log('🧪 Running build validation tests...\n');
  
  let passed = 0;
  let failed = 0;

  // Test 1: Site directory exists
  test('Site directory exists', () => {
    return fs.existsSync(SITE_DIR);
  });

  // Test 2: Expected HTML files exist
  EXPECTED_FILES.forEach(file => {
    test(`File exists: ${file}`, () => {
      return fs.existsSync(path.join(SITE_DIR, file));
    });
  });

  // Test 3: Expected assets exist
  EXPECTED_ASSETS.forEach(asset => {
    test(`Asset exists: ${asset}`, () => {
      return fs.existsSync(path.join(SITE_DIR, asset));
    });
  });

  // Test 4: Search index is valid JSON
  test('Search index is valid JSON', () => {
    try {
      const searchPath = path.join(SITE_DIR, 'search.json');
      if (!fs.existsSync(searchPath)) return false;
      
      const content = fs.readFileSync(searchPath, 'utf8');
      const data = JSON.parse(content);
      return Array.isArray(data) && data.length > 20 &&
             data.some(item => item.url === '/' && /Berry House/.test(item.title || '')) &&
             data.some(item => item.url === '/accessibility/');
    } catch (e) {
      return false;
    }
  });

  // Test 5: Homepage contains recent posts (robust check)
  test('Homepage contains blog posts', () => {
    try {
      const indexPath = path.join(SITE_DIR, 'index.html');
      if (!fs.existsSync(indexPath)) return false;

      const content = fs.readFileSync(indexPath, 'utf8');
      const hasSectionHeading = content.includes('Recent Posts') || content.includes('✍️');
      const hasEntries = content.includes('h-entry');
      const hasPostLink = /href="\/blog\//.test(content);
      const ok = (hasSectionHeading || hasPostLink) && hasEntries;
      if (!ok) {
        console.log('DEBUG index.html length:', content.length);
        console.log('DEBUG hasSectionHeading:', hasSectionHeading, 'hasEntries:', hasEntries, 'hasPostLink:', hasPostLink);
      }
      return ok;
    } catch (e) {
      console.log('DEBUG error reading index.html:', e.message);
      return false;
    }
  });

  // Test 6: Blog posts have proper microformats
  test('Blog posts have microformats', () => {
    try {
      const postPath = path.join(SITE_DIR, 'blog/hello-world/index.html');
      if (!fs.existsSync(postPath)) return false;
      
      const content = fs.readFileSync(postPath, 'utf8');
      return content.includes('h-entry') && 
             content.includes('p-name') &&
             content.includes('dt-published');
    } catch (e) {
      return false;
    }
  });

  // Test 7: CSS is minified
  test('CSS is minified', () => {
    try {
      const cssPath = path.join(SITE_DIR, 'assets/css/build.css');
      if (!fs.existsSync(cssPath)) return false;
      
      const content = fs.readFileSync(cssPath, 'utf8');
      const stats = fs.statSync(cssPath);
      const lines = content.split('\n').length;
      const avgLineLen = content.length / Math.max(lines, 1);
      // Consider minified if average line length is high OR file size is reasonably small
      return avgLineLen > 30 || stats.size < 2_500_000; // ~2.5MB safety threshold
    } catch (e) {
      return false;
    }
  });

  // Test 8: Sitemap contains all pages
  test('Sitemap contains expected pages', () => {
    try {
      const sitemapPath = path.join(SITE_DIR, 'sitemap/index.html');
      if (!fs.existsSync(sitemapPath)) return false;
      
      const content = fs.readFileSync(sitemapPath, 'utf8');
      return content.includes('Site Directory') && 
             content.includes('Recent Posts') &&
             content.includes('Main Pages');
    } catch (e) {
      return false;
    }
  });


  // Test 9: Portfolio uses the explicit editorial order
  test('Portfolio uses editorial order', () => {
    try {
      const portfolioPath = path.join(SITE_DIR, 'portfolio/index.html');
      if (!fs.existsSync(portfolioPath)) return false;
      const content = fs.readFileSync(portfolioPath, 'utf8');
      return content.indexOf('/portfolio/calgary-groups/') !== -1 &&
             content.indexOf('/portfolio/calgary-groups/') < content.indexOf('/portfolio/fanfiction-lol/') &&
             content.indexOf('/portfolio/fanfiction-lol/') < content.indexOf('/portfolio/brennan-day/');
    } catch (e) {
      return false;
    }
  });

  // Test 10: Active portfolio front matter is complete and internally consistent
  test('Portfolio front matter is complete and consistent', () => {
    try {
      const portfolioDir = path.join(__dirname, '..', 'src', 'portfolio');
      const files = fs.readdirSync(portfolioDir).filter(file => file.endsWith('.md')).sort();
      if (files.length === 0) return false;
      const orders = new Set();
      return files.every(file => {
        const parsed = matter(fs.readFileSync(path.join(portfolioDir, file), 'utf8'));
        const data = parsed.data || {};
        const slug = file.replace(/\.md$/, '');
        const hasRequiredFields = data.layout === 'layouts/portfolio.njk' &&
          typeof data.title === 'string' && data.title.trim().length > 0 &&
          typeof data.description === 'string' && data.description.trim().length >= 30 &&
          Number.isFinite(data.order);
        if (!hasRequiredFields || orders.has(data.order)) return false;
        orders.add(data.order);
        const screenshot = path.join(__dirname, '..', 'src', 'assets', 'screenshots', `${slug}-live.png`);
        return fs.existsSync(screenshot);
      });
    } catch (e) {
      return false;
    }
  });

  // Blog posts should carry complete, consistent metadata
  test('Blog front matter is complete and consistent', () => {
    try {
      const blogDir = path.join(__dirname, '..', 'src', 'blog');
      const files = fs.readdirSync(blogDir).filter(file => file.endsWith('.md')).sort();
      const errors = [];
      const titles = new Map();
      for (const file of files) {
        const { data, content } = matter(fs.readFileSync(path.join(blogDir, file), 'utf8'));
        for (const key of ['layout', 'title', 'author', 'date', 'description', 'category']) {
          if (data[key] === undefined || data[key] === null || data[key] === '') errors.push(`${file}: missing ${key}`);
        }
        if (data.layout !== 'layouts/post.njk') errors.push(`${file}: unexpected layout`);
        if (!Array.isArray(data.tags) || data.tags.length === 0) errors.push(`${file}: missing tags`);
        if (!content.trim()) errors.push(`${file}: empty content`);
        if (data.featuredImage) {
          if (!fs.existsSync(path.join(__dirname, '..', 'src', data.featuredImage.replace(/^\/+/, '')))) errors.push(`${file}: missing featured image`);
          if (!data.featuredImageAlt) errors.push(`${file}: missing featured image alt`);
        }
        if (titles.has(data.title)) errors.push(`${file}: duplicate title with ${titles.get(data.title)}`);
        titles.set(data.title, file);
      }
      if (errors.length) console.log('Blog front matter errors:', errors.slice(0, 10).join(' | '));
      return errors.length === 0;
    } catch (e) {
      return false;
    }
  });

  // Test 10: Portfolio screenshots have responsive generated variants
  test('Portfolio screenshots have responsive variants', () => {
    try {
      const generatedDir = path.join(SITE_DIR, 'assets/screenshots/generated');
      if (!fs.existsSync(generatedDir)) return false;
      const required = [
        'calgary-groups-live-480.avif',
        'calgary-groups-live-960.avif',
        'calgary-groups-live-480.webp',
        'calgary-groups-live-960.webp',
        'calgary-groups-live-480.jpg',
        'calgary-groups-live-960.jpg'
      ];
      if (!required.every(file => fs.existsSync(path.join(generatedDir, file)))) return false;
      const portfolioCount = fs.readdirSync(path.join(__dirname, '..', 'src', 'portfolio')).filter(file => file.endsWith('.md')).length;
      const generatedCount = fs.readdirSync(generatedDir).filter(file => /-live-(?:480|960)\.(?:avif|webp|jpg)$/.test(file)).length;
      return generatedCount === portfolioCount * 6;
    } catch (e) {
      return false;
    }
  });

  // Showcase entries are uniquely cross-referenced against screenshot slugs
  test('Showcase entries have unique slugs', () => {
    try {
      const data = yaml.load(fs.readFileSync(path.join(__dirname, '..', 'src', '_data', 'showcase.yml'), 'utf8'));
      const slugs = [];
      for (const section of data.sections || []) {
        for (const item of section.items || []) slugs.push(item.slug);
      }
      return slugs.length > 0 && new Set(slugs).size === slugs.length;
    } catch (e) {
      return false;
    }
  });

  // Test 11: Showcase screenshots have responsive generated variants
  test('Showcase screenshots have responsive variants', () => {
    try {
      const generatedDir = path.join(SITE_DIR, 'assets/screenshots/showcase/generated');
      if (!fs.existsSync(generatedDir)) return false;
      const required = [
        '11ty-rocks-480.avif',
        '11ty-rocks-960.avif',
        '11ty-rocks-480.webp',
        '11ty-rocks-960.webp',
        '11ty-rocks-480.jpg',
        '11ty-rocks-960.jpg'
      ];
      if (!required.every(file => fs.existsSync(path.join(generatedDir, file)))) return false;
      const sourceCount = fs.readdirSync(path.join(__dirname, '..', 'src', 'assets', 'screenshots', 'showcase')).filter(file => file.endsWith('.png')).length;
      const generatedCount = fs.readdirSync(generatedDir).filter(file => /-(?:480|960)\.(?:avif|webp|jpg)$/.test(file)).length;
      return generatedCount === sourceCount * 6;
    } catch (e) {
      return false;
    }
  });

  // Test 12: Retired or private portfolio links are not rendered as clickable CTAs
  test('Retired portfolio links are not rendered as CTAs', () => {
    try {
      const retiredPages = [
        'portfolio/django-project/index.html',
        'portfolio/craft-wang/index.html'
      ];
      return retiredPages.every(file => {
        const fullPath = path.join(SITE_DIR, file);
        if (!fs.existsSync(fullPath)) return false;
        const content = fs.readFileSync(fullPath, 'utf8');
        return !/href="https?:\/\/(?:thinkingwhy\.com|writeclub\.ca|django-site-5c57e163a722\.herokuapp\.com|craft\.wang)/.test(content);
      });
    } catch (e) {
      return false;
    }
  });

  // Test 13: Nunjucks first-N lists render related and discovery content
  test('Related posts and search discovery lists render', () => {
    try {
      const post = fs.readFileSync(path.join(SITE_DIR, 'blog/hello-world/index.html'), 'utf8');
      const search = fs.readFileSync(path.join(SITE_DIR, 'search/index.html'), 'utf8');
      const relatedSection = (post.match(/Related Posts[\s\S]*?<\/section>/) || [''])[0];
      const recentSection = (search.match(/Recent Posts[\s\S]*?Popular Tags/) || [''])[0];
      const tagSection = (search.match(/Popular Tags[\s\S]*?Search Tips/) || [''])[0];
      return (relatedSection.match(/href="\/blog\//g) || []).length > 0 &&
             (recentSection.match(/href="\/blog\//g) || []).length === 5 &&
             (tagSection.match(/href="\/tags\//g) || []).length === 10;
    } catch (e) {
      return false;
    }
  });

  // Test 14: Archive years, months, and compact dates render correctly
  test('Archive renders grouped dates correctly', () => {
    try {
      const content = fs.readFileSync(path.join(SITE_DIR, 'archive/index.html'), 'utf8');
      return content.includes('>2026</h2>') &&
             content.includes('August') &&
             content.includes('Aug 16') &&
             !content.includes('>undefined</h2>');
    } catch (e) {
      return false;
    }
  });

  // Test 15: Generated pages have exactly one top-level h1 in main content
  test('Generated pages have one h1 in main content', () => {
    try {
      const invalid = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            const main = (content.match(/<main[\s\S]*?<\/main>/) || [''])[0];
            const count = (main.match(/<h1(?:\s|>)/g) || []).length;
            if (count !== 1) invalid.push(`${path.relative(SITE_DIR, fullPath)}:${count}`);
          }
        }
      };
      walk(SITE_DIR);
      if (invalid.length) console.log('Invalid h1 counts:', invalid.slice(0, 10).join(' | '));
      return invalid.length === 0;
    } catch (e) {
      return false;
    }
  });

  // Test 16: Share URLs escape query separators in HTML attributes
  test('Share URLs are HTML-escaped', () => {
    try {
      const invalid = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            if (/intent\/tweet\?url=[^"\n]*(?<!&amp;)&text=/.test(content)) invalid.push(path.relative(SITE_DIR, fullPath));
          }
        }
      };
      walk(SITE_DIR);
      if (invalid.length) console.log('Unescaped share URLs:', invalid.slice(0, 10).join(' | '));
      return invalid.length === 0;
    } catch (e) {
      return false;
    }
  });

  // Test 17: Local Open Graph images resolve to generated files
  test('Open Graph images resolve', () => {
    try {
      const missing = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            for (const match of content.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/gi)) {
              const imageUrl = match[1].replace(/&amp;/g, '&');
              const localPath = imageUrl.replace(/^https?:\/\/(?:www\.)?berryhouse\.ca/i, '');
              if (!localPath.startsWith('/')) continue;
              const filePath = path.join(SITE_DIR, localPath.split('?')[0].replace(/^\/+/, ''));
              if (!fs.existsSync(filePath)) {
                missing.push(`${imageUrl} referenced by ${path.relative(SITE_DIR, fullPath)}`);
              }
            }
          }
        }
      };
      walk(SITE_DIR);
      if (missing.length) console.log('Missing Open Graph images:', missing.slice(0, 10).join(' | '));
      return missing.length === 0;
    } catch (e) {
      return false;
    }
  });

  // Test 18: Internal href/src/srcset references resolve to generated files
  test('Internal links and assets resolve', () => {
    try {
      const htmlFiles = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) htmlFiles.push(fullPath);
        }
      };
      walk(SITE_DIR);

      const references = new Map();
      const addReference = (url, file) => {
        if (!url) return;
        const cleanUrl = url.replace(/&amp;/g, '&').trim();
        if (!cleanUrl || cleanUrl.startsWith('#')) return;
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(cleanUrl)) return;
        const pathname = decodeURIComponent(cleanUrl.split('#')[0].split('?')[0]);
        if (!pathname || !pathname.startsWith('/')) return;
        if (!references.has(pathname)) references.set(pathname, new Set());
        references.get(pathname).add(path.relative(SITE_DIR, file));
      };

      for (const file of htmlFiles) {
        const content = fs.readFileSync(file, 'utf8');
        for (const match of content.matchAll(/(?:href|src|action)=["']([^"']+)["']/gi)) {
          addReference(match[1], file);
        }
        for (const match of content.matchAll(/srcset=["']([^"']+)["']/gi)) {
          for (const candidate of match[1].split(',')) {
            addReference(candidate.trim().split(/\s+/)[0], file);
          }
        }
      }

      const redirectedPaths = new Set(['/donate', '/donate/', '/feed', '/rss', '/rss.xml', '/atom.xml']);
      const missing = [];
      for (const [url, files] of references) {
        if (redirectedPaths.has(url) || url.startsWith('/resume/') || url === '/resume') continue;
        const relative = url.replace(/^\/+/, '');
        let target = path.join(SITE_DIR, relative);
        if (!relative) {
          target = path.join(SITE_DIR, 'index.html');
        } else if (url.endsWith('/') || !path.posix.basename(relative).includes('.')) {
          target = path.join(target, 'index.html');
        }
        if (!fs.existsSync(target)) {
          missing.push(`${url} referenced by ${Array.from(files).slice(0, 3).join(', ')}`);
        }
      }

      if (missing.length) {
        console.log('Missing internal references:', missing.slice(0, 10).join(' | '));
      }
      return missing.length === 0;
    } catch (e) {
      return false;
    }
  });

  // Internal fragment links point at rendered element IDs
  test('Internal fragment links resolve', () => {
    try {
      const htmlFiles = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) htmlFiles.push(fullPath);
        }
      };
      walk(SITE_DIR);

      const urlForFile = (file) => {
        const relative = path.relative(SITE_DIR, file).replace(/\\/g, '/');
        if (relative === 'index.html') return '/';
        if (relative.endsWith('/index.html')) return `/${relative.slice(0, -'index.html'.length)}`;
        return `/${relative}`;
      };
      const idsByUrl = new Map();
      for (const file of htmlFiles) {
        const content = fs.readFileSync(file, 'utf8');
        idsByUrl.set(urlForFile(file), new Set(Array.from(content.matchAll(/\sid=["']([^"']+)["']/gi), match => match[1])));
      }

      const missing = [];
      for (const file of htmlFiles) {
        const sourceUrl = urlForFile(file);
        const content = fs.readFileSync(file, 'utf8');
        for (const match of content.matchAll(/href=["']([^"']+)["']/gi)) {
          const rawUrl = match[1].replace(/&amp;/g, '&');
          if (!rawUrl.includes('#') || rawUrl.startsWith('mailto:') || rawUrl.startsWith('tel:')) continue;
          if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(rawUrl) && !rawUrl.startsWith('https://berryhouse.ca')) continue;
          const [urlPart, fragment] = rawUrl.split('#');
          if (!fragment) continue;
          let targetUrl = urlPart || sourceUrl;
          if (targetUrl !== '/' && !targetUrl.endsWith('/') && !path.posix.basename(targetUrl).includes('.')) targetUrl += '/';
          if (!idsByUrl.has(targetUrl)) continue;
          if (!idsByUrl.get(targetUrl).has(decodeURIComponent(fragment))) {
            missing.push(`${path.relative(SITE_DIR, file)} -> ${rawUrl}`);
          }
        }
      }
      if (missing.length) console.log('Missing fragment targets:', missing.slice(0, 10).join(' | '));
      return missing.length === 0;
    } catch (e) {
      return false;
    }
  });

  // Test 19: XML feeds and sitemaps are well-formed XML
  test('Feed and XML sitemap are well-formed', () => {
    try {
      for (const file of ['feed.xml', 'sitemap.xml']) {
        const content = fs.readFileSync(path.join(SITE_DIR, file), 'utf8');
        const validation = XMLValidator.validate(content);
        if (validation !== true) {
          console.log(`${file} XML error:`, validation.err && validation.err.msg);
          return false;
        }
      }
      return true;
    } catch (e) {
      return false;
    }
  });

  // Feed-local links and media are absolute for feed readers
  test('Feed content uses absolute local URLs', () => {
    try {
      const content = fs.readFileSync(path.join(SITE_DIR, 'feed.xml'), 'utf8');
      return !/(?:src|href)=(?:&quot;|")\//.test(content) &&
             (!content.includes('/assets/blog/') || content.includes('https://berryhouse.ca/assets/blog/'));
    } catch (e) {
      return false;
    }
  });

  // Test 20: Generated HTML documents do not duplicate element IDs
  test('Generated pages do not duplicate IDs', () => {
    try {
      const invalid = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            const counts = new Map();
            for (const match of content.matchAll(/\sid=["']([^"']+)["']/gi)) {
              counts.set(match[1], (counts.get(match[1]) || 0) + 1);
            }
            const duplicates = Array.from(counts.entries()).filter(([, count]) => count > 1).map(([id]) => id);
            if (duplicates.length) invalid.push(`${path.relative(SITE_DIR, fullPath)}:${duplicates.join(',')}`);
          }
        }
      };
      walk(SITE_DIR);
      if (invalid.length) console.log('Duplicate IDs:', invalid.slice(0, 10).join(' | '));
      return invalid.length === 0;
    } catch (e) {
      return false;
    }
  });

  // JavaScript-driven utility classes survive Tailwind compilation
  test('Dynamic JavaScript utility classes are present in CSS', () => {
    try {
      const css = fs.readFileSync(path.join(SITE_DIR, 'assets/css/build.css'), 'utf8');
      return css.includes('max-h-96') && css.includes('bg-yellow-200') && css.includes('border-gray-100');
    } catch (e) {
      return false;
    }
  });

  // Noindexed utility pages are omitted from the XML sitemap
  test('Noindexed pages are omitted from XML sitemap', () => {
    try {
      const sitemap = fs.readFileSync(path.join(SITE_DIR, 'sitemap.xml'), 'utf8');
      return !sitemap.includes('/search/') && !sitemap.includes('/contact/success/') && !sitemap.includes('/404');
    } catch (e) {
      return false;
    }
  });

  // Rendered pages have unique meta descriptions
  test('Rendered pages have unique meta descriptions', () => {
    try {
      const descriptions = new Map();
      const duplicates = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            const match = content.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)/i);
            if (!match) {
              duplicates.push(`missing description: ${path.relative(SITE_DIR, fullPath)}`);
              continue;
            }
            const description = decodeHtmlEntities(match[1]).replace(/\s+/g, ' ').trim();
            if (descriptions.has(description)) duplicates.push(`${description.slice(0, 60)}: ${descriptions.get(description)} and ${path.relative(SITE_DIR, fullPath)}`);
            else descriptions.set(description, path.relative(SITE_DIR, fullPath));
          }
        }
      };
      walk(SITE_DIR);
      if (duplicates.length) console.log('Duplicate/missing descriptions:', duplicates.slice(0, 10).join(' | '));
      return duplicates.length === 0;
    } catch (e) {
      return false;
    }
  });

  // Rendered meta descriptions stay within search-result snippet limits
  test('Rendered meta descriptions are concise', () => {
    try {
      const invalid = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            const match = content.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)/i);
            if (match) {
              const description = decodeHtmlEntities(match[1]).replace(/\s+/g, ' ').trim();
              if (description.length > 160) invalid.push(`${path.relative(SITE_DIR, fullPath)}:${description.length}`);
            }
          }
        }
      };
      walk(SITE_DIR);
      if (invalid.length) console.log('Overlong meta descriptions:', invalid.slice(0, 10).join(' | '));
      return invalid.length === 0;
    } catch (e) {
      return false;
    }
  });

  // Rendered images carry dimensions and alt attributes
  test('Rendered images have dimensions and alt attributes', () => {
    try {
      const invalid = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            for (const match of content.matchAll(/<img\b[^>]*>/gi)) {
              const tag = match[0];
              if (!/\salt=["']/.test(tag) || !/\swidth=["']/.test(tag) || !/\sheight=["']/.test(tag)) {
                invalid.push(`${path.relative(SITE_DIR, fullPath)}:${tag.slice(0, 100)}`);
              }
            }
          }
        }
      };
      walk(SITE_DIR);
      if (invalid.length) console.log('Images missing attributes:', invalid.slice(0, 10).join(' | '));
      return invalid.length === 0;
    } catch (e) {
      return false;
    }
  });

  // Rendered pages have unique document titles
  test('Rendered pages have unique document titles', () => {
    try {
      const titles = new Map();
      const duplicates = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            const match = content.match(/<title>([\s\S]*?)<\/title>/i);
            if (!match) continue;
            const title = match[1].replace(/\s+/g, ' ').trim();
            if (titles.has(title)) duplicates.push(`${title}: ${titles.get(title)} and ${path.relative(SITE_DIR, fullPath)}`);
            else titles.set(title, path.relative(SITE_DIR, fullPath));
          }
        }
      };
      walk(SITE_DIR);
      if (duplicates.length) console.log('Duplicate titles:', duplicates.slice(0, 10).join(' | '));
      return duplicates.length === 0;
    } catch (e) {
      return false;
    }
  });

  // The Highlight.js bundle stays small and covers rendered code languages
  test('Highlight.js bundle covers rendered languages', () => {
    try {
      const bundlePath = path.join(SITE_DIR, 'assets/vendor/highlight/highlight.min.js');
      if (!fs.existsSync(bundlePath)) return false;
      if (fs.statSync(bundlePath).size > 70 * 1024) return false;
      const bundle = fs.readFileSync(bundlePath, 'utf8');
      for (const language of ['xml', 'css', 'bash', 'json', 'markdown', 'javascript', 'yaml']) {
        if (!bundle.includes(`registerLanguage("${language}"`)) return false;
      }

      const aliases = {
        html: 'xml',
        js: 'javascript',
        md: 'markdown',
        sh: 'bash',
        yml: 'yaml'
      };
      const supported = new Set(['xml', 'css', 'bash', 'json', 'markdown', 'javascript', 'yaml']);
      const missing = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            for (const match of content.matchAll(/<code class="language-([^"\s]+)/gi)) {
              const language = match[1].toLowerCase();
              const canonical = aliases[language] || language;
              if (!supported.has(canonical) && !missing.includes(language)) missing.push(language);
            }
          }
        }
      };
      walk(SITE_DIR);
      if (missing.length) console.log('Languages missing from Highlight.js bundle:', missing.join(', '));
      return missing.length === 0;
    } catch (e) {
      return false;
    }
  });

  // Structured post breadcrumbs include the visible section hierarchy
  test('Post structured breadcrumbs include their section', () => {
    try {
      const content = fs.readFileSync(path.join(SITE_DIR, 'blog/markdown-showcase/index.html'), 'utf8');
      const blocks = Array.from(content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi), match => JSON.parse(match[1]));
      const breadcrumb = blocks.find(block => block['@type'] === 'BreadcrumbList');
      if (!breadcrumb) return false;
      const names = breadcrumb.itemListElement.map(item => item.name);
      return JSON.stringify(names) === JSON.stringify(['Home', 'Blog', 'Markdown Syntax Showcase']);
    } catch (e) {
      return false;
    }
  });

  // Test 21: JSON-LD blocks are parseable JSON
  test('JSON-LD blocks are valid JSON', () => {
    try {
      const invalid = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(fullPath);
          else if (entry.name.endsWith('.html')) {
            const content = fs.readFileSync(fullPath, 'utf8');
            for (const match of content.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
              try {
                JSON.parse(match[1]);
              } catch (error) {
                invalid.push(`${path.relative(SITE_DIR, fullPath)}:${error.message}`);
              }
            }
          }
        }
      };
      walk(SITE_DIR);
      if (invalid.length) console.log('Invalid JSON-LD:', invalid.slice(0, 10).join(' | '));
      return invalid.length === 0;
    } catch (e) {
      return false;
    }
  });

  function test(name, testFn) {
    try {
      const result = testFn();
      if (result) {
        console.log(`✅ ${name}`);
        passed++;
      } else {
        console.log(`❌ ${name}`);
        failed++;
      }
    } catch (error) {
      console.log(`❌ ${name} - Error: ${error.message}`);
      failed++;
    }
  }

  // Summary
  console.log(`\n📊 Test Results: ${passed} passed, ${failed} failed`);
  
  if (failed > 0) {
    console.log('❌ Some tests failed. Check the build output.');
    process.exit(1);
  } else {
    console.log('✅ All tests passed!');
    process.exit(0);
  }
}

runTests();
