import { timingSafeEqual } from 'crypto'
import { NextResponse } from 'next/server'
import { alertOwner, alertChannels } from '@/lib/alerts'
import { jsonError, readJson } from '@/lib/api'
import { SITE } from '@/lib/config'
import { sendOrderConfirmation, sendShippedEmail } from '@/lib/email'
import { subscribeWebhook } from '@/lib/lulu'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { isUuid } from '@/lib/validate'

export const maxDuration = 60

// One-off setup actions.
//   {"action":"lulu-webhook"}  ask Lulu to report print-job status changes to this site
//   {"action":"test-alert"}    send a test alert through every configured channel
//   {"action":"resend-email","order_id":"…","kind":"confirmation"|"shipped"}  send an order's email again
export async function POST(request: Request) {
  const secret = process.env.ADMIN_SECRET
  const given = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const ok = Boolean(secret) && given.length === secret!.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret!))
  if (!ok) return jsonError('Unauthorized.', 401)

  const body = await readJson<{ action?: unknown; order_id?: unknown; kind?: unknown }>(request)
  try {
    if (body?.action === 'lulu-webhook') {
      const url = `${SITE.url}/api/webhooks/lulu`
      await subscribeWebhook(url)
      return NextResponse.json({ subscribed: url })
    }
    if (body?.action === 'test-alert') {
      await alertOwner({ title: 'Test alert', lines: ['If you can read this, alerts are working.'], url: SITE.url })
      return NextResponse.json({ sent: alertChannels() })
    }
    if (body?.action === 'resend-email') {
      if (!isUuid(body.order_id)) return jsonError('order_id is required.', 400)
      const { data: order } = await createAdminSupabaseClient()
        .from('orders')
        .select('id, email, amount_cents, quantity, tracking_url, tracking_number')
        .eq('id', body.order_id)
        .maybeSingle()
      if (!order?.email) return jsonError('Order not found, or it has no email address.', 404)
      if (body.kind === 'shipped') await sendShippedEmail(order)
      else await sendOrderConfirmation(order)
      return NextResponse.json({ sent: body.kind === 'shipped' ? 'shipped' : 'confirmation' })
    }
    return jsonError('Unknown action.', 400)
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Setup failed.', 500)
  }
}
