const { test, expect } = require('@playwright/test');

test.describe('Showcase', () => {
  test('uses responsive generated screenshot markup', async ({ page }) => {
    await page.goto('/showcase/');

    const firstImage = page.locator('main article').first().locator('img');
    await expect(firstImage).toHaveAttribute('loading', 'lazy');
    await expect(firstImage).toHaveAttribute('src', /generated\/aaron-parecki-960\.jpg$/);
    await expect(page.locator('main article').first().locator('source[type="image/avif"]')).toHaveAttribute('srcset', /aaron-parecki-480\.avif 480w/);

    const html = await page.content();
    expect(html).not.toContain('/assets/screenshots/showcase/aaron-parecki.png');
  });
});
