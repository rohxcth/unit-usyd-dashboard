'use client'
import { createClient } from '@/lib/supabase/client'

export function SignOutButton() {
  return (
    <button type="button" className="mt-6 text-sm text-[#5B76A6] hover:text-[#343C6A]"
      onClick={async () => { await createClient().auth.signOut(); window.location.href = '/login' }}>Sign out</button>
  )
}
