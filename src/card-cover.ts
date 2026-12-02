// What the quiz and balloon cards (the .quiz card) cover, for the map's
// credits and round buttons (style.css). Each card works out what it
// covers for aiming the map (keep the place clear of it); for the
// controls one more case matters: a card in the bottom-left corner of a
// tablet or computer that doesn't reach the right edge. Treating it like a
// phone's full-width sheet lifted the credits and buttons above it, into
// the middle of the map (seen on an iPad, 2026-12-02). Instead they stay
// at the bottom, and the credits wrap beside the card (--quiz-left).

interface Covered {
  right: number;
  bottom: number;
}

export function cardForControls(card: HTMLElement, covered: Covered): Covered & { left: number } {
  const rect = card.getBoundingClientRect();
  const corner =
    covered.bottom > 0 && rect.height > 0 && rect.left > 1 && rect.right < window.innerWidth - 1;
  if (!corner) return { ...covered, left: 0 };
  return { right: 0, bottom: 0, left: Math.ceil(rect.right) };
}
