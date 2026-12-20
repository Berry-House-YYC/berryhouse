const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

const pages = [
  '/',
  '/portfolio/',
  '/portfolio/django-project/',
  '/blog/',
  '/blog/markdown-showcase/',
  '/archive/',
  '/tags/indieweb/',
  '/support/',
  '/contact/',
  '/showcase/',
  '/uses/',
  '/type/'
];
const themes = ['light', 'dark'];

test.describe('WCAG contrast', () => {
  test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || isMobile, 'Run once on desktop Chromium');

  for (const theme of themes) {
    for (const path of pages) {
      test(`${theme} theme has no serious accessibility violations on ${path}`, async ({ page }) => {
        if (theme === 'dark') {
          await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
        }
        await page.goto(path);
        await page.waitForLoadState('networkidle');

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa'])
          .analyze();

        expect(results.violations).toEqual([]);
      });
    }
  }
});
