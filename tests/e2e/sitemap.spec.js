const { test, expect } = require('@playwright/test');

test.describe('Sitemap Page', () => {
  test('sitemap page loads and displays sections', async ({ page }) => {
    await page.goto('/sitemap/');
    
    await expect(page.locator('h1:has-text("🗺️ Site Directory")')).toBeVisible();
    
    // Check for different sections
    await expect(page.locator('h2:has-text("📚 Main Pages")')).toBeVisible();
    await expect(page.locator('h2:has-text("👤 Personal")')).toBeVisible();
    await expect(page.locator('h2:has-text("🔍 Discovery")')).toBeVisible();
    await expect(page.locator('h2:has-text("📝 Recent Posts")')).toBeVisible();
  });

  test('sitemap links are functional', async ({ page }) => {
    await page.goto('/sitemap/');
    
    // Test main page links
    await page.locator('main a[href="/about/"]:has-text("👋 About")').click();
    await expect(page).toHaveURL(/\/about\//);
    
    await page.goto('/sitemap/');
    await page.locator('main a[href="/blog/"]:has-text("✍️ Blog")').click();
    await expect(page).toHaveURL(/\/blog\//);
  });

  test('recent posts section shows actual posts', async ({ page }) => {
    await page.goto('/sitemap/');
    
    const recentPostsSection = page.locator('h2:has-text("📝 Recent Posts")').locator('..');
    
    // Should show recent blog posts without depending on a fixed publishing order
    const postLinks = recentPostsSection.locator('a[href^="/blog/"]');
    expect(await postLinks.count()).toBeGreaterThanOrEqual(1);
    await expect(postLinks.first()).toBeVisible();
  });
});
