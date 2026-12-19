'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createProblem, updateProblem, deleteProblem } from '@/lib/db/problems'
import { insertReviewLog } from '@/lib/db/reviews'
import { getToday } from '@/lib/today'
import type { Difficulty } from '@/types'

function parseFormData(formData: FormData) {
  return {
    title: formData.get('title') as string,
    leetcode_url: (formData.get('leetcode_url') as string) || null,
    difficulty: formData.get('difficulty') as Difficulty,
    topics: (formData.getAll('topics') as string[]).filter(Boolean),
    trick_note: (formData.get('trick_note') as string) || null,
  }
}

export async function createProblemAction(formData: FormData, usedHint: boolean) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthenticated')
  const today = await getToday()
  const id = await createProblem(supabase, {
    ...parseFormData(formData),
    user_id: user.id,
    solve_count: 1,
    hint_count: usedHint ? 1 : 0,
    last_solved_at: today,
  })
  await insertReviewLog(supabase, id, user.id, usedHint, today)
  revalidatePath('/')
  revalidatePath('/problems')
}

export async function updateProblemAction(id: string, formData: FormData) {
  const supabase = await createClient()
  await updateProblem(supabase, id, parseFormData(formData))
  revalidatePath('/problems')
}

export async function deleteProblemAction(id: string) {
  const supabase = await createClient()
  await deleteProblem(supabase, id)
  revalidatePath('/problems')
}
