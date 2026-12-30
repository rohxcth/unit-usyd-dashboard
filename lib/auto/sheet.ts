import type { SupabaseClient } from '@supabase/supabase-js'
import readXlsx from 'read-excel-file/node'
import { CHAPTERS, HOME_CHAPTER, type Chapter } from '@/lib/sponsors'
import { env } from './env'
import { namesOf, type Firm } from './match'
import type { AutoUpdate } from './inbox'

type Cell = string | number | boolean | Date | null
export interface SheetFirm { chapter: Chapter; name: string; package: string | null; chapter_director: string | null; contact_name: string | null; contact_email: string | null }
const FIELDS = ['package', 'chapter_director', 'contact_name', 'contact_email'] as const
type Snapshot = Record<string, SheetFirm>

const text = (v: Cell) => (v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim()) || null
const keyOf = (f: { chapter: string; name: string }) => `${f.chapter}:${namesOf(f.name)[0] ?? f.name.toLowerCase()}`

/** Reads the other chapters' tabs by their column headings. Stops if a tab or heading has gone, rather than guess. */
export function parseSheet(sheets: { sheet: string; data: Cell[][] }[]): SheetFirm[] {
  return CHAPTERS.filter((c) => c !== HOME_CHAPTER).flatMap((chapter) => {
    const rows = sheets.find((s) => s.sheet.trim().toLowerCase() === chapter.toLowerCase())?.data
    if (!rows) throw new Error(`The sponsor list no longer has a ${chapter} tab.`)
    const top = rows.findIndex((r) => r.some((c) => text(c) === 'Company'))
    const col = (...names: string[]) => {
      const i = top < 0 ? -1 : rows[top].findIndex((c) => names.includes(text(c) ?? ''))
      if (i < 0) throw new Error(`The ${chapter} tab of the sponsor list no longer has a "${names[0]}" column.`)
      return i
    }
    const at = { name: col('Company'), package: col('Package'), chapter_director: col('Sponsorship Director', 'Sponsorship VP'), contact_name: col('Point of Contact'), contact_email: col('Email') }
    return rows.slice(top + 1).filter((r) => text(r[at.name])).map((r) => ({
      chapter, name: text(r[at.name])!, package: text(r[at.package]), chapter_director: text(r[at.chapter_director]), contact_name: text(r[at.contact_name]), contact_email: text(r[at.contact_email]),
    }))
  })
}

/** Works out what changed in the list since last time, so edits people make on the dashboard are not overwritten every day. */
export function planSheet(now: SheetFirm[], before: Snapshot | null, firms: Firm[], today: string): AutoUpdate[] {
  const updates: AutoUpdate[] = [], seen = new Set<string>()
  const find = (f: SheetFirm) => firms.filter((x) => x.chapter === f.chapter && namesOf(x.name).some((n) => namesOf(f.name).includes(n)))
  for (const f of now) {
    const key = keyOf(f), old = before?.[key], hits = find(f)
    if (seen.has(key)) continue
    seen.add(key)
    const base = { source: 'sheet' as const, title: `${f.name} (${f.chapter})` }
    const wanted = Object.fromEntries(FIELDS.filter((k) => f[k]).map((k) => [k, f[k]]))
    if (!hits.length && !old) {
      updates.push({ ...base, source_key: `sheet:${key}:new:${today}`, new_firm: { name: f.name, chapter: f.chapter }, fields: wanted, summary: `Added from the ${f.chapter} tab of the national sponsor list.`, log: 'Added from the national sponsor list' })
    } else if (hits.length === 1 && old) {
      // Blank cells are ignored, so clearing the sheet never wipes details here.
      const fields = Object.fromEntries(FIELDS.filter((k) => f[k] && f[k] !== old[k] && f[k] !== hits[0][k]).map((k) => [k, f[k]]))
      if (Object.keys(fields).length) {
        const what = Object.entries(fields).map(([k, v]) => `${k.replace('chapter_', '').replace('_', ' ')} is now ${v}`).join(', ')
        updates.push({ ...base, sponsor_id: hits[0].id, source_key: `sheet:${key}:${today}:${JSON.stringify(fields)}`, fields, summary: `National sponsor list: ${what}.`, log: `National sponsor list: ${what}` })
      }
    }
  }
  for (const [key, old] of Object.entries(before ?? {})) {
    const hits = seen.has(key) ? [] : find(old)
    if (hits.length === 1) updates.push({ source: 'sheet', source_key: `sheet:${key}:gone:${today}`, sponsor_id: hits[0].id, review: true, title: `${old.name} (${old.chapter})`, summary: `No longer on the ${old.chapter} tab of the national sponsor list. Delete it from its page if the partnership has ended.` })
  }
  return updates
}

export async function syncSheet(db: SupabaseClient, today: string) {
  const res = await fetch(env('SPONSOR_LIST_URL'), { redirect: 'follow' })
  if (!res.ok) throw new Error(`The sponsor list could not be opened (${res.status}).`)
  const file = Buffer.from(await res.arrayBuffer())
  // Excel files start with "PK". A sign-in page does not.
  if (file.subarray(0, 2).toString() !== 'PK') throw new Error('The sponsor list link no longer opens the spreadsheet. It may need to be shared again.')
  const now = parseSheet(await readXlsx(file) as { sheet: string; data: Cell[][] }[])
  const { data: state } = await db.from('auto_sync').select('data').eq('source', 'sheet').maybeSingle()
  const before = (state?.data?.rows ?? null) as Snapshot | null
  const had = Object.keys(before ?? {}).length
  if (had >= 4 && now.length < had / 2) throw new Error(`The sponsor list dropped from ${had} firms to ${now.length}, so nothing was copied. Check the spreadsheet.`)
  const { data: firms, error } = await db.from('sponsors').select('id,name,status,chapter,contact_name,contact_email,follow_up_date,package,chapter_director')
  if (error) throw new Error(error.message)
  let applied = 0
  for (const update of planSheet(now, before, firms as Firm[], today)) {
    const { data: saved, error } = await db.rpc('apply_auto_update', { p: update })
    if (error) throw new Error(error.message)
    if (saved) applied++
  }
  return { rows: Object.fromEntries(now.map((f) => [keyOf(f), f])), applied }
}
