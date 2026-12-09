import { t } from '../i18n';

/**
 * How the snow feels, from the air temperature: what a snowball, a ski
 * track or a jug of snow depends on (a user's question, 2026-12-09). A
 * rule of thumb, not a measurement: old snow can be crusty or icy. Used by
 * the panel (now) and Weather on a day (the day's mean).
 */
export function snowKind(celsius: number): string {
  if (celsius > 1) return t('snow|wet and heavy');
  if (celsius > -3) return t('snow|packs well');
  return t('snow|dry, won’t pack');
}
