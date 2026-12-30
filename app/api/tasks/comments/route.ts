import { NextResponse } from 'next/server'
import { fail, result, withUser } from '@/lib/route'

export async function GET(request: Request) {
  const taskId = new URL(request.url).searchParams.get('taskId')
  if (!taskId) return fail('Missing taskId')
  return withUser(async ({ supabase }) => {
    const { data, error } = await supabase.from('task_comments').select('id,task_id,author_id,body,created_at').eq('task_id', taskId).order('created_at')
    return error ? fail(error.message) : NextResponse.json({ data })
  })
}

export async function POST(request: Request) {
  const { taskId, body } = await request.json()
  if (!taskId || !body?.trim()) return fail('Write an update first')
  return withUser(async ({ supabase, userId }) =>
    result(await supabase.from('task_comments').insert({ task_id: taskId, author_id: userId, body: body.trim() }).select('id')))
}
