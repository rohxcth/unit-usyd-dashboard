import type { SupabaseClient } from '@supabase/supabase-js'
import { addDays, daysBetween, fmtDay } from '@/lib/org'
import type { SponsorStatus } from '@/lib/sponsors'
import type { GoogleApp } from './connect'
import { addresses, openInbox, type Mail } from './gmail'
import { FIRM_COLUMNS, emailsOf, isOurs, isShared, matchFirm, type Firm } from './match'
import { readEmail, type Reading } from './read-email'

export interface AutoUpdate {
  source: 'email' | 'sheet'; source_key: string; title: string; summary: string
  sponsor_id?: string; fields?: Record<string, string | null>; log?: string; review?: boolean; proposal?: Record<string, string> | null
  sender_email?: string; new_firm?: { name: string; chapter: string }
}

const dayOf = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Australia/Sydney' })
const PROPOSE: Record<Exclude<Reading['outcome'], 'none'>, Record<string, string>> = {
  agreed: { status: 'signed' }, declined: { status: 'declined' }, contract_signed: { contract_status: 'signed' }, invoice_paid: { payment_status: 'paid' },
}

/** Decides what an email changes. The AI only describes the email; every rule about what may happen is here and in the database. */
export function plan(mail: Mail, firm: Firm | null, reading: Reading | null, today: string): AutoUpdate | null {
  const ours = isOurs(mail.from), who = mail.fromName || mail.from, day = dayOf(mail.at)
  const base = { source: 'email' as const, source_key: `email:${mail.id}` }
  if (!reading) return { ...base, sponsor_id: firm?.id, review: true, title: `Couldn't read an email from ${who}`, summary: `Subject: ${mail.subject} (${fmtDay(day)}). Please check it in the inbox.`, sender_email: ours ? undefined : mail.from }
  if (reading.automatic_reply || !reading.about_partnership) return null
  const summary = `${ours ? 'We emailed' : `${who} emailed`} (${fmtDay(day)}): ${reading.summary.slice(0, 300)}`
  if (!firm) return ours ? null : { ...base, review: true, title: `Which firm is ${who} from?`, summary, sender_email: mail.from }

  const fields: Record<string, string | null> = {}
  let proposal = reading.outcome === 'none' || ours ? null : PROPOSE[reading.outcome]
  if (proposal && Object.entries(proposal).every(([k, v]) => k === 'status' && firm.status === v)) proposal = null
  const waiting: SponsorStatus = 'sent_awaiting'
  if (!ours && firm.status === waiting && reading.outcome !== 'declined') fields.status = 'reviewing'

  if (ours) {
    // Writing to someone else at the firm is not a follow-up with the current contact.
    const contacts = emailsOf(firm), same = !contacts.length || contacts.some((e) => mail.to.includes(e))
    if (same && (firm.status === waiting || firm.status === 'reviewing')) {
      if (!firm.emailed_on) fields.emailed_on = day
      else if (!firm.chased_on && day > firm.emailed_on) fields.chased_on = day
    }
  } else {
    if (firm.chased_on) fields.chased_on = null
    if (reading.wrong_contact && firm.status !== 'declined') fields.new_contact_reason = `${who} pointed us to someone else on ${fmtDay(day)}.`
    else if (firm.new_contact_reason) fields.new_contact_reason = null
  }

  if (firm.status !== 'declined' && reading.outcome !== 'declined') {
    const named = /^\d{4}-\d{2}-\d{2}$/.test(reading.next_contact_date ?? '') && !Number.isNaN(Date.parse(reading.next_contact_date!)) ? reading.next_contact_date! : null
    const ahead = named ? daysBetween(named, today) : -1
    // A date someone chose stays put unless the email names a new one or it has already come round.
    if (named && ahead >= 0 && ahead <= 180) fields.follow_up_date = named
    else if (!firm.follow_up_date || firm.follow_up_date <= today) fields.follow_up_date = addDays(today, ours ? 7 : 2)
  }
  return { ...base, sponsor_id: firm.id, fields, log: summary, title: firm.name, summary, review: !!proposal, proposal }
}

/** A delivery failure for a contact's address. Read without the AI, and only when it names an address we hold. */
export function bounced(mail: Mail, firms: Firm[]): AutoUpdate | null {
  if (!/^(mailer-daemon|postmaster|microsoftexchange[^@]*)@/.test(mail.from) || !/fail|undeliver|returned|not delivered/i.test(mail.subject) || /delay/i.test(mail.subject)) return null
  const named = addresses(mail.text)
  const firm = matchFirm(named, firms), address = firm && emailsOf(firm).find((e) => named.includes(e))
  if (!firm || !address || firm.status === 'declined') return null
  const summary = `Our email to ${address} bounced on ${fmtDay(dayOf(mail.at))}.`
  return { source: 'email', source_key: `email:${mail.id}`, sponsor_id: firm.id, title: firm.name, summary, log: summary, fields: { new_contact_reason: summary } }
}

/** Private mail stays private: only email with a business we may be dealing with is ever read by the AI. */
export function worthReading(mail: Mail, firm: Firm | null) {
  if (mail.automatic) return false
  if (firm) return !mail.bulk || isOurs(mail.from)
  return !mail.bulk && !isOurs(mail.from) && !isShared(mail.from) && !/^(no-?reply|donotreply|notifications?|mailer-daemon|postmaster)@/.test(mail.from)
}

const MAX_PER_RUN = 60
export async function syncInbox(db: SupabaseClient, today: string, refreshToken: string, app?: GoogleApp, aiKey?: string) {
  // Stop before any email is marked as seen without being read.
  if (!app || !aiKey) throw new Error('The setup in Settings is not finished.')
  const { data: state } = await db.from('auto_sync').select('data').eq('source', 'email').maybeSingle()
  const started = new Date()
  // The first check only marks the starting point, so months of old email are not replayed over current details.
  if (!state?.data?.since) return { since: started.toISOString(), applied: 0 }
  const inbox = await openInbox(refreshToken, app)
  // Look back an extra hour in case an email arrived while the last check was running.
  const ids = await inbox.since(new Date(Date.parse(state.data.since) - 3600_000))
  let applied = 0, read = 0, since = started.toISOString()
  for (const id of ids) {
    const { data: seen, error: seenError } = await db.from('auto_seen').select('key').eq('key', `email:${id}`).maybeSingle()
    if (seenError) throw new Error(seenError.message)
    if (seen) continue
    const mail = await inbox.read(id)
    if (read >= MAX_PER_RUN) { since = mail.at.toISOString(); break }
    // Load firms each time, because the email before this one may have changed the same firm.
    const { data: firms, error } = await db.from('sponsors').select(FIRM_COLUMNS)
    if (error) throw new Error(error.message)
    const outside = (isOurs(mail.from) ? mail.to : [mail.from]).filter((a) => !isOurs(a))
    const firm = matchFirm(outside, firms as Firm[])
    const bounce = bounced(mail, firms as Firm[])
    if (bounce) {
      const { data: saved, error } = await db.rpc('apply_auto_update', { p: bounce })
      if (error) throw new Error(error.message)
      if (saved) applied++
    } else if (worthReading(mail, firm)) {
      read++
      const update = plan(mail, firm, await readEmail(aiKey, mail, firm, isOurs(mail.from)), today)
      if (update) {
        const { data: saved, error } = await db.rpc('apply_auto_update', { p: update })
        if (error) throw new Error(error.message)
        if (saved) applied++
      }
    }
    const { error: seenFail } = await db.from('auto_seen').upsert({ key: `email:${id}` })
    if (seenFail) throw new Error(seenFail.message)
  }
  return { since, applied }
}
