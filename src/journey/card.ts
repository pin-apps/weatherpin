// "Your weather journey" (opened from the level chip, loaded on demand):
// the level, points and progress to the next one, the streak, how much of
// the world has been explored and the weather badges, earned or still to
// find. Also the short toast for a new level.

import './card.css';
import { el, hiddenText, iconEl } from '../dom';
import { formatCoordinates } from '../format';
import { funTile as tile } from '../fun';
import { t } from '../i18n';
import { sharePicture } from '../share-picture';
import { statusLine } from '../status-line';
import type { ShownWeather } from './chip';
import { HARD_BADGES, SECRETS, TASKS, savedJourney, type AwardNews, type Journey } from './award';
import { LEVELS, levelIndex, progressToNext, type JourneyTotals, type Level } from './levels';
import { HERE_BADGES } from './squares';
import { deleteSquares, savedSquares } from './squares-store';
import {
  counted,
  exploredText,
  HARD_EMOJI,
  HERE_EMOJI,
  journeyText,
  levelName,
  type TextName,
} from './texts';

const BADGES: [id: TextName, emoji: string][] = [
  ['frost', '🥶'],
  ['heat', '🔥'],
  ['thunder', '⛈️'],
  ['polarNight', '🌑'],
  ['midnightSun', '☀️'],
  ['aurora', '🌌'],
  ['belowSea', '🌊'],
  ['high', '🏔️'],
];
const SECRET_EMOJI: Record<string, string> = { sauna: '🧖', santa: '🎅', record: '🏆' };
const TOAST_MS = 4000;

/** What the next level still needs (0 when met). */
function stillNeeded(totals: JourneyTotals): {
  next?: Level;
  points: number;
  days: number;
  badges: number;
} {
  const next = LEVELS[levelIndex(totals) + 1] as Level | undefined;
  if (!next) return { points: 0, days: 0, badges: 0 };
  return {
    next,
    points: Math.max(0, next.points - totals.points),
    days: Math.max(0, next.days - totals.daysUsed),
    badges: Math.max(0, next.badges - totals.badges.length),
  };
}

/** "Next: 🌈 Rainbow: 30 more points, 4 more days of use", or the top. */
function nextText(journey: Journey): string {
  const { next, points, days, badges } = stillNeeded(journey);
  if (!next) return journeyText('top');
  const needs = [
    points === 1
      ? journeyText('morePointsOne')
      : points > 0
        ? journeyText('morePoints', { count: points })
        : '',
    days === 1
      ? journeyText('moreDaysOne')
      : days > 0
        ? journeyText('moreDays', { count: days })
        : '',
    badges === 1
      ? journeyText('moreBadgesOne')
      : badges > 0
        ? journeyText('moreBadges', { count: badges })
        : '',
  ].filter(Boolean);
  return journeyText('nextLevel', {
    level: `${next.emoji} ${levelName(next.id)}`,
    needs: needs.join(', '),
  });
}

/**
 * Every level and what it needs ("🌈 Rainbow: 80 points · 14 days"),
 * reached ones ticked and the current one marked.
 */
function allLevels(journey: Journey): HTMLElement[] {
  const current = levelIndex(journey);
  const list = el('ol', 'journey__levels');
  LEVELS.forEach((level, i) => {
    const needs = [
      level.points > 0 ? journeyText('needPoints', { count: level.points }) : '',
      level.days > 0 ? journeyText('needDays', { count: level.days }) : '',
      level.badges > 0 ? journeyText('needBadges', { count: level.badges }) : '',
    ].filter(Boolean);
    const classes = [
      'journey__level-row',
      i <= current ? 'is-reached' : '',
      i === current ? 'is-current' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const item = el('li', classes);
    item.append(
      iconEl(i <= current ? '✓' : '○', 'journey__task-mark'),
      ` ${level.emoji} `,
      el('strong', undefined, levelName(level.id)),
      `: ${needs.length > 0 ? needs.join(' · ') : journeyText('levelStart')}`,
    );
    if (i === current) item.setAttribute('aria-current', 'step');
    list.append(item);
  });
  return [
    fold(
      journeyText('allLevels'),
      false,
      list,
      el('p', 'settings__hint', journeyText('allLevelsHow')),
    ),
  ];
}

/** A folding section whose summary reads as a heading. */
function fold(title: string, open: boolean, ...content: HTMLElement[]): HTMLElement {
  const details = el('details', 'journey__fold');
  details.open = open;
  details.append(el('summary', 'fun-heading', title), ...content);
  return details;
}

/** The first steps: done ones ticked; one line once all are done. */
function firstSteps(journey: Journey): HTMLElement[] {
  const done = TASKS.filter((task) => journey.tasks.includes(task)).length;
  if (done === TASKS.length) return [el('p', 'journey__steps', journeyText('firstStepsDone'))];
  const list = el('ul', 'journey__tasks');
  for (const task of TASKS) {
    const isDone = journey.tasks.includes(task);
    const name = `task${task[0].toUpperCase()}${task.slice(1)}` as TextName;
    const item = el('li', isDone ? 'journey__task is-done' : 'journey__task');
    item.append(iconEl(isDone ? '✓' : '○', 'journey__task-mark'), ` ${journeyText(name)}`);
    list.append(item);
  }
  return [
    fold(
      journeyText('firstSteps', { done, total: TASKS.length }),
      true,
      el('p', 'settings__hint', journeyText('firstStepsHow')),
      list,
    ),
  ];
}

/** A badge's name, its own element so long words ("Ennätysmetsästäjä") can break. */
function badgeName(name: string): HTMLElement {
  return el('span', 'fun-badge__name journey__badge-name', ` ${name}`);
}

/** "not yet" on its own line under a badge's name (a comma for screen readers). */
function notYet(): HTMLElement {
  // The tile's grey says it to the eye; the words are for screen readers.
  return hiddenText(`, ${journeyText('notYet')}`);
}

/** A badge in the compact grid: its emoji over its name, greyed until earned. */
function badge(emoji: string, name: string, earned: boolean): HTMLElement {
  const item = el('li', earned ? 'fun-badge journey__badge is-earned' : 'fun-badge journey__badge');
  item.append(iconEl(emoji, 'fun-badge__icon journey__badge-icon'), badgeName(name));
  if (!earned) item.append(notYet());
  return item;
}

/** A heading with a muted count: "Weather badges 1/8". */
function sectionHeading(text: string, count?: string): HTMLElement {
  const h3 = el('h3', 'fun-heading', text);
  if (count) h3.append(' ', el('span', 'fun-heading__count', count));
  return h3;
}

let dialog: HTMLDialogElement | undefined;
let weather: ShownWeather = () => undefined;

function createDialog(): HTMLDialogElement {
  const box = el('dialog', 'settings journey');
  box.setAttribute('aria-labelledby', 'journey-title');
  const close = el('button', 'about__close');
  close.type = 'button';
  close.setAttribute('aria-label', t('Close'));
  close.append(el('span', undefined, '×'));
  close.firstElementChild!.setAttribute('aria-hidden', 'true');
  close.addEventListener('click', () => box.close());
  // A tap outside the card closes it, like Settings.
  box.addEventListener('click', (event) => {
    if (event.target === box) box.close();
  });
  const title = el('h2', 'about__title', journeyText('title'));
  title.id = 'journey-title';
  const header = el('header', 'about__header');
  header.append(title, close);
  const content = el('div', 'settings__content');
  content.append(header, el('div', 'journey__body'));
  box.append(content);
  document.body.append(box);
  return box;
}

function fill(body: HTMLElement) {
  const journey = savedJourney();
  const index = levelIndex(journey);
  const level = LEVELS[index];
  const next = LEVELS[index + 1] as (typeof LEVELS)[number] | undefined;
  const top = index === LEVELS.length - 1;

  // The hero: the emblem in a ring that fills up to the next level, the name and points.
  const heading = el('div', 'journey__level');
  const emblem = iconEl(level.emoji, 'journey__emoji');
  emblem.style.setProperty('--journey-progress', String(next ? progressToNext(journey) : 1));
  heading.append(emblem, el('span', 'journey__name', ` ${levelName(level.id)}`));
  const points = el(
    'p',
    'journey__points',
    counted('points', 'pointsOne', journey.points, 'points'),
  );
  const hero = el('div', 'journey__hero');
  hero.append(heading, points);

  const parts: HTMLElement[] = [hero];
  if (next) {
    // The ring round the emblem shows it to the eye (like the chip); the
    // bar is for screen readers, tied to the "Next" line.
    const progress = el('progress', 'visually-hidden journey__progress');
    progress.max = 100;
    progress.value = Math.round(progressToNext(journey) * 100);
    const nextLine = el('p', 'journey__next', nextText(journey));
    nextLine.id = 'journey-next';
    progress.setAttribute('aria-labelledby', 'journey-next');
    parts.push(progress, nextLine);
  } else if (top) {
    parts.push(el('p', 'journey__next', journeyText('top')));
  }
  const share = el('button', 'button fun-primary journey__share', journeyText('share'));
  share.type = 'button';
  const status = el('p', 'settings__hint journey__status');
  status.setAttribute('role', 'status');
  share.addEventListener('click', () => void shareLevel(statusLine(status).say));
  parts.push(share, status);

  // The numbers as tiles: days, the streak, and how much has been explored.
  const stats = el('ul', 'fun-tiles fun-tiles--2-3 journey__stats');
  stats.append(
    tile(
      counted('daysUsed', 'daysUsedOne', journey.daysUsed, 'days'),
      journey.daysUsed,
      'journey__days',
    ),
  );
  if (journey.streak > 0) {
    stats.append(
      tile(
        counted('streak', 'streakOne', journey.streak, 'days'),
        journey.streak,
        'journey__streak',
      ),
    );
  }
  stats.append(
    tile(counted('areas', 'areaOne', journey.areas.length), journey.areas.length, 'journey__areas'),
    tile(
      counted('countries', 'countryOne', journey.countries.length),
      journey.countries.length,
      'journey__countries',
    ),
    tile(
      counted('continents', 'continentOne', journey.continents.length),
      journey.continents.length,
      'journey__continents',
    ),
  );
  parts.push(stats);

  const badges = el('ul', 'fun-badges journey__badges');
  for (const [id, emoji] of BADGES) {
    badges.append(badge(emoji, journeyText(id), journey.badges.includes(id)));
  }
  // Secret badges: only the ones found are named.
  for (const id of SECRETS.filter((secret) => journey.badges.includes(secret))) {
    badges.append(badge(SECRET_EMOJI[id], journeyText(id as TextName), true));
  }
  if (journey.badges.includes('pro')) badges.append(badge('🎓', journeyText('pro'), true));
  const secretsLeft = SECRETS.filter((secret) => !journey.badges.includes(secret)).length;
  const earned = BADGES.filter(([id]) => journey.badges.includes(id)).length;
  parts.push(
    sectionHeading(journeyText('badges'), `${earned}/${BADGES.length}`),
    badges,
    ...(secretsLeft > 0
      ? [
          el(
            'p',
            'journey__secrets',
            secretsLeft === 1
              ? journeyText('secretsLeftOne')
              : journeyText('secretsLeft', { count: secretsLeft }),
          ),
        ]
      : []),
    ...harder(journey),
    ...beenThere(journey),
    ...firstSteps(journey),
    ...allLevels(journey),
    el('p', 'settings__hint', journeyText('how')),
    el('p', 'settings__hint', journeyText('device')),
  );
  body.replaceChildren(...parts);
}

/** The harder badges: rarer weather, both polar extremes on one day, the games. */
function harder(journey: Journey): HTMLElement[] {
  const badges = el('ul', 'fun-badges journey__badges journey__hard');
  for (const id of HARD_BADGES) {
    badges.append(badge(HARD_EMOJI[id], journeyText(id), journey.badges.includes(id)));
  }
  const earned = HARD_BADGES.filter((id) => journey.badges.includes(id)).length;
  return [sectionHeading(journeyText('hardBadges'), `${earned}/${HARD_BADGES.length}`), badges];
}

/** "I was here": squares visited, the been-there badges and sharing the squares. */
function beenThere(journey: Journey): HTMLElement[] {
  const count = savedSquares().size;
  const badges = el('ul', 'fun-badges journey__badges');
  for (const id of HERE_BADGES) {
    badges.append(badge(HERE_EMOJI[id], journeyText(id), journey.badges.includes(id)));
  }
  const checkin = el('button', 'button fun-primary journey__checkin', journeyText('checkinNow'));
  checkin.type = 'button';
  checkin.addEventListener('click', () => {
    const now = weather();
    dialog?.close();
    void import('./checkin').then(
      ({ openCheckin }) => openCheckin(now),
      () => undefined,
    );
  });
  const parts: HTMLElement[] = [
    sectionHeading(journeyText('beenThere')),
    el('p', 'journey__squares', counted('squaresCount', 'squaresCountOne', count)),
    checkin,
    badges,
  ];
  if (count > 0) {
    const share = el('button', 'button journey__share-squares', journeyText('shareSquares'));
    share.type = 'button';
    const status = el('p', 'settings__hint journey__status');
    status.setAttribute('role', 'status');
    share.addEventListener('click', () => {
      void import('./squares-picture').then(
        ({ shareSquares }) => shareSquares(statusLine(status).say, weather()?.forecast),
        () => undefined,
      );
    });
    const remove = el('button', 'button journey__delete-squares', t('Delete my squares'));
    remove.type = 'button';
    remove.addEventListener('click', () => {
      if (
        deleteSquares(
          t('Delete your squares from I was here on this device? Your points and badges stay.'),
        )
      )
        fill(dialog!.querySelector<HTMLElement>('.journey__body')!);
    });
    const row = el('div', 'journey__here-actions');
    row.append(share, remove);
    parts.push(row, status);
  }
  parts.push(
    el('p', 'settings__hint', journeyText('hereHow')),
    el('p', 'settings__hint', journeyText('layersHint')),
    el('p', 'settings__hint', journeyText('hereHonour')),
  );
  return parts;
}

/** The level as a picture (postcard.ts), to the share sheet or downloaded. */
async function shareLevel(say: (text: string) => void) {
  const journey = savedJourney();
  const index = levelIndex(journey);
  const level = LEVELS[index];
  const shown = weather();
  let picture: Blob;
  try {
    const { drawLevelCard } = await import('../postcard');
    picture = await drawLevelCard({
      heading: journeyText('shareTitle'),
      emoji: level.emoji,
      level: levelName(level.id),
      points: counted('points', 'pointsOne', journey.points, 'points'),
      progress: progressToNext(journey),
      next: nextText(journey),
      lines: [
        counted('badgeCount', 'badgeCountOne', journey.badges.length),
        exploredText(journey.areas.length, journey.countries.length, journey.continents.length),
      ],
      weather: shown && {
        place: shown.point.name ?? formatCoordinates(shown.point.lat, shown.point.lng),
        forecast: shown.forecast,
      },
    });
  } catch {
    say(journeyText('pictureFailed'));
    return;
  }
  await sharePicture(picture, 'weatherpin-level.png', journeyText('shareTitle'), say);
}

export function openJourney(shownWeather?: ShownWeather): void {
  if (shownWeather) weather = shownWeather;
  dialog ??= createDialog();
  fill(dialog.querySelector<HTMLElement>('.journey__body')!);
  if (!dialog.open) dialog.showModal();
}

/** "New level: ☁️ Cloud!" (and a secret badge found) for a few seconds. */
export function toast(news: AwardNews[]): void {
  if (news.length === 0) return;
  // News arriving while a toast shows joins it (a badge from the sea
  // weather and a new level from the forecast come moments apart); a new
  // level replaces earlier words about the level, now out of date.
  const level = (item: AwardNews) =>
    item === 'level-up' || item === 'first-visit' || item === 'welcome-back';
  const earlier = (toastShown?.news ?? []).filter(
    (item) => !(news.some(level) && level(item)) && !news.includes(item),
  );
  const all = [...earlier, ...news];
  const index = levelIndex(savedJourney());
  const text = all
    .map((item) => {
      if (item === 'level-up') {
        return journeyText('levelUp', {
          level: `${LEVELS[index].emoji} ${levelName(LEVELS[index].id)}`,
        });
      }
      if (item === 'welcome-back') return journeyText('welcomeBack');
      if (item === 'first-visit') return journeyText('firstVisit');
      if (item.startsWith('badge:')) {
        const id = item.slice('badge:'.length);
        return journeyText('badgeFound', {
          badge: `${HARD_EMOJI[id]} ${journeyText(id as TextName)}`,
        });
      }
      const secret = item.slice('secret:'.length);
      return journeyText('secretFound', {
        badge: `${SECRET_EMOJI[secret]} ${journeyText(secret as TextName)}`,
      });
    })
    .join(' ');
  if (toastShown) {
    window.clearTimeout(toastShown.timer);
    toastShown.box.remove();
  }
  const box = el('p', 'journey-toast');
  box.setAttribute('role', 'status');
  document.body.append(box);
  // Filled after it's in the page, so screen readers announce it.
  requestAnimationFrame(() => (box.textContent = text));
  // The chip lights up only for a new level.
  if (news.includes('level-up'))
    document.querySelector('.level-chip')?.classList.add('is-new-level');
  const timer = window.setTimeout(() => {
    box.remove();
    toastShown = undefined;
    document.querySelector('.level-chip')?.classList.remove('is-new-level');
  }, TOAST_MS);
  toastShown = { box, timer, news: all };
}

/** The toast showing now and what it says. */
let toastShown: { box: HTMLElement; timer: number; news: AwardNews[] } | undefined;
