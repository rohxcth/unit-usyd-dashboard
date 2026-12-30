import type { SupabaseClient } from '@supabase/supabase-js'
import { createServiceClient } from '@/lib/supabase/server'
import { fail, withUser } from '@/lib/route'

export const INBOX = 'usyd@unit.org.au'
export const SCOPE = 'https://www.googleapis.com/auth/gmail.readonly'

/** Only the President may connect or disconnect the inbox and spreadsheet. */
export const withPresident = (fn: (ctx: { db: ReturnType<typeof createServiceClient>; userId: string }) => Promise<Response>) =>
  withUser(async ({ supabase, userId }) => {
    const { data } = await supabase.from('profiles').select('role,status').eq('id', userId).single()
    if (data?.role !== 'president' || data.status !== 'active') return fail('Only the President can change this', 403)
    return fn({ db: createServiceClient(), userId })
  })

export interface GoogleApp { id: string; secret: string }
/** Everything saved in Settings. Server only: these are passwords. */
export async function loadLinks(db: SupabaseClient) {
  const { data, error } = await db.from('auto_connections').select('source,secret')
  if (error) throw new Error(error.message)
  const get = (source: string) => data.find((l) => l.source === source)?.secret as string | undefined
  const google = get('google')
  return { email: get('email'), sheet: get('sheet'), ai: get('ai'), timer: get('timer'), google: google ? JSON.parse(google) as GoogleApp : undefined }
}

const HOSTS = /(^|\.)(sharepoint\.com|onedrive\.live\.com|1drv\.ms)$/
/** Turns a OneDrive or SharePoint sharing link into one that opens the file itself. Returns null for anything else. */
export function fileLink(value: string) {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' || !HOSTS.test(url.hostname)) return null
    url.searchParams.set('download', '1')
    return url.toString()
  } catch { return null }
}
