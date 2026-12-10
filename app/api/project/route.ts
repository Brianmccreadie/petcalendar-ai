import { NextResponse } from 'next/server'
import { jsonError, readJson } from '@/lib/api'
import { isAccentColor } from '@/lib/calendar/accents'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { isUuid } from '@/lib/validate'

// Change the color the dates are set in. `accent_color: null` goes back to the theme's own color.
export async function PATCH(request: Request) {
  const body = await readJson<{ project_id?: unknown; accent_color?: unknown }>(request)
  if (!isUuid(body?.project_id)) return jsonError('project_id is required.', 400)
  const accent = body.accent_color
  if (accent !== null && !isAccentColor(accent)) return jsonError('That color is not available.', 400)

  const supabase = createAdminSupabaseClient()
  const { data: project } = await supabase.from('projects').select('id, status').eq('id', body.project_id).maybeSingle()
  if (!project) return jsonError('Calendar not found.', 404)
  // An ordered calendar has gone to the printer as it was.
  if (project.status === 'ordered') return jsonError('This calendar has already been ordered, so its color can no longer change.', 409)

  const value = accent === null ? null : (accent as string).toLowerCase()
  const { error } = await supabase
    .from('projects')
    .update({ accent_color: value, updated_at: new Date().toISOString() })
    .eq('id', project.id)
  if (error) return jsonError('Could not save the color.', 500)
  return NextResponse.json({ accent_color: value })
}
