const { test, expect } = require('@playwright/test');

test.describe('Homepage', () => {
  test('loads successfully', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Berry House|Berry\s+House/);
  });

  test('displays recent posts', async ({ page }) => {
    await page.goto('/');
    
    // Check for recent posts section
    await expect(page.locator('h2:has-text("Recent Posts")')).toBeVisible();
    
    // Check for at least one blog post
    const postCount = await page.locator('.h-entry').count();
    expect(postCount).toBeGreaterThanOrEqual(1);
    
    // Recent posts should link to real blog entries without depending on a fixed publishing order.
    const postLinks = page.locator('.h-entry a[href^="/blog/"]');
    expect(await postLinks.count()).toBeGreaterThanOrEqual(1);
    await expect(postLinks.first()).toBeVisible();
  });

  test('has working navigation', async ({ page }) => {
    await page.goto('/');
    
    // Check navigation links
    // Some viewports may collapse nav; assert links exist in the DOM
    await expect(page.locator('nav a:has-text("✍️ Blog")')).toHaveCount(1);
    await expect(page.locator('nav a:has-text("👋 About")')).toHaveCount(1);
    
    // Test navigation. On small screens the nav is a keyboard-accessible disclosure menu.
    const hamburger = page.locator('#hamburger');
    if (await hamburger.isVisible()) {
      await hamburger.click();
      await expect(hamburger).toHaveAttribute('aria-expanded', 'true');
    }
    const blogNavLink = page.locator('nav a:has-text("✍️ Blog")');
    await expect(blogNavLink).toBeVisible();
    await blogNavLink.click();
    await expect(page).toHaveURL(/\/blog\//);
  });

  test('displays hero section with call-to-action buttons', async ({ page }) => {
    await page.goto('/');
    
    // Check hero elements
    await expect(page.locator('h1')).toContainText('Berry House');
    await expect(page.locator('a:has-text("Explore services")')).toBeVisible();
    await expect(page.locator('a:has-text("About us")')).toBeVisible();
  });

  test('logo click easter egg is reachable without reloading the homepage', async ({ page }) => {
    await page.goto('/');
    const logo = page.locator('[data-site-logo]');
    for (let i = 0; i < 7; i++) await logo.click();
    await expect(page.locator('text=Images are spinning')).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });

  test('typing shortcut does not fire while using the search field', async ({ page }) => {
    await page.goto('/');
    await page.locator('#q').pressSequentially('blog');
    await expect(page.locator('text=You typed the magic word')).toHaveCount(0);
  });

  test('has quick links section', async ({ page }) => {
    await page.goto('/');
    
    // Check quick links
    await expect(page.locator('a[href="/now/"]:has-text("What Brennan\'s up to now")')).toBeVisible();
    await expect(page.locator('a[href="/uses/"]:has-text("Tools Brennan uses")')).toBeVisible();
    await expect(page.locator('a[href="/sitemap/"]:has-text("Explore this site")')).toBeVisible();
  });
});
