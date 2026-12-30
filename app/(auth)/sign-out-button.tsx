'use client'
import { createClient } from '@/lib/supabase/client'

export function SignOutButton() {
  return (
    <button type="button" className="mt-6 text-sm text-muted hover:text-ink"
      onClick={async () => { await createClient().auth.signOut(); window.location.href = '/login' }}>Sign out</button>
  )
}
