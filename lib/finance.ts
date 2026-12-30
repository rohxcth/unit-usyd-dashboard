import { isCorePerson, type Person } from './org'

export const CATEGORIES = {
  uncategorised: 'Not sorted yet', sponsorship: 'Sponsorship', membership: 'Memberships and tickets', grants: 'Grants and funding',
  food: 'Food and catering', venue: 'Venue', prizes: 'Prizes', gifts: 'Gifts', marketing: 'Marketing and merch', socials: 'Socials and trips',
  software: 'Software and subscriptions', fees: 'Bank and admin fees', other: 'Other',
} as const
export type Category = keyof typeof CATEGORIES
export const isCategory = (v: unknown): v is Category => typeof v === 'string' && Object.hasOwn(CATEGORIES, v)

export interface Entry { id: string; happened_on: string; description: string; amount: number; category: Category; event_id: string | null; note: string | null; receipt_url: string | null }
export interface Budget { year: number; category: Category; amount: number }
export interface Start { balance: number; on_date: string }
export interface SponsorMoney { id: string; name: string; package: string | null; invoice_status: string | null; payment_status: string | null }

export const canSeeFinances = (p: Person) => p.status === 'active' && isCorePerson(p)
export const canEditFinances = (p: Person) => p.status === 'active' && (p.role === 'president' || p.role === 'treasurer')

export const money = (n: number, cents = false) =>
  new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 }).format(n)
/** Adds in whole cents, so long lists do not drift. */
export const sum = (list: number[]) => list.reduce((t, n) => t + Math.round(n * 100), 0) / 100

/** The fee written in a package, such as "Marketing, $800". */
export function feeOf(pack: string | null) {
  const m = pack?.match(/\$\s*([\d,]+(?:\.\d{1,2})?)/)
  return m ? { amount: Number(m[1].replace(/,/g, '')), firm: !/proposed|tbc|\?/i.test(pack!) } : null
}

// ---------- reading a bank file ----------
export interface BankLine { happened_on: string; description: string; amount: number; category: Category; import_key: string }
export interface BankFile { lines: BankLine[]; skipped: number; opening: Start | null }

function cells(text: string): string[][] {
  const rows: string[][] = [[]]
  let cell = '', quoted = false
  const s = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++ } else quoted = false } else cell += c }
    else if (c === '"') quoted = true
    else if (c === ',') { rows[rows.length - 1].push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; rows[rows.length - 1].push(cell); cell = ''; rows.push([]) }
    else cell += c
  }
  rows[rows.length - 1].push(cell)
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean))
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
export function readDate(v: string): string | null {
  let y = 0, m = 0, d = 0, x
  if ((x = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) [y, m, d] = [+x[1], +x[2], +x[3]]
  else if ((x = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/))) [d, m, y] = [+x[1], +x[2], +x[3]]
  else if ((x = v.match(/^(\d{1,2})[ -]([a-z]{3})[a-z]*[ -](\d{4}|\d{2})$/i))) [d, m, y] = [+x[1], MONTHS.indexOf(x[2].toLowerCase()) + 1, +x[3]]
  else return null
  if (y < 100) y += 2000
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, t = new Date(`${iso}T00:00:00Z`)
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === iso ? iso : null
}
export function readAmount(v: string | undefined): number | null {
  if (!v) return null
  const t = v.replace(/[$,\s]/g, ''), m = t.match(/^(\()?([+-]?)(\d*\.?\d+)\)?(CR|DR)?$/i)
  if (!m) return null
  const n = Math.round(Number(m[3]) * 100) / 100
  return m[1] || m[2] === '-' || m[4]?.toUpperCase() === 'DR' ? -n : n
}

/** Services paid for again and again, with the shortened names that turn up in bank descriptions. */
const SERVICES: [string, RegExp][] = [
  ['Mailchimp', /mail ?ch?i?mp/i], ['Calendly', /calendly/i], ['Canva', /canva/i], ['Issuu', /issuu/i], ['Doodle', /doodle/i], ['Google', /\bgoogle\b/i], ['Zoom', /\bzoom\b/i], ['Notion', /\bnotion\b/i],
  ['Microsoft', /\bmicrosoft\b/i], ['Adobe', /\badobe\b/i], ['Jotform', /jotform/i], ['Squarespace', /squarespace/i], ['Vercel', /\bvercel\b/i], ['Anthropic', /\banthropic\b/i], ['OpenAI', /\bopenai\b/i], ['GoDaddy', /godaddy/i], ['Slack', /\bslack\b/i],
]
/** The service an entry paid for. One payment can cover two, such as "Doodle Calendly". */
export const serviceOf = (description: string) => SERVICES.filter(([, r]) => r.test(description)).map(([n]) => n).join(' + ') || null

const HINTS: [Category, RegExp][] = [
  ['fees', /\b(account fee|bank fee|transaction fee|monthly fee|stripe fee|asic)\b/i],
  ['software', /\bsubscri|\bsbscr/i],
  ['prizes', /\b(prizes?|gift ?cards?|trophy|winner)\b/i],
  ['gifts', /\b(gifts?|choc|chocolates?|wine)\b/i],
  ['socials', /\b(bar tab|drinks|alumni)\b/i],
  ['food', /\b(uber ?eats|doordash|menulog|domino|pizza|cater|bbq|cupcake|cafe|coffee|woolworths|coles|aldi|bakery|sushi|subway|liquor|bws|dan murphy)/i],
  ['venue', /\b(venue|room hire|hire|function)\b/i],
  ['marketing', /\b(print|printing|officeworks|banner|merch|polos?\b|promo|facebook|instagram|meta ads|vistaprint)/i],
  ['socials', /\b(airbnb|roadtrip|road trip|social|stayz|booking\.com)\b/i],
  ['membership', /\b(ticket|membership|humanitix|eventbrite|rubric|square)\b/i],
]
export function guess(description: string, amount: number, sponsors: string[]): Category {
  const plain = ` ${description.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `
  if (amount > 0 && (/\bsponsor/i.test(description) || sponsors.some((n) => n.split(/\s*\+\s*|[()]/).some((p) => { const k = p.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); return k.length > 2 && plain.includes(` ${k} `) })))) return 'sponsorship'
  if (amount > 0 && /\b(usu|supra|grant|funding|business school)\b/i.test(description)) return 'grants'
  if (serviceOf(description)) return 'software'
  return HINTS.find(([, r]) => r.test(description))?.[0] ?? 'uncategorised'
}

/** Reads the CSV that Australian banks export, with or without a heading row. Throws a plain message if it cannot. */
export function readBankFile(text: string, sponsors: string[] = []): BankFile {
  const rows = cells(text)
  if (!rows.length) throw new Error('That file is empty.')
  const top = rows.slice(0, 15).findIndex((r) => r.some((c) => /\bdate\b/i.test(c)) && r.some((c) => /amount|debit|credit|withdraw|deposit|money (in|out)/i.test(c)))
  let at: { date: number; text: number[]; amount: number; out: number; into: number; balance: number }
  if (top >= 0) {
    const h = rows[top], find = (r: RegExp, not?: RegExp) => h.findIndex((c) => r.test(c) && !not?.test(c))
    const words = find(/description|narrative|details|particulars|memo|merchant/i)
    at = {
      date: find(/\bdate\b/i), balance: find(/balance/i), out: find(/debit|withdraw|money out/i, /credit/i), into: find(/credit|deposit|money in/i, /debit/i),
      amount: find(/amount/i, /debit|credit/i), text: words >= 0 ? [words] : h.map((c, i) => (/type|payee|reference/i.test(c) ? i : -1)).filter((i) => i >= 0),
    }
  } else {
    const r = rows.find((x) => x.some((c) => readDate(c)))
    if (!r) throw new Error('No dates were found. Use the CSV export from online banking.')
    const date = r.findIndex((c) => readDate(c)), amount = r.findIndex((c, i) => i !== date && /[.]\d{2}$|^[+-]/.test(c) && readAmount(c) !== null)
    const words = r.map((c, i) => [i, /[a-z]/i.test(c) && i !== date ? c.length : 0]).sort((a, b) => b[1] - a[1])[0]
    const balance = r.findIndex((c, i) => i > amount && /[.]\d{2}$/.test(c) && readAmount(c) !== null)
    at = { date, amount, out: -1, into: -1, balance, text: words[1] ? [words[0]] : [] }
  }
  if (at.date < 0 || !at.text.length || (at.amount < 0 && at.out < 0 && at.into < 0)) throw new Error('The date, description or amount column could not be found. Use the CSV export from online banking.')
  const lines: BankLine[] = [], balances: (number | null)[] = [], seen = new Map<string, number>()
  let skipped = 0
  for (const r of rows.slice(top + 1)) {
    const day = readDate(r[at.date] ?? ''), out = readAmount(r[at.out]), into = readAmount(r[at.into])
    const amount = at.amount >= 0 ? readAmount(r[at.amount]) : into ? Math.abs(into) : out ? -Math.abs(out) : null
    // Long numbers are usually accounts or cards, and nobody here needs them.
    const description = at.text.map((i) => r[i]).filter(Boolean).join(' ').replace(/\b\d[\d -]{4,}\d\b/g, (n) => (n.replace(/\D/g, '').length >= 6 ? '…' : n)).replace(/\s+/g, ' ').trim().slice(0, 300)
    if (!day || !amount || !description) { skipped++; continue }
    const base = `${day}|${amount.toFixed(2)}|${description.toLowerCase()}`, n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    lines.push({ happened_on: day, description, amount, category: guess(description, amount, sponsors), import_key: `${base}|${n}` })
    balances.push(at.balance >= 0 ? readAmount(r[at.balance]) : null)
  }
  if (!lines.length) throw new Error('No transactions were found in that file.')
  return { lines, skipped, opening: openingOf(lines, balances) }
}

/** The balance before the first line, but only if the running balance adds up all the way through. */
function openingOf(lines: BankLine[], balances: (number | null)[]): Start | null {
  if (balances.some((b) => b === null)) return null
  const adds = (order: number[]) => order.every((k, i) => !i || Math.abs(balances[order[i - 1]]! + lines[k].amount - balances[k]!) < 0.005)
  const down = lines.map((_, i) => i), up = [...down].reverse(), order = [down, up].find((o) => lines[o[0]].happened_on <= lines[o[o.length - 1]].happened_on && adds(o))
  return order ? { balance: sum([balances[order[0]]!, -lines[order[0]].amount]), on_date: lines[order[0]].happened_on } : null
}

// ---------- adding it up ----------
export function balanceOf(start: Start | null, entries: Entry[]) {
  return start && sum([start.balance, ...entries.filter((e) => e.happened_on >= start.on_date).map((e) => e.amount)])
}
export function summarise(entries: Entry[], year: number) {
  const list = entries.filter((e) => e.happened_on.startsWith(String(year)))
  const total = (l: Entry[]) => Math.abs(sum(l.map((e) => e.amount)))
  const into = list.filter((e) => e.amount > 0), out = list.filter((e) => e.amount < 0)
  const months = MONTHS.map((m, i) => { const l = (x: Entry[]) => total(x.filter((e) => +e.happened_on.slice(5, 7) === i + 1)); return { month: m[0].toUpperCase() + m.slice(1), in: l(into), out: l(out) } })
  const by = (l: Entry[]) => (Object.keys(CATEGORIES) as Category[]).map((c) => ({ category: c, amount: total(l.filter((e) => e.category === c)) })).filter((x) => x.amount).sort((a, b) => b.amount - a.amount)
  const subs = out.filter((e) => e.category === 'software').map((e) => ({ name: serviceOf(e.description) ?? 'Other software', e }))
  const subscriptions = [...new Set(subs.map((x) => x.name))].map((name) => { const l = subs.filter((x) => x.name === name).map((x) => x.e); return { name, count: l.length, amount: total(l) } }).sort((a, b) => b.amount - a.amount)
  const events = [...new Set(list.map((e) => e.event_id).filter((x): x is string => !!x))].map((id) => ({ id, in: total(into.filter((e) => e.event_id === id)), out: total(out.filter((e) => e.event_id === id)) })).sort((a, b) => b.out - a.out)
  return { list, in: total(into), out: total(out), months, spending: by(out), income: by(into), events, subscriptions, unsorted: list.filter((e) => e.category === 'uncategorised').length }
}
