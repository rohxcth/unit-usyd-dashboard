'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ConfirmButton, ErrorNote } from '@/components/ui/native'
import { send } from '@/lib/api'
import { fmtStamp } from '@/lib/org'

export interface Connection { source: 'email' | 'sheet'; label: string; connected_at: string }
const RESULT: Record<string, string> = {
  cancelled: 'The inbox was not connected. Try again when you are ready.', failed: 'Google did not complete the sign-in. Try again.',
  scope: 'Google gave a different permission from read-only, so the inbox was not connected.', account: 'That was a different account. Choose usyd@unit.org.au when Google asks.',
}

/** Where the President switches automatic sponsor updates on and off. */
export function Connections({ links, aiReady, timerReady, result }: { links: Connection[]; aiReady: boolean; timerReady: boolean; result?: string }) {
  const router = useRouter()
  const [link, setLink] = useState(''), [error, setError] = useState<string | null>(result ? RESULT[result] ?? null : null)
  const email = links.find((l) => l.source === 'email'), sheet = links.find((l) => l.source === 'sheet'), ready = aiReady && timerReady
  async function run(call: ReturnType<typeof send>) { const { error } = await call; setError(error); setLink(''); router.refresh() }
  const off = (source: string) => <ConfirmButton label="Disconnect" onConfirm={() => run(send('DELETE', '/api/connections', { source }))} />

  return (
    <Card className="max-w-3xl space-y-4 p-6">
      <div>
        <h2 className="text-base font-bold text-ink">Automatic sponsor updates</h2>
        <p className="mt-1 text-sm text-muted">Checked once a day. The inbox is read only, so nothing can be sent, changed or deleted.</p>
      </div>
      {!ready && <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">Still to add in the website settings: {[!aiReady && 'the AI account key (ANTHROPIC_API_KEY)', !timerReady && 'the timer password (CRON_SECRET)'].filter(Boolean).join(' and ')}.</p>}
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-4">
        <div className="min-w-[200px] flex-1 text-sm"><b className="block text-ink">Inbox</b><span className="text-muted">{email ? `${email.label}, connected ${fmtStamp(email.connected_at)}` : 'Not connected'}</span></div>
        {email ? off('email') : <Button type="button" disabled={!ready} onClick={() => window.location.assign('/api/connections/inbox')}>Connect inbox</Button>}
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-4">
        <div className="min-w-[200px] flex-1 text-sm"><b className="block text-ink">National sponsor list</b><span className="text-muted">{sheet ? `Connected ${fmtStamp(sheet.connected_at)}` : 'Paste a view-only sharing link to the spreadsheet'}</span></div>
        {sheet ? off('sheet') : (
          <form className="flex flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); run(send('POST', '/api/connections', { link })) }}>
            <Input aria-label="Sharing link" type="url" required placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} />
            <Button type="submit" disabled={!timerReady}>Connect</Button>
          </form>
        )}
      </div>
    </Card>
  )
}
