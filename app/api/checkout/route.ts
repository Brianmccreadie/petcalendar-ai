import { after, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { jsonError, readJson } from '@/lib/api'
import { alertOwner } from '@/lib/alerts'
import { joinPetNames } from '@/lib/calendar/layout'
import { PRICING, SHIP_TO, SITE, type ShipCountry } from '@/lib/config'
import { ordersTableReady } from '@/lib/readiness'
import { getStripe, stripeSecretKey } from '@/lib/stripe'
import { styleById } from '@/lib/style-meta'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { isUuid } from '@/lib/validate'

type Country = Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry

// Guest checkout: Stripe collects email, phone and a validated shipping address.
export async function POST(request: Request) {
  try {
    const body = await readJson<{ project_id?: unknown; quantity?: unknown; country?: unknown }>(request)
    const projectId = body?.project_id
    if (!isUuid(projectId)) return jsonError('project_id is required.', 400)
    const quantity = Math.max(1, Math.min(PRICING.maxCopies, Math.floor(Number(body?.quantity)) || 1))

    // Never take a payment we could not record or fulfil.
    if (!stripeSecretKey() || !(await ordersTableReady())) {
      console.error('checkout: ordering is not configured (Stripe key or database migration missing)')
      return jsonError('Ordering is not open yet. Your calendar is saved — please check back soon.', 503)
    }

    const supabase = createAdminSupabaseClient()
    const [{ data: project }, { data: pets }, { data: pages }] = await Promise.all([
      supabase.from('projects').select('id, style, start_year, pet_name').eq('id', projectId).maybeSingle(),
      supabase.from('pets').select('name').eq('project_id', projectId).order('sort_order'),
      supabase.from('calendar_pages').select('page_type, month_number, status, cloudinary_url').eq('project_id', projectId),
    ])
    if (!project) return jsonError('Calendar not found.', 404)

    const done = (pages ?? []).filter((p) => p.status === 'complete' && p.cloudinary_url)
    const cover = done.find((p) => p.page_type === 'cover')
    const months = new Set(done.filter((p) => p.page_type === 'month').map((p) => p.month_number))
    if (!cover || months.size < 12) return jsonError('Your calendar still has pages to finish.', 409)

    const names = joinPetNames((pets ?? []).map((p) => p.name).filter(Boolean)) || project.pet_name || 'Your pet'
    const style = styleById(project.style)
    // Stripe shows every rate to every address, so the destination is chosen
    // before checkout and the session only accepts addresses in that country.
    const country: ShipCountry = typeof body?.country === 'string' && body.country in SHIP_TO ? (body.country as ShipCountry) : 'US'
    const countries: Country[] = [country]

    const product = (label: string) => ({
      name: `${names} — ${project.start_year} wall calendar${label}`,
      description: `${style?.name ?? 'Custom'} theme · 11 × 8.5 in, Wire-O bound`,
      images: [cover.cloudinary_url as string],
    })

    // Sales tax needs Stripe Tax switched on in the Stripe dashboard as well as STRIPE_TAX_ENABLED=true here.
    const wantsTax = process.env.STRIPE_TAX_ENABLED === 'true'
    const params = (taxed: boolean, named: boolean): Stripe.Checkout.SessionCreateParams => ({
      mode: 'payment',
      line_items: [
        {
          quantity,
          price_data: {
            currency: PRICING.currency,
            unit_amount: PRICING.firstCopyCents,
            product_data: product(''),
            ...(taxed ? { tax_behavior: 'exclusive' as const } : {}),
          },
        },
      ],
      shipping_address_collection: { allowed_countries: countries },
      // Flat rate per order; the customer picks the speed on Stripe's page.
      shipping_options: Object.values(SHIP_TO[country].rates).map((option) => ({
        shipping_rate_data: {
          type: 'fixed_amount' as const,
          display_name: `${option.name} shipping`,
          fixed_amount: { amount: option.cents, currency: PRICING.currency },
          delivery_estimate: {
            minimum: { unit: 'business_day' as const, value: option.minDays },
            maximum: { unit: 'business_day' as const, value: option.maxDays },
          },
          metadata: { method: option.method },
          ...(taxed ? { tax_behavior: 'exclusive' as const } : {}),
        },
      })),
      phone_number_collection: { enabled: true },
      ...(taxed ? { automatic_tax: { enabled: true } } : {}),
      // The Stripe account is shared with another business, so name this shop on the payment page
      // and after the account's name on the card statement.
      ...(named ? { branding_settings: { display_name: SITE.name } } : {}),
      metadata: { project_id: projectId, quantity: String(quantity) },
      payment_intent_data: { metadata: { project_id: projectId }, ...(named ? { statement_descriptor_suffix: 'EPIC PET CAL' } : {}) },
      success_url: `${SITE.url}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SITE.url}/checkout?p=${projectId}`,
    })

    let session: Stripe.Checkout.Session
    try {
      session = await getStripe().checkout.sessions.create(params(wantsTax, true))
    } catch (error) {
      // Never lose a sale to an optional setting: sell without tax and without the shop name, and tell the owner.
      console.error('checkout failed, retrying plain:', error)
      session = await getStripe().checkout.sessions.create(params(false, false))
      after(() =>
        alertOwner({
          urgent: true,
          title: 'Stripe refused a checkout setting',
          lines: ['The checkout was started without sales tax and without the shop name so the sale was not lost.', error instanceof Error ? error.message : String(error), wantsTax && 'If this is about tax, finish setting up Stripe Tax in the Stripe dashboard.'],
        })
      )
    }

    return NextResponse.json({ url: session.url })
  } catch (error) {
    console.error('checkout error:', error)
    return jsonError('Could not start checkout. Please try again.', 500)
  }
}
