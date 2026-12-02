// "🎄 Advent calendar" (src/advent/): in the ⋯ menu through December only;
// 24 doors, those up to today's date open (missed ones too), later ones
// shut; behind each a winter weather fact with "📍 Show me" and a daily joke;
// opened doors are saved for this year. (The doors' contents: advent-doors
// in this file's last test.)

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { DOORS, JOKES } from '../src/advent/doors';
import { expect, offScreen, placeAction, test, visibleBoxes } from './helpers';

const OSLO = '/#at=59.91,10.75&name=Oslo';
const card = (page: Page) => page.getByRole('dialog', { name: 'Advent calendar' });
const door = (page: Page, n: number) => page.locator(`.advent__door[data-door="${n}"]`);

/** The app on a December day (this device's date). */
async function onDay(page: Page, day: number) {
  await page.clock.setSystemTime(new Date(2026, 11, day, 12, 0));
  await page.goto(OSLO);
  await expect(page.locator('.current__temp')).toBeVisible();
}

test.describe('advent calendar', () => {
  test('only in December', async ({ page }) => {
    // The tests' usual day: 15 November.
    await page.goto(OSLO);
    await expect(page.locator('.current__temp')).toBeVisible();
    await page.getByRole('button', { name: 'More actions' }).click();
    await expect(
      page.locator('#panel-menu').getByRole('button', { name: 'Weather excuse' }),
    ).toBeVisible();
    await expect(page.locator('.panel__advent')).toBeHidden();
  });

  test('the doors up to today open, later ones shut; a door: fact, show me, joke', async ({
    page,
  }) => {
    await onDay(page, 5);
    await placeAction(page, 'Advent calendar');
    await expect(card(page)).toBeVisible();
    await expect(card(page)).toContainText('A door a day until Christmas Eve');
    await expect(page.locator('.advent__door')).toHaveCount(24);
    for (const n of [1, 3, 5]) {
      await expect(door(page, n)).toBeEnabled();
      await expect(door(page, n)).toHaveAccessibleName(`Door ${n}`);
    }
    for (const n of [6, 24]) {
      await expect(door(page, n)).toBeDisabled();
      await expect(door(page, n)).toHaveAccessibleName(
        new RegExp(`^Door ${n} opens on \\w+ ${n} Dec$`),
      );
    }

    // A missed door opens too.
    await door(page, 3).click();
    await expect(page.locator('.advent__day')).toHaveText(/^💨 \w+ 3 Dec$/);
    await expect(page.locator('.advent__fact')).toHaveText(
      /^On Mount Washington, USA, a gust of 372 km\/h/,
    );
    await expect(page.locator('.advent__question')).toHaveText(JOKES.en[2][0]);
    const answer = page.locator('.advent__answer');
    await expect(answer).toBeHidden();
    await card(page).getByRole('button', { name: 'Show the answer' }).click();
    await expect(answer).toHaveText('With one eye.');

    // Back to the doors: door 3 shows its picture now, and stays opened.
    await card(page).getByRole('button', { name: '‹ All doors' }).click();
    await expect(door(page, 3)).toHaveAccessibleName('Door 3, opened');
    await expect(door(page, 3)).toBeFocused();
    await expect(door(page, 3)).toHaveText('💨');
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('nordic-weather:advent') ?? 'null'),
    );
    expect(saved).toEqual({ version: 1, year: 2026, opened: [3] });

    // Show me: the calendar closes, the place and its weather open.
    await door(page, 3).click();
    await card(page).getByRole('button', { name: '📍 Show me: Mount Washington' }).click();
    await expect(card(page)).toBeHidden();
    await expect(page.locator('.panel__title')).toContainText('Mount Washington');
    await expect.poll(() => new URL(page.url()).hash).toMatch(/^#at=44\.27,-71\.3/);
  });

  test('opened doors are kept this year, forgotten next', async ({ page }) => {
    await onDay(page, 24);
    await page.evaluate(() =>
      localStorage.setItem(
        'nordic-weather:advent',
        JSON.stringify({ version: 1, year: 2026, opened: [1, 24, 99, 'x'] }),
      ),
    );
    await placeAction(page, 'Advent calendar');
    await expect(door(page, 1)).toHaveAccessibleName('Door 1, opened');
    await expect(door(page, 24)).toHaveAccessibleName('Door 24, opened');
    await expect(door(page, 2)).toHaveAccessibleName('Door 2');
    // Christmas Eve: every door can be opened.
    await expect(page.locator('.advent__door:disabled')).toHaveCount(0);

    // Last year's doors don't count.
    await page.evaluate(() =>
      localStorage.setItem(
        'nordic-weather:advent',
        JSON.stringify({ version: 1, year: 2025, opened: [1, 2] }),
      ),
    );
    await card(page).getByRole('button', { name: 'Close' }).click();
    await placeAction(page, 'Advent calendar');
    await expect(door(page, 1)).toHaveAccessibleName('Door 1');
  });

  test('a link to #advent opens it in December, not before', async ({ page }) => {
    await page.clock.setSystemTime(new Date(2026, 11, 2, 12, 0));
    await page.goto('/#advent');
    await expect(card(page)).toBeVisible();
    await expect(door(page, 2)).toBeEnabled();
    await card(page).getByRole('button', { name: 'Close' }).click();
    await expect(card(page)).toBeHidden();
    await expect.poll(() => new URL(page.url()).hash).toBe('');

    // With a start place chosen: it doesn't take over the address first.
    await page.evaluate(() =>
      localStorage.setItem(
        'nordic-weather:start-place',
        JSON.stringify({ version: 1, place: { lat: 60.17, lng: 24.94, name: 'Helsinki' } }),
      ),
    );
    // A fresh page load, as from a chat app (not just a new hash).
    await page.goto('about:blank');
    await page.goto('/#advent');
    await expect(card(page)).toBeVisible();
    await card(page).getByRole('button', { name: 'Close' }).click();
    await expect.poll(() => new URL(page.url()).hash).toBe('');

    // In November the address goes back to plain and nothing opens.
    await page.clock.setSystemTime(new Date(2026, 10, 30, 12, 0));
    await page.goto('/#advent');
    await expect.poll(() => new URL(page.url()).hash).toBe('');
    await expect(card(page)).toBeHidden();
  });

  test('snow, and sounds: off at first, a saved choice', async ({ page }) => {
    await onDay(page, 6);
    await placeAction(page, 'Advent calendar');
    // Snowflakes, hidden from screen readers.
    await expect(page.locator('.advent__snow')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('.advent__flake')).toHaveCount(14);
    const sound = card(page).getByRole('button', { name: 'Sound' });
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await expect(sound).toHaveText('🔊');
    // A door, the joke's answer and Show me with sound on (no errors).
    await door(page, 6).click();
    await card(page).getByRole('button', { name: 'Show the answer' }).click();
    await expect(page.locator('.advent__answer')).toBeVisible();
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('nordic-weather:advent') ?? 'null'),
    );
    expect(saved).toEqual({ version: 1, year: 2026, opened: [6], sound: true });
    await page.goto('/');
    await page.goto(OSLO);
    await expect(page.locator('.current__temp')).toBeVisible();
    await placeAction(page, 'Advent calendar');
    await expect(card(page).getByRole('button', { name: 'Sound' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
  });

  test('the menu and the calendar fit the screen', { tag: '@layout' }, async ({ page }) => {
    await onDay(page, 12);
    await page.getByRole('button', { name: 'More actions' }).click();
    const item = await visibleBoxes(page, { 'advent calendar': '.panel__advent' });
    expect(item.map((b) => b.name)).toEqual(['advent calendar']);
    expect(offScreen(page, item)).toEqual([]);
    await page.locator('.panel__advent').click();
    await expect(card(page)).toBeVisible();
    // The doors are drawn just after the card shows (flaky on the iPad).
    await expect(page.locator('.advent__door')).toHaveCount(24);
    const boxes = await visibleBoxes(page, {
      card: '#advent',
      'first door': '.advent__item:first-child .advent__door',
      'last door': '.advent__item:last-child .advent__door',
      'close button': '.advent__close',
      sound: '.advent__sound',
    });
    expect(boxes.map((b) => b.name)).toEqual([
      'card',
      'first door',
      'last door',
      'close button',
      'sound',
    ]);
    expect(offScreen(page, boxes)).toEqual([]);
    for (const b of boxes.slice(1)) expect(b.height).toBeGreaterThanOrEqual(44);

    await door(page, 12).click();
    await expect(page.locator('.advent__show')).toBeVisible();
    const open = await visibleBoxes(page, {
      back: '.advent__back',
      'show me': '.advent__show',
      answer: '.advent__reveal',
    });
    expect(open.map((b) => b.name)).toEqual(['back', 'show me', 'answer']);
    expect(offScreen(page, open)).toEqual([]);
  });

  test('accessibility of the calendar and a door', async ({ page }) => {
    await onDay(page, 8);
    await placeAction(page, 'Advent calendar');
    const check = async () =>
      (await new AxeBuilder({ page }).include('#advent').analyze()).violations.map(
        (v) => `${v.id}: ${v.help}`,
      );
    expect(await check()).toEqual([]);
    await door(page, 8).click();
    await card(page).getByRole('button', { name: 'Show the answer' }).click();
    expect(await check()).toEqual([]);
  });

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('the calendar in Finnish, with Finnish jokes', async ({ page }) => {
      await onDay(page, 1);
      await page.getByRole('button', { name: 'Lisää toimintoja' }).click();
      await page.locator('#panel-menu').getByRole('button', { name: 'Joulukalenteri' }).click();
      const calendar = page.getByRole('dialog', { name: 'Joulukalenteri' });
      await expect(calendar).toContainText('Luukku päivässä jouluaattoon asti');
      await door(page, 1).click();
      await expect(page.locator('.advent__fact')).toHaveText(/^Siperian Oimjakon/);
      await expect(page.locator('.advent__question')).toHaveText(JOKES.fi[0][0]);
      await calendar.getByRole('button', { name: 'Näytä vastaus' }).click();
      await expect(page.locator('.advent__answer')).toHaveText('”Kiitos, olen ihan tuulessa!”');
      await expect(calendar).not.toContainText('Show');
    });
  });

  test('every door: a fact in each language, a real place, a joke in each language', () => {
    expect(DOORS).toHaveLength(24);
    const names = new Set<string>();
    for (const d of DOORS) {
      for (const text of Object.values(d.fact)) expect(text.length).toBeGreaterThan(40);
      expect(Math.abs(d.place.lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(d.place.lng)).toBeLessThanOrEqual(180);
      names.add(d.place.name);
    }
    expect(names.size).toBe(24);
    for (const jokes of Object.values(JOKES)) {
      expect(jokes).toHaveLength(24);
      expect(new Set(jokes.map(([question]) => question)).size).toBe(24);
      for (const [question, answer] of jokes) {
        expect(question).toMatch(/\?$/);
        expect(answer.length).toBeGreaterThan(2);
      }
    }
  });
});
