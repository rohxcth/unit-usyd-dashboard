import { HOME_CHAPTER, type Sponsor } from '@/lib/sponsors'

export type Firm = Pick<Sponsor, 'id' | 'name' | 'status' | 'chapter' | 'contact_name' | 'contact_email' | 'follow_up_date' | 'package' | 'chapter_director' | 'emailed_on' | 'chased_on' | 'new_contact_reason'>
/** The columns above, as the database wants them. */
export const FIRM_COLUMNS = 'id,name,status,chapter,contact_name,contact_email,follow_up_date,package,chapter_director,emailed_on,chased_on,new_contact_reason'

/** Addresses anyone can have, so the part after the @ says nothing about the firm. */
const SHARED = /^(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|proton|protonmail|bigpond)\.|(^|\.)(edu|gov)(\.[a-z]{2})?$/
const OURS = 'unit.org.au'
export const isOurs = (address: string) => address.endsWith(`@${OURS}`) || address.endsWith(`.${OURS}`)
const domain = (address: string) => address.split('@')[1] ?? ''
export const isShared = (address: string) => SHARED.test(domain(address))

const plain = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/\b(pty|ltd|limited|group|the)\b/g, '').replace(/[^a-z0-9]/g, '')
/** "MA Financial (Moelis)" goes by both names. */
export const namesOf = (name: string) => [name, name.replace(/\(.*?\)/g, ''), ...[...name.matchAll(/\((.*?)\)/g)].map((m) => m[1])].map(plain).filter((n) => n.length > 1)

export const emailsOf = (f: Pick<Firm, 'contact_email'>) => (f.contact_email ?? '').toLowerCase().split(/[\s,;/]+/).filter((e) => e.includes('@'))

/** Finds the one firm an outside address belongs to. Two possible firms counts as none, so a person decides. */
export function matchFirm(addresses: string[], firms: Firm[]): Firm | null {
  const home = firms.filter((f) => f.chapter === HOME_CHAPTER)
  const only = (list: Firm[]) => (new Set(list.map((f) => f.id)).size === 1 ? list[0] : null)
  const exact = home.filter((f) => emailsOf(f).some((e) => addresses.includes(e)))
  if (exact.length) return only(exact)
  const domains = addresses.filter((a) => !isShared(a) && !isOurs(a)).map(domain)
  const byDomain = home.filter((f) => emailsOf(f).some((e) => domains.includes(domain(e))))
  if (byDomain.length) return only(byDomain)
  // Compare whole parts of the address: "anz.com" is ANZ, but "anzac.com" is not.
  const parts = domains.flatMap((d) => d.split('.')).map(plain)
  return only(home.filter((f) => namesOf(f.name).some((n) => parts.includes(n))))
}
