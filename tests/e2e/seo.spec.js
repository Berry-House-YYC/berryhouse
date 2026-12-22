const { test, expect } = require('@playwright/test');

test.describe('SEO and feed metadata', () => {
  test('canonical, Open Graph, and webmention URLs are normalized', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://berryhouse.ca/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://berryhouse.ca/assets/og-default.png');
    await expect(page.locator('link[rel="webmention"]')).toHaveAttribute('href', 'https://webmention.io/berryhouse.ca/webmention');

    for (const attribute of ['link[rel="canonical"]', 'meta[property="og:image"]', 'meta[property="og:url"]']) {
      const value = await page.locator(attribute).getAttribute(attribute.startsWith('meta') ? 'content' : 'href');
      const parsed = new URL(value);
      expect(parsed.pathname).not.toContain('//');
    }
  });

  test('blog posts emit BlogPosting structured data but listings do not', async ({ page }) => {
    async function structuredDataTypes() {
      const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
      return scripts.flatMap((text) => {
        try {
          const parsed = JSON.parse(text);
          const nodes = Array.isArray(parsed['@graph']) ? [parsed, ...parsed['@graph']] : [parsed];
          return nodes.map((node) => node && node['@type']).filter(Boolean);
        } catch {
          return [];
        }
      });
    }

    await page.goto('/blog/markdown-showcase/');
    expect(await structuredDataTypes()).toContain('BlogPosting');

    await page.goto('/blog/');
    expect(await structuredDataTypes()).not.toContain('BlogPosting');
  });

  test('Atom feed is well-formed XML with entries', async ({ page }) => {
    await page.goto('/');
    const feedText = await page.evaluate(async () => {
      const response = await fetch('/feed.xml');
      if (!response.ok) throw new Error(`feed returned ${response.status}`);
      return response.text();
    });

    const result = await page.evaluate((xml) => {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      return {
        hasParserError: Boolean(doc.querySelector('parsererror')),
        entries: doc.querySelectorAll('entry').length,
        selfLink: doc.querySelector('feed > link[rel="self"]')?.getAttribute('href') || ''
      };
    }, feedText);

    expect(result.hasParserError).toBe(false);
    expect(result.entries).toBeGreaterThanOrEqual(16);
    expect(result.selfLink).toBe('https://berryhouse.ca/feed.xml');
  });

  test('robots.txt and web manifest are emitted', async ({ page }) => {
    await page.goto('/');

    const robotsStatus = await page.evaluate(async () => (await fetch('/robots.txt')).status);
    expect(robotsStatus).toBe(200);

    const manifest = await page.evaluate(async () => {
      const response = await fetch('/manifest.webmanifest');
      if (!response.ok) throw new Error(`manifest returned ${response.status}`);
      return response.json();
    });
    expect(manifest.name).toContain('Berry House');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
  });

  test('share copy control uses safe data attributes and does not throw for apostrophes', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));

    await page.goto('/blog/seeking-brand-designer-collaboration/');
    const button = page.locator('[data-share-button]');
    await expect(button).toBeVisible();
    expect(await button.getAttribute('onclick')).toBeNull();
    expect(await button.getAttribute('data-share-url')).toBe('https://berryhouse.ca/blog/seeking-brand-designer-collaboration/');

    await button.click();
    await page.waitForTimeout(300);
    expect(errors).toEqual([]);
  });

  test('reading time is not duplicated', async ({ page }) => {
    await page.goto('/blog/markdown-showcase/');
    const text = await page.locator('.reading-time').textContent();
    expect(text.match(/min read/g)).toHaveLength(1);
  });
});
