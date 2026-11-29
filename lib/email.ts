import { joinPetNames, possessive } from './calendar/layout'
import { SITE, formatPrice, printTime } from './config'
import { createAdminSupabaseClient } from './supabase-admin'

// Transactional email through Resend's REST API. Entirely optional: without
// RESEND_API_KEY these functions log and return, so nothing else depends on it.

async function send(to: string, subject: string, html: string): Promise<void> {
  const key = process.env.RESEND_API_KEY
  if (!key || !to) return
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || `${SITE.name} <orders@epicpetcalendars.com>`,
        to,
        reply_to: SITE.supportEmail,
        subject,
        html,
      }),
    })
    if (!response.ok) console.error('[email] send failed:', response.status, await response.text())
  } catch (error) {
    console.error('[email] send failed:', error)
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

export interface OrderContext {
  cover?: string
  title: string
  copies: number
  amountCents: number
  city?: string
  shippingName?: string
  expedited: boolean
}

/** Everything an email shows about an order, read fresh so call sites only pass the id. */
async function orderContext(orderId: string): Promise<OrderContext | null> {
  try {
    const supabase = createAdminSupabaseClient()
    const { data: order } = await supabase
      .from('orders')
      .select('project_id, quantity, amount_cents, shipping_name, shipping_address, shipping_method')
      .eq('id', orderId)
      .maybeSingle()
    if (!order) return null
    const [{ data: project }, { data: pets }, { data: cover }] = await Promise.all([
      supabase.from('projects').select('start_year, pet_name').eq('id', order.project_id).maybeSingle(),
      supabase.from('pets').select('name').eq('project_id', order.project_id).order('sort_order'),
      supabase.from('calendar_pages').select('cloudinary_url').eq('project_id', order.project_id).eq('page_type', 'cover').eq('status', 'complete').maybeSingle(),
    ])
    const names = joinPetNames((pets ?? []).map((p) => p.name).filter(Boolean)) || project?.pet_name || 'Your pet'
    const address = order.shipping_address as { city?: string; state_code?: string } | null
    return {
      cover: (cover?.cloudinary_url as string | undefined) || undefined,
      title: `${possessive(names)} ${project?.start_year ?? ''} calendar`.replace(/\s+/g, ' '),
      copies: Math.max(1, order.quantity ?? 1),
      amountCents: order.amount_cents ?? 0,
      city: [address?.city, address?.state_code].filter(Boolean).join(', ') || undefined,
      shippingName: order.shipping_name || undefined,
      expedited: order.shipping_method === 'EXPEDITED',
    }
  } catch (error) {
    console.error('[email] could not load order details:', error)
    return null
  }
}

const SKY = '#2f74c0'
const INK = '#1c2433'
const SOFT = '#5b667a'

function button(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;background:${SKY};color:#ffffff;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;padding:13px 26px;border-radius:999px">${label}</a>`
}

function row(label: string, value: string): string {
  return `<tr><td style="padding:7px 0;color:${SOFT};font-size:14px">${label}</td><td align="right" style="padding:7px 0;color:${INK};font-size:14px;font-weight:bold">${value}</td></tr>`
}

/** Tables and inline styles only: the one layout every mail client draws the same way. */
function layout(options: { preview: string; heading: string; cover?: string; coverAlt?: string; body: string }): string {
  const cover = options.cover
    ? `<tr><td style="padding:0 28px"><img src="${escapeHtml(options.cover)}" alt="${escapeHtml(options.coverAlt ?? '')}" width="464" style="display:block;width:100%;max-width:464px;height:auto;border-radius:6px"></td></tr>`
    : ''
  return `<!doctype html><html><body style="margin:0;padding:0;background:#eaf2fb">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(options.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eaf2fb"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="520" cellpadding="0" cellspacing="0" style="width:100%;max-width:520px;background:#ffffff;border-radius:14px">
<tr><td align="center" style="padding:26px 28px 18px">
  <img src="${SITE.url}/apple-icon.png" alt="" width="44" height="44" style="display:inline-block;border-radius:50%;vertical-align:middle">
  <span style="font-family:Georgia,'Times New Roman',serif;font-size:19px;color:${INK};vertical-align:middle;padding-left:8px">${SITE.name}</span>
</td></tr>
<tr><td align="center" style="padding:0 28px 20px"><h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:30px;line-height:1.15;color:${INK}">${options.heading}</h1></td></tr>
${cover}
<tr><td style="padding:22px 28px 30px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:${SOFT}">${options.body}</td></tr>
</table>
<p style="margin:16px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#7b879b">${SITE.name} · <a href="${SITE.url}" style="color:#7b879b">${SITE.domain}</a><br>You are receiving this because you placed an order. Reply to this email if you need help.</p>
</td></tr></table></body></html>`
}

export function orderStatusUrl(orderId: string): string {
  return `${SITE.url}/order/${orderId}`
}

export async function orderConfirmationEmail(order: { id: string; amount_cents: number; quantity?: number }, given?: OrderContext) {
  const context = given ?? (await orderContext(order.id))
  const copies = context?.copies ?? Math.max(1, order.quantity ?? 1)
  const title = context?.title ?? 'Your calendar'
  const transit = context?.expedited ? '2–3 business days (expedited)' : '5–7 business days (standard)'
  return {
    subject: `Order confirmed: ${title} is going to print`,
    html: layout({
      preview: `Thank you. Printing takes ${printTime()}, then it ships with tracking.`,
      heading: 'Thank you. It’s going to print.',
      cover: context?.cover,
      coverAlt: `Cover of ${title}`,
      body: `<p style="margin:0 0 16px">We have your order${context?.shippingName ? `, ${escapeHtml(context.shippingName.split(' ')[0])}` : ''}. Each calendar is printed just for you, so here is what happens next.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #dbe5f1;border-bottom:1px solid #dbe5f1;margin:0 0 18px">
${row('Calendar', escapeHtml(title))}
${row('Copies', String(copies))}
${row('Total paid', formatPrice(context?.amountCents ?? order.amount_cents))}
${context?.city ? row('Shipping to', escapeHtml(context.city)) : ''}
${row('Printing', printTime())}
${row('Delivery after printing', transit)}
</table>
<p style="margin:0 0 20px">We will email you a tracking link the moment it leaves the printer. You can check progress any time.</p>
<p style="margin:0 0 20px" align="center">${button(orderStatusUrl(order.id), 'View your order')}</p>
<p style="margin:0;font-size:13px">Something wrong with the address? Reply to this email straight away, before it goes to print.</p>`,
    }),
  }
}

export async function shippedEmail(order: { id: string; tracking_url?: string | null; tracking_number?: string | null }, given?: OrderContext) {
  const context = given ?? (await orderContext(order.id))
  const title = context?.title ?? 'Your calendar'
  const trackable = order.tracking_url && /^https:\/\//.test(order.tracking_url)
  return {
    subject: `${title} has shipped`,
    html: layout({
      preview: 'It has left the printer and is on its way to you.',
      heading: 'It’s on its way.',
      cover: context?.cover,
      coverAlt: `Cover of ${title}`,
      body: `<p style="margin:0 0 16px">${escapeHtml(title)} has left the printer${context?.city ? ` and is heading to ${escapeHtml(context.city)}` : ''}.</p>
${order.tracking_number ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #dbe5f1;border-bottom:1px solid #dbe5f1;margin:0 0 18px">${row('Tracking number', escapeHtml(order.tracking_number))}</table>` : ''}
<p style="margin:0 0 20px" align="center">${button(trackable ? (order.tracking_url as string) : orderStatusUrl(order.id), trackable ? 'Track the package' : 'View your order')}</p>
<p style="margin:0;font-size:13px">Tracking can take a day to start showing movement. If it arrives damaged or looks wrong, reply to this email with a photo and we will put it right.</p>`,
    }),
  }
}

export async function sendOrderConfirmation(order: { id: string; email?: string | null; amount_cents: number; quantity?: number }) {
  if (!order.email) return
  const { subject, html } = await orderConfirmationEmail(order)
  await send(order.email, subject, html)
}

export async function sendShippedEmail(order: { id: string; email?: string | null; tracking_url?: string | null; tracking_number?: string | null }) {
  if (!order.email) return
  const { subject, html } = await shippedEmail(order)
  await send(order.email, subject, html)
}
