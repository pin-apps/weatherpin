// The 1980s skin turns every emoji into a 16 × 16 pixel picture
// (public/skins/1980s/icons.css, matched by `data-icon`). Emoji drawn by
// `iconEl()` already sit in their own element; this gives the rest (in
// sentences, buttons and titles) one each while the skin is on, and takes
// them out again when it's turned off. The text stays the same: the emoji
// stays in its element (unseen in the skin), so screen readers, copying and
// `textContent` see no change. Loaded right after start-up by main.ts.

/** An emoji with its "show as emoji" selector and any joined parts. */
const EMOJI = /\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}️?)*/gu;

/** Symbols that are text, not pictures: ©, ®, ™ and the arrows. */
const isTextSymbol = (match: string) => /^[©®™←-⇿]$/u.test(match);

/** The emoji in `text` that get a pixel picture, in order. */
export function emojiIn(text: string): string[] {
  return [...text.matchAll(EMOJI)].map((match) => match[0]).filter((one) => !isTextSymbol(one));
}

const MARK = 'pixelEmoji'; // data-pixel-emoji: an element this file made
const LEAVE_ALONE =
  'script, style, textarea, input, select, option, svg, [contenteditable], [data-icon]';

function wrap(text: Text): void {
  const value = text.data;
  const parts: Node[] = [];
  let from = 0;
  for (const match of value.matchAll(EMOJI)) {
    if (isTextSymbol(match[0])) continue;
    if (match.index > from) parts.push(document.createTextNode(value.slice(from, match.index)));
    const span = document.createElement('span');
    span.dataset.icon = match[0];
    span.dataset[MARK] = '';
    span.textContent = match[0];
    parts.push(span);
    from = match.index + match[0].length;
  }
  if (parts.length === 0) return;
  if (from < value.length) parts.push(document.createTextNode(value.slice(from)));
  text.replaceWith(...parts);
}

const hasEmoji = (text: string) => emojiIn(text).length > 0;

/** Gives each emoji under `root` its own element. */
function wrapAll(root: Node): void {
  const found: Text[] = [];
  const consider = (text: Text) => {
    if (text.parentElement?.closest(LEAVE_ALONE) || !hasEmoji(text.data)) return;
    found.push(text);
  };
  if (root instanceof Text) consider(root);
  else if (root instanceof Element || root instanceof DocumentFragment) {
    if (root instanceof Element && root.closest(LEAVE_ALONE)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) consider(node as Text);
  }
  found.forEach(wrap);
}

/** Puts the emoji back as plain text. */
function unwrapAll(): void {
  document.querySelectorAll<HTMLElement>('[data-pixel-emoji]').forEach((span) => {
    const parent = span.parentNode;
    span.replaceWith(span.textContent ?? '');
    parent?.normalize();
  });
}

/** Pixel emoji while the 1980s skin is on, the usual ones otherwise. */
export function followSkin(): void {
  const root = document.documentElement;
  // Runs before the page is painted again, so no emoji shows in between.
  const watcher = new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === 'characterData') wrapAll(change.target);
      else change.addedNodes.forEach((node) => node.isConnected && wrapAll(node));
    }
  });
  let on = false;
  const update = () => {
    const wanted = root.dataset.skin === 'eighties';
    if (wanted === on) return;
    on = wanted;
    if (on) {
      wrapAll(document.body);
      watcher.observe(document.body, { childList: true, subtree: true, characterData: true });
    } else {
      watcher.disconnect();
      unwrapAll();
    }
  };
  new MutationObserver(update).observe(root, { attributeFilter: ['data-skin'] });
  update();
}
