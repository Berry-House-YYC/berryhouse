const { test, expect } = require('@playwright/test');

test.describe('Responsive Design', () => {
  test('mobile navigation works', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 }); // iPhone SE
    await page.goto('/');
    
    // Navigation should be toggleable on mobile
    await expect(page.locator('nav')).toBeVisible();
    await page.locator('#hamburger').click();
    await expect(page.locator('nav a:has-text("✍️ Blog")')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.locator('#primary-nav')).toHaveClass(/hidden/);
    await expect(page.locator('#hamburger')).toBeFocused();
  });

  test('content is readable on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/blog/markdown-showcase/');
    
    // Check that content doesn't overflow the viewport
    const widths = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth
    }));
    expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth + 1);
    
    // Check that text is readable size
    const paragraph = page.locator('p').first();
    const fontSize = await paragraph.evaluate(el => 
      window.getComputedStyle(el).fontSize
    );
    expect(parseInt(fontSize)).toBeGreaterThanOrEqual(14);
  });

  test('search and tag index pages do not overflow at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    for (const url of ['/search/', '/tags/']) {
      await page.goto(url);
      const widths = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth
      }));
      expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth + 1);
    }
  });

  test('key layouts reflow at 320px with 150% font scaling', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 320, height: 700 } });
    await context.addInitScript(() => localStorage.setItem('fontScale', '1.5'));
    const page = await context.newPage();
    for (const url of ['/', '/about/', '/archive/', '/blog/markdown-showcase/', '/portfolio/', '/portfolio/enjoyment-work/', '/search/', '/showcase/', '/style/', '/type/']) {
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      const widths = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth
      }));
      expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth + 1);
    }
    await context.close();
  });

  test('images are responsive', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/blog/building-indie-web/');
    
    // Check that images don't overflow container
    const images = page.locator('img');
    const count = await images.count();
    
    for (let i = 0; i < count; i++) {
      const img = images.nth(i);
      const boundingBox = await img.boundingBox();
      if (boundingBox) {
        expect(boundingBox.width).toBeLessThanOrEqual(395);
      }
    }
  });

  test('tablet layout works', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 }); // iPad
    await page.goto('/');
    
    // Check grid layouts work on tablet
    const quickLinks = page.locator('.grid').first();
    await expect(quickLinks).toBeVisible();
    
    // Navigation should still be horizontal
    const nav = page.locator('nav ul');
    const display = await nav.evaluate(el => 
      window.getComputedStyle(el).display
    );
    expect(display).toBe('flex');
  });

  test('desktop layout is optimal', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/');
    
    // Content should be centered and not too wide
    const container = page.locator('main');
    const boundingBox = await container.boundingBox();
    expect(boundingBox.width).toBeLessThanOrEqual(1280); // 2xl container equivalent
  });
});
