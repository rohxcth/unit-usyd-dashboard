'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ConfirmButton, ErrorNote } from '@/components/ui/native'
import { cn } from '@/lib/utils'
import { send } from '@/lib/api'
import { fmtStamp } from '@/lib/org'

type Source = 'ai' | 'google' | 'email' | 'sheet'
export interface Connection { source: Source; label: string; connected_at: string }
const RESULT: Record<string, string> = {
  cancelled: 'The inbox was not connected. Try again when you are ready.', failed: 'Google did not complete the sign-in. Check the Client secret, then try again.',
  scope: 'Google gave a different permission from read-only, so the inbox was not connected.', account: 'That was a different account. Choose usyd@unit.org.au when Google asks.',
}
const REDIRECT = 'https://unit-usyd-dashboard.vercel.app/api/connections/inbox/callback'

/** Where the President sets up automatic sponsor updates, one step at a time. */
export function Connections({ links, result }: { links: Connection[]; result?: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(result ? RESULT[result] ?? null : null), [busy, setBusy] = useState(false), [note, setNote] = useState('')
  const has = (s: Source) => links.find((l) => l.source === s)
  async function run(call: ReturnType<typeof send>, done = '') {
    setBusy(true); setNote('')
    const { error } = await call
    setBusy(false); setError(error); if (!error) setNote(done)
    router.refresh()
  }
  function save(e: React.FormEvent<HTMLFormElement>, source: Source) {
    e.preventDefault()
    run(send('POST', '/api/connections', { source, ...Object.fromEntries(new FormData(e.currentTarget)) }), 'Saved.')
  }
  const step = (n: number, source: Source, title: string, help: React.ReactNode, form: React.ReactNode) => {
    const on = has(source)
    return (
      <li className="flex gap-3 border-t border-rule pt-4">
        <span className={cn('flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold text-white', on ? 'bg-good-fill' : 'bg-navy')}>{on ? <Check className="h-4 w-4" aria-label="Done" /> : n}</span>
        <div className="min-w-0 flex-1 space-y-2 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex-1 font-semibold text-ink">{title}</h3>
            {on && <ConfirmButton label="Remove" onConfirm={() => run(send('DELETE', '/api/connections', { source }))} />}
          </div>
          {on ? <p className="text-muted">{on.label}, saved {fmtStamp(on.connected_at)}</p> : <><div className="text-muted">{help}</div>{form}</>}
        </div>
      </li>
    )
  }
  const secret = { type: 'password', required: true, autoComplete: 'off' }

  return (
    <Card className="max-w-3xl space-y-4 p-6">
      <div>
        <h2 className="text-base font-bold text-ink">Automatic sponsor updates</h2>
        <p className="mt-1 text-sm text-muted">Checks once a day, at about 6pm. The inbox is read only, so nothing can be sent, changed or deleted.</p>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <ol className="space-y-4">
        {step(1, 'ai', 'Anthropic key', 'Reads each sponsor email. Saving it sends one tiny test message.', (
          <form className="flex gap-2" onSubmit={(e) => save(e, 'ai')}><Input {...secret} name="key" aria-label="Anthropic key" placeholder="sk-ant-…" /><Button disabled={busy}>Save key</Button></form>
        ))}
        {step(2, 'google', 'Google details', <>Use this address as the redirect URI in Google: <code className="mt-1 block select-all break-all rounded-lg bg-page px-3 py-2 text-xs text-ink">{REDIRECT}</code></>, (
          <form className="space-y-2" onSubmit={(e) => save(e, 'google')}>
            <Input name="id" required autoComplete="off" aria-label="Client ID" placeholder="Client ID, ends with .apps.googleusercontent.com" />
            <div className="flex gap-2"><Input {...secret} name="secret" aria-label="Client secret" placeholder="Client secret" /><Button disabled={busy}>Save details</Button></div>
          </form>
        ))}
        {step(3, 'email', 'Inbox', 'Choose usyd@unit.org.au when Google asks. Finish steps 1 and 2 first.', (
          <form action="/api/connections/inbox"><Button disabled={!has('ai') || !has('google')}>Connect inbox</Button></form>
        ))}
        {step(4, 'sheet', 'National sponsor list', 'Paste a view-only sharing link to the spreadsheet.', (
          <form className="flex gap-2" onSubmit={(e) => save(e, 'sheet')}><Input name="link" type="url" required aria-label="Sharing link" placeholder="https://…" /><Button disabled={busy}>Save link</Button></form>
        ))}
      </ol>
      {(has('email') || has('sheet')) && (
        <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-4">
          <Button type="button" variant="secondary" disabled={busy} onClick={() => run(send('POST', '/api/connections/check', {}), 'Checked. Everything connected is working.')}>{busy ? 'Working…' : 'Check now'}</Button>
          <span role="status" className="text-sm text-good">{note}</span>
        </div>
      )}
    </Card>
  )
}
