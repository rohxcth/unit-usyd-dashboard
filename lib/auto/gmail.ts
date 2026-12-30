import type { GoogleApp } from './connect'
import { env } from './env'

export interface Mail {
  id: string; at: Date; from: string; fromName: string; to: string[]; subject: string; text: string
  /** Out-of-office replies and mailing lists say so in their headers. */
  automatic: boolean; bulk: boolean
}
interface Part { mimeType?: string; filename?: string; body?: { data?: string }; parts?: Part[] }
interface Raw { id: string; internalDate: string; labelIds?: string[]; payload: Part & { headers: { name: string; value: string }[] } }

/** The sign-in this uses can only read (gmail.readonly), so nothing here could send, delete or label an email. */
async function accessToken(refreshToken: string, app: GoogleApp) {
  const res = await fetch(`${env('GOOGLE_TOKEN_URL', 'https://oauth2.googleapis.com')}/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'refresh_token', refresh_token: refreshToken,
      client_id: app.id, client_secret: app.secret,
    }),
  })
  if (!res.ok) throw new Error(`The inbox sign-in was refused (${res.status}). It may need to be connected again.`)
  return (await res.json()).access_token as string
}

export async function openInbox(refreshToken: string, app: GoogleApp) {
  const token = await accessToken(refreshToken, app)
  const get = async <T,>(path: string): Promise<T> => {
    const res = await fetch(`${env('GMAIL_URL', 'https://gmail.googleapis.com')}/gmail/v1/users/me/${path}`, { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) throw new Error(`The inbox could not be read (${res.status}).`)
    return res.json()
  }
  return {
    /** Message ids since a moment, oldest first. */
    async since(from: Date) {
      const ids: string[] = []
      let page = ''
      do {
        const q = encodeURIComponent(`after:${Math.floor(from.getTime() / 1000)} -in:chats -in:drafts -in:spam -in:trash`)
        const list = await get<{ messages?: { id: string }[]; nextPageToken?: string }>(`messages?maxResults=500&q=${q}${page && `&pageToken=${page}`}`)
        ids.push(...(list.messages ?? []).map((m) => m.id))
        page = list.nextPageToken ?? ''
      } while (page)
      return ids.reverse()
    },
    async read(id: string) { return parse(await get<Raw>(`messages/${encodeURIComponent(id)}?format=full`)) },
  }
}

const decode = (data: string) => Buffer.from(data, 'base64url').toString('utf8')
function findPart(p: Part, type: string): string | null {
  if (p.mimeType === type && p.body?.data && !p.filename) return decode(p.body.data)
  for (const child of p.parts ?? []) { const hit = findPart(child, type); if (hit) return hit }
  return null
}
const fromHtml = (html: string) => html.replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<(br|\/p|\/div|\/tr)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')

/** Keeps the new part of an email and drops the older messages quoted under it. */
export function newText(text: string) {
  const lines = text.replace(/\r/g, '').split('\n')
  const cut = lines.findIndex((l, i) => /^\s*(-{2,}\s*Original Message|_{10,}\s*$)/i.test(l) || (/^\s*On .{5,}/.test(l) && /wrote:\s*$/.test(`${l} ${lines[i + 1] ?? ''}`.trim()))
    || (/^\s*From:\s/.test(l) && lines.slice(i + 1, i + 5).some((x) => /^\s*(Sent|Date):\s/.test(x))))
  return (cut > 0 ? lines.slice(0, cut) : lines).filter((l) => !/^\s*>/.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

export const addresses = (value: string) => [...value.matchAll(/[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/g)].map((m) => m[0].toLowerCase())

export function parse(raw: Raw): Mail {
  const h = (name: string) => raw.payload.headers.find((x) => x.name.toLowerCase() === name)?.value ?? ''
  const from = h('from'), auto = h('auto-submitted').toLowerCase()
  return {
    id: raw.id, at: new Date(Number(raw.internalDate)), subject: h('subject') || '(no subject)',
    from: addresses(from).at(-1) ?? '', fromName: from.replace(/<[^>]*>/, '').replace(/"/g, '').trim(),
    to: addresses(`${h('to')}, ${h('cc')}`),
    text: newText(findPart(raw.payload, 'text/plain') ?? fromHtml(findPart(raw.payload, 'text/html') ?? '')),
    automatic: (!!auto && auto !== 'no') || !!h('x-autoreply') || !!h('x-autorespond') || /^(automatic reply|auto(matic)?[- ]?reply|out of (the )?office)\b/i.test(h('subject')),
    bulk: !!h('list-unsubscribe') || !!h('list-id') || /bulk|list/i.test(h('precedence')),
  }
}
