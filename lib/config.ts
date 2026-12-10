// Central product + site configuration. Prices are in cents.

export const SITE = {
  name: 'Epic Pet Calendars',
  /** The brand's own address, used where the name of the site is printed or shown. */
  domain: 'epicpetcalendars.com',
  // Falls back to the Vercel production domain when NEXT_PUBLIC_APP_URL is not set.
  url:
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000'),
  supportEmail: 'hello@epicpetcalendars.com',
  /** The legal name and postal address of the business, shown in the footer and legal pages once set. */
  legalName: process.env.NEXT_PUBLIC_BUSINESS_NAME || '',
  legalAddress: process.env.NEXT_PUBLIC_BUSINESS_ADDRESS || '',
  tagline: 'Your pet, starring in every month of the year.',
  description:
    'Upload a few photos of your pet, pick from dozens of themes, and we turn them into a 12-month wall calendar — printed on heavyweight paper and shipped to your door.',
}

export const PRICING = {
  firstCopyCents: 5499,
  extraCopyCents: 2999,
  maxCopies: 10,
  currency: 'usd',
}

export const LIMITS = {
  maxPets: 4,
  minPhotosPerPet: 1,
  maxPhotosPerPet: 5,
  maxPhotoBytes: 12 * 1024 * 1024,
  maxPetNameLength: 24,
  /**
   * Customers can redo or revise a page as often as they like. This is only a
   * quiet backstop so a runaway script cannot generate images without end; the
   * interface never mentions a count.
   */
  maxRevisionsPerPage: 40,
  /** Typed note plus any quick fixes the customer ticked. */
  maxInstructionLength: 900,
  /** What a customer can type themselves. */
  maxNoteLength: 400,
  /** New calendars one visitor may start per 24h (cost guard for free previews). */
  maxProjectsPerDay: 5,
  /** A page stuck in "generating" longer than this is treated as failed. */
  staleGenerationMs: 6 * 60 * 1000,
}

/**
 * One flat shipping charge per order, however many copies are in it. `method`
 * is what the order stores and lib/lulu.ts maps to the printer's service.
 */
export const SHIPPING = {
  standard: { method: 'STANDARD', cents: 699, name: 'Standard', minDays: 5, maxDays: 7 },
  expedited: { method: 'EXPEDITED', cents: 1999, name: 'Expedited', minDays: 2, maxDays: 3 },
} as const

/** Where we ship, and what each destination pays. Prices are in USD. */
export const SHIP_TO = {
  US: { label: 'United States', rates: SHIPPING },
  CA: {
    label: 'Canada',
    rates: {
      standard: { method: 'STANDARD', cents: 1299, name: 'Standard', minDays: 7, maxDays: 14 },
      expedited: { method: 'EXPEDITED', cents: 2999, name: 'Expedited', minDays: 3, maxDays: 5 },
    },
  },
} as const
export type ShipCountry = keyof typeof SHIP_TO

/** How long the printer takes; slower in the holiday rush. */
export function printTime(now: Date = new Date()): string {
  return now.getMonth() >= 10 ? '5–8 business days' : '3–5 business days'
}

/**
 * Last safe order dates for Christmas, set conservatively from the printer's
 * holiday turnaround plus transit. Returns null once both have passed.
 */
export function christmasCutoff(country: ShipCountry, now: Date = new Date()): string | null {
  const year = now.getFullYear()
  const [standard, expedited] = country === 'US' ? [2, 8] : [1, 4]
  const day = now.getMonth() === 11 ? now.getDate() : now.getMonth() === 10 ? 0 : 99
  if (day <= standard) return `Order by December ${standard} for delivery before Christmas ${year} (December ${expedited} with expedited shipping).`
  if (day <= expedited) return `For delivery before Christmas ${year}, choose expedited shipping and order by December ${expedited}.`
  if (day <= 25) return `Orders placed now will arrive after Christmas.`
  return null
}

export const PRODUCT_SPECS = [
  { label: 'Size', value: '11 × 8.5 in, opens to 11 × 17 in' },
  { label: 'Paper', value: '100# coated, full color' },
  { label: 'Binding', value: 'Wire-O with hanging hole' },
  { label: 'Pages', value: 'Cover + 12 months' },
  { label: 'Shipping', value: `US from ${formatPrice(SHIPPING.standard.cents)}, Canada from ${formatPrice(SHIP_TO.CA.rates.standard.cents)}` },
]

export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

export function orderTotalCents(quantity: number): number {
  const q = Math.max(1, Math.min(PRICING.maxCopies, Math.floor(quantity) || 1))
  return PRICING.firstCopyCents + (q - 1) * PRICING.extraCopyCents
}

/** Calendars made from September onward default to next year. */
export function defaultCalendarYear(now: Date = new Date()): number {
  return now.getMonth() >= 8 ? now.getFullYear() + 1 : now.getFullYear()
}

/** The years a calendar can be made for: the coming one and the one after. */
export function calendarYearOptions(now: Date = new Date()): number[] {
  const first = defaultCalendarYear(now)
  return [first, first + 1]
}
