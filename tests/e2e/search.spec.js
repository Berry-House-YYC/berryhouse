const { test, expect } = require('@playwright/test');

test.describe('Search Functionality', () => {
  test('search input is visible', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#q')).toBeVisible();
  });

  test('search index and engine load only after search intent', async ({ page }) => {
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    expect(requests.some((url) => url.endsWith('/search.json'))).toBe(false);
    expect(requests.some((url) => url.includes('flexsearch'))).toBe(false);

    await page.fill('#q', 'markdown');
    await expect(page.locator('#search-results a:has-text("Markdown Syntax Showcase")')).toBeVisible();
    expect(requests.some((url) => url.endsWith('/search.json'))).toBe(true);
    expect(requests.some((url) => url.includes('flexsearch'))).toBe(true);
  });

  test('search returns results for valid queries', async ({ page }) => {
    await page.goto('/');
    await page.fill('#q', 'markdown');

    const searchResults = page.locator('#search-results');
    await expect(searchResults).toBeVisible();
    await expect(searchResults.locator('a:has-text("Markdown Syntax Showcase")')).toBeVisible();
  });

  test('search works with different terms', async ({ page }) => {
    await page.goto('/');
    await page.fill('#q', 'indieweb');

    const searchResults = page.locator('#search-results');
    await expect(searchResults).toBeVisible();
    await expect(searchResults.locator('a:has-text("IndieWeb 101 and Making Your Site Delightfully Weird")')).toBeVisible();
  });

  test('search shows no results message for invalid queries', async ({ page }) => {
    await page.goto('/');
    await page.fill('#q', 'nonexistentterm12345');

    const searchResults = page.locator('#search-results');
    await expect(searchResults).toBeVisible();
    await expect(searchResults.locator('text=No results found')).toBeVisible();
  });

  test('dedicated search page renders query results', async ({ page }) => {
    await page.goto('/search/?q=markdown');
    await expect(page.locator('#results-count')).toContainText('result');
    await expect(page.locator('#search-results-list a:has-text("Markdown Syntax Showcase")')).toBeVisible();
  });


  test('search includes main static pages as well as posts', async ({ page }) => {
    await page.goto('/search/?q=Treaty');
    await expect(page.locator('#results-count')).toContainText('result');
    await expect(page.locator('#search-results-list a[href="/now/"]')).toBeVisible();
  });

  test('search results are clickable', async ({ page }) => {
    await page.goto('/');
    await page.fill('#q', 'hello');

    const result = page.locator('#search-results a:has-text("Hello, World")');
    await expect(result).toBeVisible();
    await result.click();

    await expect(page).toHaveURL(/\/blog\/hello-world\//);
    await expect(page.locator('h1:has-text("Hello, World")')).toBeVisible();
  });
});
