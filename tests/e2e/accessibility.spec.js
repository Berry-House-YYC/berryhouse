const { test, expect } = require('@playwright/test');

test.describe('Accessibility', () => {
  test('has proper heading hierarchy', async ({ page }) => {
    await page.goto('/');
    
    // Check for h1
    await expect(page.locator('h1')).toHaveCount(1);
    
    // Check heading structure
    const h1 = await page.locator('h1').textContent();
    expect(h1).toContain('Berry House');
  });

  test('images have alt text', async ({ page }) => {
    await page.goto('/blog/markdown-showcase/');
    
    // Check that images have alt attributes
    const images = page.locator('img');
    const count = await images.count();
    
    for (let i = 0; i < count; i++) {
      const img = images.nth(i);
      const alt = await img.getAttribute('alt');
      expect(alt).not.toBeNull();
    }
  });

  test('links have accessible text', async ({ page }) => {
    await page.goto('/');
    
    // Check navigation links
    const navLinks = page.locator('nav a');
    const count = await navLinks.count();
    
    for (let i = 0; i < count; i++) {
      const link = navLinks.nth(i);
      const text = await link.textContent();
      expect(text.trim()).toBeTruthy();
    }
  });

  test('form elements have labels', async ({ page }) => {
    await page.goto('/');
    
    // Check search input has label or aria-label
    const searchInput = page.locator('#q');
    const ariaLabel = await searchInput.getAttribute('aria-label');
    const placeholder = await searchInput.getAttribute('placeholder');
    
    expect(ariaLabel || placeholder).toBeTruthy();
  });

  test('search and newsletter inputs have accessible names', async ({ page }) => {
    await page.goto('/search/');
    await expect(page.locator('#search-query')).toHaveAccessibleName(/search posts, pages, and content/i);

    await page.goto('/blog/hello-world/');
    await expect(page.locator('#newsletter-email')).toHaveAccessibleName(/email address/i);
  });

  test('dark mode toggle works', async ({ page }) => {
    await page.goto('/');
    
    // Find dark mode toggle
    const darkModeToggle = page.locator('button:has-text("🌙")');
    await expect(darkModeToggle).toBeVisible();
    
    // Click to toggle dark mode
    await darkModeToggle.click();
    
    // Check if dark class is applied and the manual preference is only then persisted
    const html = page.locator('html');
    await expect(html).toHaveClass(/dark/);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');
  });

  test('system dark preference does not create a stored override', async ({ page }) => {
    await page.goto('/');
    const storedTheme = await page.evaluate(() => localStorage.getItem('theme'));
    expect(storedTheme).toBeNull();
  });



  test('system font accessibility preference changes body and headings', async ({ page }) => {
    await page.goto('/');

    await page.locator('#a11y-toggle').click();
    await page.locator('#font-toggle').click();

    await expect(page.locator('html')).toHaveClass(/system-fonts/);
    const bodyFont = await page.locator('body').evaluate(el => getComputedStyle(el).fontFamily);
    const headingFont = await page.locator('main h1').evaluate(el => getComputedStyle(el).fontFamily);
    expect(bodyFont).not.toContain('Public Sans');
    expect(headingFont).not.toContain('Young Serif');
    await expect(page.locator('#font-toggle')).toHaveText('System Fonts');
    await expect(page.locator('#font-toggle')).toHaveAttribute('aria-pressed', 'true');
  });

  test('skip to content link works', async ({ page, browserName }) => {
    await page.goto('/');

    // WebKit follows Safari's macOS keyboard setting: ordinary Tab skips links,
    // while Option/Alt+Tab includes them. Test the link-inclusive path there.
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');

    const skipLink = page.locator('a:has-text("Skip to content")');
    await expect(skipLink).toBeFocused();

    await page.keyboard.press('Enter');

    const main = page.locator('main');
    await expect(main).toBeFocused();
  });

  test('keyboard navigation works', async ({ page, browserName }) => {
    await page.goto('/');

    const tabKey = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    async function tabUntilFocused(locator, maxSteps = 12) {
      for (let i = 0; i < maxSteps; i++) {
        await page.keyboard.press(tabKey);
        if (await locator.evaluate(el => el === document.activeElement).catch(() => false)) return true;
      }
      return false;
    }

    // On small screens, open the disclosure navigation through the keyboard
    // before expecting its links to enter the focus order.
    const hamburger = page.locator('#hamburger');
    if (await hamburger.isVisible()) {
      expect(await tabUntilFocused(hamburger, 6)).toBe(true);
      await page.keyboard.press('Enter');
      await expect(hamburger).toHaveAttribute('aria-expanded', 'true');
    }

    // Header controls intentionally precede the primary nav in focus order.
    // Tab until the first nav item is reached rather than depending on a fragile count.
    const firstNavLink = page.locator('nav a').first();
    expect(await tabUntilFocused(firstNavLink)).toBe(true);
    await expect(firstNavLink).toBeFocused();

    await page.keyboard.press(tabKey);
    const secondNavLink = page.locator('nav a').nth(1);
    await expect(secondNavLink).toBeFocused();
  });
});
