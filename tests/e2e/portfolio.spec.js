const { test, expect } = require('@playwright/test');

test.describe('Portfolio', () => {
  test('uses editorial ordering and responsive screenshot markup', async ({ page }) => {
    await page.goto('/portfolio/');

    const cards = page.locator('main section ul li');
    await expect(cards.first()).toContainText('Calgary Groups');
    await expect(cards.first().locator('img')).toHaveAttribute('loading', 'eager');
    await expect(cards.nth(3).locator('img')).toHaveAttribute('loading', 'lazy');
    await expect(cards.first().locator('img')).toHaveAttribute('src', /generated\/calgary-groups-live-960\.jpg$/);
    await expect(cards.first().locator('source[type="image/avif"]')).toHaveAttribute('srcset', /calgary-groups-live-480\.avif 480w/);

    const html = await page.content();
    expect(html).not.toContain('-live.png');
  });

  test('archived projects explain unavailable demos without linking to them', async ({ page }) => {
    const cases = [
      { path: '/portfolio/django-project/', deadDemo: 'django-site-5c57e163a722.herokuapp.com' },
      { path: '/portfolio/craft-wang/', deadDemo: 'craft.wang' }
    ];
    for (const item of cases) {
      await page.goto(item.path);
      await expect(page.locator('body')).toContainText('Demo currently offline');
      await expect(page.locator(`a[href*="${item.deadDemo}"]`)).toHaveCount(0);
    }
  });

  test('WriteClub keeps its current Netlify demo link', async ({ page }) => {
    await page.goto('/portfolio/writeclub/');

    await expect(page.locator('a[href="https://writeclub.netlify.app"]')).toContainText('Live Demo');
    await expect(page.locator('body')).not.toContainText('Demo currently offline');
  });

  test('brennanbrown.ca is represented as the current active marketing site', async ({ page }) => {
    await page.goto('/portfolio/marketing-hugo/');

    await expect(page.locator('h1')).toContainText('Active Personal Portfolio');
    await expect(page.locator('a[href="https://brennanbrown.ca"]')).toContainText('Live Demo');
    await expect(page.locator('body')).not.toContainText('legacy project');
    await expect(page.locator('body')).not.toContainText('earlier period');
  });


  test('active infrastructure projects keep their live demo links', async ({ page }) => {
    await page.goto('/portfolio/folk-zone/');

    await expect(page.locator('a[href="https://folk.zone"]')).toContainText('Live Demo');
    await expect(page.locator('body')).not.toContainText('Demo currently offline');
  });

  test('portfolio pages do not overflow on small mobile screens', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });

    for (const path of ['/portfolio/', '/portfolio/calgary-groups/', '/portfolio/django-project/']) {
      await page.goto(path);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth
      }));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
    }
  });
});
