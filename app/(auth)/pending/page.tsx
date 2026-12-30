import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Clock, Mail } from 'lucide-react'
import { SignOutButton } from '../sign-out-button'
import { ROLE_LABELS, type UserRole } from '@/types'

export default async function PendingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (profile?.status === 'active') redirect('/')
  const inactive = profile?.status === 'inactive'

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl border border-[#E6EFF5] shadow-sm p-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF5D9]">
            <Clock className="h-7 w-7 text-[#FFBB38]" />
          </div>
          <h1 className="text-xl font-bold text-[#343C6A] mb-2">{inactive ? 'No access' : 'Request pending approval'}</h1>
          <p className="text-[#718EBF] text-sm leading-relaxed mb-6">
            {inactive ? 'Your account does not have access to the UNIT USYD exec portal. Contact the President if you think this is a mistake.' : <>
              Hi <strong>{profile?.full_name ?? user.email}</strong>, the President needs to approve your request to join the UNIT USYD exec portal.
              {profile?.requested_role && <> You asked for <strong>{ROLE_LABELS[profile.requested_role as UserRole]}</strong>. <Link href="/onboarding" className="font-medium text-[#0070A2] hover:underline">Change role</Link></>}
            </>}
          </p>
          {!inactive && <div className="rounded-xl bg-[#E8F4FB] px-4 py-3 flex items-center gap-3">
            <Mail className="h-4 w-4 text-[#0070A2] flex-shrink-0" />
            <p className="text-xs text-[#0070A2] text-left">
              You&apos;ll receive an email at <strong>{user.email}</strong> once your request is reviewed.
            </p>
          </div>}
          <SignOutButton />
        </div>
      </div>
    </div>
  )
}
