// The weather panel's end and its scroll cue (owner, 2026-12-06: a tester
// never found ⋯ and never scrolled the weather). Loaded with the ⋯ menu's
// actions (panel-actions.ts), not at start-up.
//
// - "More to explore": each button presses its ⋯ menu item, shown only
//   while that item is, so the two can't disagree. Games is a level of the
//   menu, so the menu opens on it.
// - A soft fade at the bottom while there's more weather below.

export function setUpExplore(): void {
  const row = document.querySelector<HTMLElement>('.panel__explore')!;
  const more = document.querySelector<HTMLButtonElement>('.panel__more')!;
  const items = [...row.querySelectorAll<HTMLButtonElement>('[data-press]')];
  const target = (item: HTMLElement) =>
    document.querySelector<HTMLButtonElement>(item.dataset.press!)!;

  const sync = () => {
    for (const item of items) item.hidden = target(item).hidden;
    row.hidden = items.every((item) => item.hidden);
  };
  for (const item of items) {
    new MutationObserver(sync).observe(target(item), { attributeFilter: ['hidden'] });
    item.addEventListener('click', () => {
      if (target(item).hasAttribute('data-menu-nav')) more.click();
      target(item).click();
    });
  }
  sync();

  const content = document.querySelector<HTMLElement>('#panel-content')!;
  const body = content.querySelector<HTMLElement>('.panel__body')!;
  const update = () =>
    content.classList.toggle(
      'panel__content--more',
      body.scrollTop + body.clientHeight < body.scrollHeight - 8,
    );
  body.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(body);
  // New weather, a section opened or closed.
  new MutationObserver(update).observe(body, { childList: true, subtree: true });
  body.addEventListener('toggle', update, true);
  update();
}
