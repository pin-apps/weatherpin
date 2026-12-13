// The guide pages (scripts/make-guides.mjs → public/<path>/index.html):
// plain pages about a feature for search engines and links, each with a
// button into the app (feature-link.ts) and its other language; all in
// sitemap.xml, and nothing else at other addresses.

import AxeBuilder from '@axe-core/playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from './helpers';

const SITE = 'https://weatherpin.app';
const sitemap = () => readFileSync('public/sitemap.xml', 'utf8');
/** Every page's path in the sitemap, the app's "/" first. */
const sitemapPaths = () =>
  [...sitemap().matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].replace(SITE, ''));
const guidePaths = () => sitemapPaths().filter((path) => path !== '/');

test.describe('the guide pages', () => {
  test('the pages and sitemap are as the script makes them', () => {
    // Fails (with the files to remake) if a page was edited by hand or the
    // script changed without running it.
    expect(() =>
      execFileSync('node', ['scripts/make-guides.mjs', '--check'], { stdio: 'pipe' }),
    ).not.toThrow();
    expect(sitemapPaths()[0]).toBe('/');
    expect(guidePaths().length).toBeGreaterThanOrEqual(10);
  });

  test('each page: its words for search engines, its other language, no errors', async ({
    page,
  }) => {
    for (const path of guidePaths()) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page).toHaveTitle(/· Weatherpin$/);
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      expect(description?.length, path).toBeGreaterThan(80);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE + path);
      // English and Finnish point at each other, as in the sitemap.
      const alternates = await page
        .locator('link[rel="alternate"][hreflang]')
        .evaluateAll((links) => links.map((link) => link.getAttribute('hreflang')));
      expect(alternates.sort(), path).toEqual(['en', 'fi', 'x-default']);
      // A picture, if the page has one, loads.
      const picture = page.locator('figure img');
      if ((await picture.count()) === 0) continue;
      await expect(picture).toHaveJSProperty('complete', true);
      expect(
        await picture.evaluate((image: HTMLImageElement) => image.naturalWidth),
      ).toBeGreaterThan(300);
    }
  });

  test('the button opens the feature in the app', async ({ page }) => {
    await page.goto('/ski-wax/');
    await page.getByRole('link', { name: /Open ski wax/ }).click();
    // No start place: the page's example place (feature-link.ts).
    await expect(page).toHaveURL(/#at=61\.12,10\.47&name=Lillehammer$/);

    await page.goto('/fi/saa-tiettyna-paivana/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fi');
    await page.getByRole('link', { name: 'In English' }).click();
    await expect(page).toHaveURL(/\/weather-on-a-date\/$/);
    await page.getByRole('link', { name: /Open Weather on a day/ }).click();
    await expect(page.getByRole('dialog', { name: 'Weather on a day' })).toBeVisible();
    await expect(page).toHaveURL(/#at=59\.91,10\.75&name=Oslo$/);
  });

  test('other addresses still get "Page not found"', async ({ page }) => {
    // As a request: opening it would log the 404 as a console error.
    for (const path of ['/ski-wax/nothing-here', '/fi/', '/guide/']) {
      const response = await page.request.get(path);
      expect(response.status(), path).toBe(404);
      expect(await response.text(), path).toContain('Page not found');
    }
  });

  test(
    'readable on every screen: no sideways scrolling, accessible',
    { tag: '@layout' },
    async ({ page }) => {
      for (const path of guidePaths()) {
        await page.goto(path);
        const sideways = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(sideways, path).toBe(0);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(
          results.violations.map((violation) => `${path}: ${violation.id}: ${violation.help}`),
        ).toEqual([]);
      }
    },
  );
});
