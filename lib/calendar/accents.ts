// The colour the dates page is set in: the month name, the weekday initials at
// each end of the row and the weekend dates. Each theme has its own; the
// customer may pick another on the review page once the pages are made.
//
// The printer prints in full colour, so any colour is possible. These are kept
// to a short list that stays readable as small type on white paper. To offer a
// colour, add it here; to stop offering one, remove it (calendars that already
// use it keep it).

export interface AccentColor {
  name: string
  hex: string
}

export const ACCENT_COLORS: AccentColor[] = [
  { name: 'Red', hex: '#b3261e' },
  { name: 'Terracotta', hex: '#b5522d' },
  { name: 'Gold', hex: '#96701c' },
  { name: 'Forest green', hex: '#2f6b3a' },
  { name: 'Teal', hex: '#17766e' },
  { name: 'Blue', hex: '#1f6fa8' },
  { name: 'Navy', hex: '#1f3a68' },
  { name: 'Purple', hex: '#6b3a7a' },
  { name: 'Pink', hex: '#c2417a' },
  { name: 'Charcoal', hex: '#33312e' },
]

/** True for a colour on the list above. */
export function isAccentColor(value: unknown): value is string {
  return typeof value === 'string' && ACCENT_COLORS.some((c) => c.hex === value.toLowerCase())
}

/** The colour a calendar is set in: the customer's pick if there is one, else the theme's own. */
export function resolveAccent(chosen: string | null | undefined, themeAccent: string | undefined): string | undefined {
  return chosen && /^#[0-9a-f]{6}$/i.test(chosen) ? chosen : themeAccent
}
