const { test, expect } = require('@playwright/test');

test.describe('Archive', () => {
  test('uses month headings and compact entry dates', async ({ page }) => {
    await page.goto('/archive/');

    await expect(page.locator('main h2').first()).toHaveText('2026');
    await expect(page.locator('main h3', { hasText: 'August' }).first()).toBeVisible();
    await expect(page.locator('main time').first()).toHaveText(/Aug\s+16/);
    await expect(page.locator('main h3').first()).not.toHaveText(/\d{4}/);
  });
});
