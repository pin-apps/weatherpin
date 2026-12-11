// "Where is this weather?" (src/quiz/where.ts): from ⋯ → Games or a link to
// #where. Every fake forecast is the Oslo fixture, so the clues are known
// (light rain, 5 °C, sunrise 08:35, sunset 15:40, 7 h 05 min of day); the
// day's places come from the seed (the test clock's UTC day is 2026-11-15:
// game #15). Place names aren't looked up (the fake Nominatim knows none),
// so the answers show as coordinates.

import type { Page } from '@playwright/test';
import { distanceKm, scoreDistance, wherePlaces } from '../src/quiz/where-game';
import {
  chooseUnit,
  expect,
  expectControlsAtTheBottom,
  openApp,
  overlappingPairs,
  placeAction,
  test,
  visibleBoxes,
  waitForMapStill,
} from './helpers';

const game = (page: Page) => page.getByRole('dialog', { name: 'Where is this weather?' });
const guessButton = (page: Page) => game(page).getByRole('button', { name: 'Guess', exact: true });

async function openGame(page: Page) {
  await page.goto('/#where');
  await expect(game(page)).toBeVisible();
}

/** A spot on the map clear of the card and the search box. */
async function mapSpot(page: Page): Promise<{ x: number; y: number }> {
  const card = (await game(page).boundingBox())!;
  const { width, height } = page.viewportSize()!;
  // A phone on its side: the card on the right.
  if (card.x > width / 2) return { x: card.x / 2, y: height * 0.55 };
  // Phones: the card along the bottom.
  if (card.x + card.width > width / 2) return { x: width / 2, y: card.y * 0.6 };
  // Wide screens: the card in the bottom-left corner.
  return { x: width * 0.65, y: height * 0.5 };
}

/** "59.91° N, 10.75° W" back to numbers. */
function coordinates(text: string): { lat: number; lng: number } {
  const match = /([\d.]+)° ([NS]), ([\d.]+)° ([EW])/.exec(text)!;
  const lat = Number(match[1]) * (match[2] === 'S' ? -1 : 1);
  const lng = Number(match[3]) * (match[4] === 'W' ? -1 : 1);
  return { lat, lng };
}

const formatted = ({ lat, lng }: { lat: number; lng: number }) =>
  `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(2)}° ${lng >= 0 ? 'E' : 'W'}`;

/** Drops the pin with the keyboard (the map's middle) and guesses. */
async function guessByKeyboard(page: Page) {
  await expect(game(page).locator('.where__sun')).toBeVisible();
  await page.locator('#map').focus();
  await page.keyboard.press('Enter');
  await guessButton(page).click();
  await expect(game(page).locator('.quiz__verdict')).toBeVisible();
}

test.describe('where is this weather', () => {
  test('from ⋯ → Games', async ({ page }) => {
    await openApp(page);
    await page.locator('#search-input').fill('Oslo');
    await page.getByRole('option').first().click();
    await expect(page.locator('.current__temp')).toBeVisible();
    await placeAction(page, 'Where is this weather?');
    await expect(game(page)).toContainText(
      "Today's game #15: the weather right now at 5 places. Where is it?",
    );
    // The weather panel closes: the map is where the guesses go.
    await expect(page.locator('#panel')).toBeHidden();
  });

  test('a round: the clues, a pin on the map, the answer', async ({ page }) => {
    await openGame(page);
    const title = await page.title();
    await game(page).getByRole('button', { name: "Play today's game" }).click();

    await expect(game(page).locator('.quiz__round')).toHaveText('Place 1 of 5');
    await expect(game(page).locator('.where__weather')).toContainText('· 5 °C');
    await expect(game(page)).toContainText('Feels like 1 °C · wind');
    await expect(game(page).locator('.quiz__local').first()).toContainText('Local time');
    await expect(game(page).locator('.quiz__local').first()).toContainText('⛰️ Elevation 23 m');
    await expect(game(page).locator('.where__sun')).toHaveText(
      '🌅 Sunrise 08:35 · sunset 15:40 · day 7 h 05 min',
    );
    await expect(game(page).locator('.quiz__question')).toBeFocused();
    await expect(game(page).locator('.quiz__question strong')).toHaveText('Where');
    await expect(game(page).locator('.where__pin')).toHaveText('No pin yet');
    await expect(guessButton(page)).toBeDisabled();

    // The answer stays hidden: no panel, name, title, address or saved copy.
    await expect(page.locator('#panel')).toBeHidden();
    await expect(game(page).locator('.quiz__place')).toHaveCount(0);
    expect(await page.title()).toBe(title);
    expect(new URL(page.url()).hash).toBe('#where');
    expect(
      await page.evaluate(() => localStorage.getItem('nordic-weather:saved-forecasts')),
    ).toBeNull();

    // A tap drops the pin (and doesn't open the weather).
    const spot = await mapSpot(page);
    await page.mouse.click(spot.x, spot.y);
    await expect(game(page).locator('.where__pin')).toHaveText(
      /^Your pin: [\d.]+° [NS], [\d.]+° [EW]$/,
    );
    await expect(guessButton(page)).toBeEnabled();
    await expect(page.locator('.pick-marker')).toHaveCount(1);
    await page.waitForTimeout(800);
    await expect(page.locator('#panel')).toBeHidden();
    const pin = coordinates((await game(page).locator('.where__pin').textContent())!);

    await guessButton(page).click();
    const answer = wherePlaces('2026-11-15')[0];
    await expect(game(page).locator('.quiz__place')).toHaveText(
      `It was here: ${formatted(answer)}`,
    );
    // The distance and points from the pin (shown rounded: give 2 km).
    const verdict = (await game(page).locator('.quiz__verdict').textContent())!;
    const match = /^(🟩|🟨|🟥) ([\d,]+) km away · (\d+) points$/u.exec(verdict);
    expect(match, verdict).not.toBeNull();
    const km = Number(match![2].replace(/,/g, ''));
    expect(Math.abs(km - distanceKm(pin, answer))).toBeLessThan(2);
    const expected = scoreDistance(km);
    expect(Math.abs(Number(match![3]) - expected.points)).toBeLessThanOrEqual(1);
    expect(match![1]).toBe(expected.box);
    // On the map: the target and a line to it from the pin.
    await expect(page.locator('.where-answer')).toBeVisible();
    await expect(page.locator('.where-line')).toHaveCount(1);
    // Both pins in view, clear of the search box and the card.
    for (const pin of ['.where-answer', '.pick-marker']) {
      for (const other of ['.search', '#where']) {
        await expect
          .poll(async () => overlappingPairs(await visibleBoxes(page, { pin, other })))
          .toEqual([]);
      }
      await expect(page.locator(pin)).toBeInViewport();
    }

    // The next round starts clean.
    await game(page).getByRole('button', { name: 'Next place' }).click();
    await expect(game(page).locator('.quiz__round')).toHaveText('Place 2 of 5');
    await expect(page.locator('.where-answer')).toHaveCount(0);
    await expect(page.locator('.pick-marker')).toHaveCount(0);
  });

  test('the daily: 5 places, scored, saved and shared', async ({ page }) => {
    await page.addInitScript(() => {
      const shared: ShareData[] = [];
      Object.assign(window, { shared });
      Object.defineProperty(navigator, 'share', {
        value: (data: ShareData) => Promise.resolve(void shared.push(data)),
      });
    });
    await openGame(page);
    await game(page).getByRole('button', { name: "Play today's game" }).click();
    for (let round = 1; round <= 5; round++) {
      await expect(game(page).locator('.quiz__round')).toHaveText(`Place ${round} of 5`);
      await guessByKeyboard(page);
      await game(page)
        .getByRole('button', { name: round < 5 ? 'Next place' : 'See results' })
        .click();
    }

    const score = (await game(page).locator('.quiz__score').textContent())!;
    expect(score).toMatch(/^\d+ \/ 500$/);
    const boxes = (await game(page).locator('.quiz__boxes').textContent())!;
    expect([...boxes]).toHaveLength(5);
    await expect(game(page).locator('.quiz__places-item')).toHaveCount(5);
    await expect(game(page).locator('.quiz__streak')).toHaveText('1 🔥 day in a row');
    await expect(game(page).getByRole('button', { name: 'Share result' })).toBeFocused();

    await game(page).getByRole('button', { name: 'Share result' }).click();
    const shared = () => page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared);
    await expect.poll(async () => (await shared()).length).toBe(1);
    const origin = new URL(page.url()).origin;
    expect((await shared())[0].text).toBe(
      `Weatherpin · Where is this weather? #15 · ${score.split(' ')[0]}/500 🌍\n${boxes}\n${origin}/#where`,
    );

    // Kept apart from the temperature quiz's record.
    expect(await page.evaluate(() => localStorage.getItem('nordic-weather:where'))).not.toBeNull();
    expect(await page.evaluate(() => localStorage.getItem('nordic-weather:quiz'))).toBeNull();

    // The same day again: the result, not a second go.
    await page.goto('/');
    await openGame(page);
    await expect(game(page)).toContainText("You've played today's game #15.");
    await expect(game(page).locator('.quiz__score')).toHaveText(score);
    await expect(game(page)).toContainText('Next game in');
  });

  test('in miles with °F', async ({ page }) => {
    await openApp(page);
    await chooseUnit(page, '°F');
    await openGame(page);
    await game(page).getByRole('button', { name: 'Free play', exact: true }).click();
    await guessByKeyboard(page);
    await expect(game(page).locator('.quiz__verdict')).toContainText(' mi away · ');
  });

  test('shows the weather of a place afterwards', async ({ page }) => {
    await openGame(page);
    await game(page).getByRole('button', { name: 'Free play', exact: true }).click();
    for (let round = 1; round <= 5; round++) {
      await guessByKeyboard(page);
      await game(page)
        .getByRole('button', { name: round < 5 ? 'Next place' : 'See results' })
        .click();
    }
    await game(page).getByRole('button', { name: 'Show the weather' }).first().click();
    await expect(game(page)).toBeHidden();
    await expect(page.locator('.current__temp')).toBeVisible();
  });

  test('closing clears the map, cleans the address, and taps open weather again', async ({
    page,
  }) => {
    await openGame(page);
    await game(page).getByRole('button', { name: "Play today's game" }).click();
    await guessByKeyboard(page);
    await expect(page.locator('.where-answer')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(game(page)).toBeHidden();
    await expect.poll(() => new URL(page.url()).hash).toBe('');
    await expect(page.locator('.where-answer')).toHaveCount(0);
    await expect(page.locator('.where-line')).toHaveCount(0);
    const { width, height } = page.viewportSize()!;
    await page.mouse.click(width / 2, height / 3);
    await expect(page.locator('.current__temp')).toBeVisible();
  });

  test('fits the screen', { tag: '@layout' }, async ({ page }) => {
    await openGame(page);
    await game(page).getByRole('button', { name: "Play today's game" }).click();
    await expect(game(page).locator('.where__sun')).toBeVisible();
    const box = (await game(page).boundingBox())!;
    const size = page.viewportSize()!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    // Most of the map stays free for the guess.
    expect(box.width * box.height).toBeLessThan(size.width * size.height * 0.6);
    for (const button of await game(page).getByRole('button').all()) {
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test('on a phone or tablet, the far south can be dragged up above the card', async ({ page }) => {
    // A user's report: the card along the bottom hid the southern hemisphere.
    await openGame(page);
    await game(page).getByRole('button', { name: "Play today's game" }).click();
    await expect(game(page).locator('.where__sun')).toBeVisible();
    const card = (await game(page).boundingBox())!;
    const { width } = page.viewportSize()!;
    test.skip(card.x > width / 2 || card.x + card.width <= width / 2, 'card along the bottom only');
    // Pan the map up as far as it goes (the arrow keys keep to the same
    // limits as a finger).
    await page.locator('#map').focus();
    // (One press at a time: the map ignores keys while it's still sliding.)
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('ArrowDown');
      await waitForMapStill(page);
    }
    // Just above the map's credits (along the card's top): Antarctica.
    // (On a tablet the credits can sit beside the card instead.)
    const credits = (await page.locator('.leaflet-control-attribution').boundingBox())!;
    await page.mouse.click(width * 0.15, Math.min(card.y, credits.y) - 20);
    const pin = game(page).locator('.where__pin');
    await expect(pin).toContainText('° S');
    expect(coordinates((await pin.textContent())!).lat).toBeLessThan(-60);
  });

  test(
    'the map credits and round buttons stay clear of the card',
    { tag: '@layout' },
    async ({ page }) => {
      await openGame(page);
      await game(page).getByRole('button', { name: "Play today's game" }).click();
      await expect(game(page).locator('.where__sun')).toBeVisible();
      await expect
        .poll(async () =>
          overlappingPairs(
            await visibleBoxes(page, {
              where: '#where',
              credits: '.leaflet-control-attribution',
              location: '#locate-button',
              layers: '#layers-button',
            }),
          ),
        )
        .toEqual([]);
      await expectControlsAtTheBottom(page, game(page));
    },
  );

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('"Missä tämä sää on?"', async ({ page }) => {
      await page.goto('/#where');
      const finnish = page.getByRole('dialog', { name: 'Missä tämä sää on?' });
      await expect(finnish).toContainText(
        'Päivän peli #15: sää juuri nyt viidessä paikassa. Missä se on?',
      );
      await finnish.getByRole('button', { name: 'Pelaa päivän peli' }).click();
      await expect(finnish.locator('.quiz__question')).toHaveText(
        'Missä tämä sää on? Napauta karttaa.',
      );
      await expect(finnish.locator('.where__sun')).toContainText('Aurinko nousee');
    });
  });
});
