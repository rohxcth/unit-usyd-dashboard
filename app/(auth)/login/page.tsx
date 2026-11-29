import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { LoginButton } from './login-button'
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user) redirect('/')

  const { error } = await searchParams

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] p-8">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-sm border border-[#E6EFF5] p-10 flex flex-col items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/unit-logo-black.png" alt="UNIT USYD" style={{ height: 72, width: 'auto' }} className="mb-3" />
        <p className="text-sm font-medium text-[#718EBF] mb-10 tracking-wide">Member Dashboard</p>

        {error && (
          <div className="w-full mb-6 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-600">
            {error === 'auth_callback_failed' ? 'Sign in failed. Please try again.' : error}
          </div>
        )}

        <div className="w-full">
          <LoginButton />
        </div>
      </div>
    </div>
  )
}
