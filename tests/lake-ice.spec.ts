// Lake ice in Finland: Syke's measured ice thickness at the nearest site
// within 50 km (src/ice/), a line under What to wear with a note that one
// spot says nothing about the rest of the lake. Nothing elsewhere, out of
// season or with no reading from the last three weeks.

import type { Page } from '@playwright/test';
import { forecastFixture } from './fixtures/forecast';
import { iceReadingsFixture, type IceKind } from './fixtures/ice';
import { roadForecastsFixture } from './fixtures/roads';
import { expect, test } from './helpers';

const HELSINKI = '/#at=60.17,24.94&name=Helsinki,+Finland';
// Inarijärvi is ~105 km away: too far.
const UTSJOKI = '/#at=69.91,27.03&name=Utsjoki,+Finland';
const OSLO = '/#at=59.91,10.75&name=Oslo,+Norway';

async function inFinland(page: Page) {
  await page.route('https://api.open-meteo.com/v1/forecast**', (route) =>
    route.fulfill({ json: { ...forecastFixture(), timezone: 'Europe/Helsinki' } }),
  );
}

async function ice(page: Page, kind: IceKind) {
  await page.route('https://rajapinnat.ymparisto.fi/**/Jaanpaksuus**', (route) =>
    route.fulfill({ json: iceReadingsFixture(kind) }),
  );
}

/** Every request to Syke, as sent. */
function sykeRequests(page: Page): string[] {
  const asked: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('rajapinnat.ymparisto.fi')) asked.push(request.url());
  });
  return asked;
}

const line = (page: Page) => page.locator('.current__ice');
const note = (page: Page) => page.locator('.current__ice-note');

async function open(page: Page, link: string) {
  await page.goto(link);
  await expect(page.locator('.current__wear')).toBeVisible();
}

test.describe("Finland: Syke's lake ice", () => {
  test('the nearest site’s newest reading, with where, when and a warning', async ({ page }) => {
    const asked = sykeRequests(page);
    await inFinland(page);
    await ice(page, 'measured');
    await open(page, HELSINKI);
    await expect(line(page)).toHaveText(
      '🧊 Lake ice 12 cm · Tuusulanjärvi, Tuusula, 30 km away, measured 12 Nov · Ice: Syke',
    );
    // Always under it: a short warning with a bold lead, the rest folded.
    const more = note(page).locator('details');
    const full =
      'This is one measured spot on the day shown. Ice changes from day to day and is often much thinner elsewhere: near shores, reeds, inlets, outlets and bridges, over currents and under snow. Never decide from this whether ice will hold you: check it yourself as you go, and carry ice claws.';
    await expect(note(page).locator('.estimate-note')).toHaveText(
      '⚠️ Not a safety check. One spot on one day: ice is often much thinner elsewhere.',
    );
    await expect(note(page).locator('strong')).toHaveText('Not a safety check.');
    await expect(more.getByText(full)).toBeHidden();
    await more.getByText('More about ice safety').click();
    await expect(more.getByText(full)).toBeVisible();
    await expect(page.locator('.current__ice + .current__ice-note')).toHaveCount(1);
    await expect(line(page).getByRole('link', { name: 'Syke' })).toHaveAttribute(
      'href',
      'https://www.vesi.fi/jaatilanne/',
    );
    // Full width under the weather now (the icon's column), before at a glance.
    await expect(page.locator('.current__headline + .current__ice')).toHaveCount(1);
    await expect(page.locator('.current__ice-note + dl')).toHaveCount(1);
    // The whole country's lists: no location in what's sent; three weeks back.
    expect(asked.length).toBe(2);
    for (const url of asked) expect(url).not.toMatch(/60\.17|24\.94/);
    expect(decodeURIComponent(asked.find((url) => url.includes('Jaanpaksuus'))!)).toContain(
      "Aika ge datetime'2026-10-25T00:00:00'",
    );
  });

  test('too weak to measure', async ({ page }) => {
    await inFinland(page);
    await ice(page, 'weak');
    await open(page, HELSINKI);
    await expect(line(page)).toContainText('Lake ice too weak to measure · Tuusulanjärvi');
    // On weak ice the "stay off" sentence always shows, not folded.
    await expect(note(page).locator('.estimate-note')).toHaveText(
      '⚠️ Not a safety check. Ice too weak to measure won’t hold anyone: stay off ice like this.',
    );
    await expect(note(page).getByText('More about ice safety')).toBeVisible();
  });

  test('no reading yet (the default): no line', async ({ page }) => {
    await inFinland(page);
    await open(page, HELSINKI);
    await expect(page.locator('.warnings__coverage')).toBeVisible();
    await expect(line(page)).toHaveCount(0);
    await expect(note(page)).toHaveCount(0);
  });

  test('no site within 50 km: no line', async ({ page }) => {
    await inFinland(page);
    await ice(page, 'measured');
    await open(page, UTSJOKI);
    await expect(page.locator('.warnings__coverage')).toBeVisible();
    await expect(line(page)).toHaveCount(0);
  });

  test('outside Finland, or in summer: nothing asked', async ({ page }) => {
    const asked = sykeRequests(page);
    await ice(page, 'measured');
    await open(page, OSLO);
    await expect(page.locator('.warnings__coverage')).toBeVisible();
    await expect(line(page)).toHaveCount(0);

    await page.clock.setSystemTime(new Date('2026-07-15T12:00:00Z'));
    await inFinland(page);
    await open(page, HELSINKI);
    await expect(page.locator('.warnings__coverage')).toBeVisible();
    await expect(line(page)).toHaveCount(0);
    expect(asked).toEqual([]);
  });

  test('Syke failing leaves just the ice out: the road line stays', async ({ page }) => {
    await inFinland(page);
    await page.route('https://tie.digitraffic.fi/**/forecasts', (route) =>
      route.fulfill({ json: roadForecastsFixture('poor') }),
    );
    await page.route('https://rajapinnat.ymparisto.fi/**', (route) =>
      // Not JSON: a failed read (a 500 would show as a console error).
      route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Down</h1>' }),
    );
    await open(page, HELSINKI);
    await expect(page.locator('.current__roads')).toBeVisible();
    await expect(line(page)).toHaveCount(0);
  });

  test.describe('in US English', () => {
    test.use({ locale: 'en-US' });

    test('inches and miles', async ({ page }) => {
      await inFinland(page);
      await ice(page, 'measured');
      await open(page, HELSINKI);
      await expect(line(page)).toContainText(
        'Lake ice 4.7 in · Tuusulanjärvi, Tuusula, 19 mi away, measured Nov 12',
      );
    });
  });

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('järven jää', async ({ page }) => {
      await inFinland(page);
      await ice(page, 'measured');
      await open(page, '/#at=60.17,24.94&name=Helsinki,+Suomi');
      await expect(line(page)).toHaveText(
        '🧊 Järven jää 12 cm · Tuusulanjärvi, Tuusula, 30 km päässä, mitattu 12.11. · Jää: Syke',
      );
      await expect(note(page)).toContainText(
        'Ei kerro, onko jää turvallinen. Yksi mittauskohta yhtenä päivänä',
      );
      await note(page).getByText('Lisää jään turvallisuudesta').click();
      await expect(note(page).getByText(/pidä mukana naskalit/)).toBeVisible();
    });
  });
});
