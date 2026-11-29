import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Clock, Mail } from 'lucide-react'

export default async function PendingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (profile?.status === 'active') redirect('/')

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl border border-[#E6EFF5] shadow-sm p-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF5D9]">
            <Clock className="h-7 w-7 text-[#FFBB38]" />
          </div>
          <h1 className="text-xl font-bold text-[#343C6A] mb-2">Request pending approval</h1>
          <p className="text-[#718EBF] text-sm leading-relaxed mb-6">
            Hi <strong>{profile?.full_name ?? user.email}</strong>, your request to join the UNIT USYD exec portal is under review.
            The core team will approve or reject your request shortly.
          </p>
          <div className="rounded-xl bg-[#E8EDFF] px-4 py-3 flex items-center gap-3">
            <Mail className="h-4 w-4 text-[#1814F3] flex-shrink-0" />
            <p className="text-xs text-[#1814F3] text-left">
              You&apos;ll receive an email at <strong>{user.email}</strong> once your request is reviewed.
            </p>
          </div>
          <form action="/auth/signout" method="post">
            <button className="mt-6 text-sm text-[#718EBF] hover:text-[#343C6A] transition-colors">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
