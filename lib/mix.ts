import { CALENDAR_STYLES, type CalendarStyle, type StyleId } from './types'

/**
 * "A different theme each month": the project's style is `mix` and the theme of
 * each month is kept in `projects.month_styles` (twelve theme ids, January first).
 */
export const MIX_ID = 'mix'

export const MIX_STYLE = {
  id: MIX_ID as StyleId,
  name: 'Twelve Themes',
  description: 'A different theme every month, picked for you.',
  accentColor: '#86672a',
  preview: '',
} satisfies CalendarStyle

export function isMix(style: unknown): boolean {
  return style === MIX_ID
}

function hash(text: string): number {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0
  return h
}

/** Twelve different themes in a shuffled order. Painted themes are left out so the pages belong together in print. */
export function pickMonthStyles(seed: string): StyleId[] {
  const pool = CALENDAR_STYLES.filter((style) => !style.medium || style.medium === 'photo').map((style) => style.id)
  let a = hash(seed)
  const random = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, 12)
}

function validMonthStyles(value: unknown): StyleId[] | null {
  if (!Array.isArray(value) || value.length !== 12) return null
  return value.every((id) => typeof id === 'string') ? (value as StyleId[]) : null
}

/** The twelve themes of a mixed calendar, or null for a calendar with one theme. */
export function monthStylesOf(project: { id: string; style: string; month_styles?: unknown }): StyleId[] | null {
  if (!isMix(project.style)) return null
  return validMonthStyles(project.month_styles) ?? pickMonthStyles(project.id)
}

/** The theme a page is drawn in. The cover of a mixed calendar takes January's theme. */
export function pageStyle(project: { id: string; style: string; month_styles?: unknown }, month: number | null | undefined): StyleId {
  const months = monthStylesOf(project)
  if (!months) return project.style as StyleId
  return months[(month ?? 1) - 1] ?? months[0]
}
