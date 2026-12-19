'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { decrementSolveCount, incrementSolveCount } from '@/lib/db/problems'
import { deleteReviewLog, getLatestReviewDate, insertReviewLog } from '@/lib/db/reviews'
import { getToday } from '@/lib/today'

export async function markAsReviewed(problemId: string, usedHint: boolean) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthenticated')
  const today = await getToday()
  const previousLastSolvedAt = await incrementSolveCount(supabase, problemId, usedHint, today)
  const logId = await insertReviewLog(supabase, problemId, user.id, usedHint, today)
  revalidatePath('/')
  revalidatePath('/problems')
  return { logId, previousLastSolvedAt }
}

export async function undoReview(
  problemId: string,
  logId: string,
  usedHint: boolean,
  previousLastSolvedAt: string | null
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthenticated')
  await deleteReviewLog(supabase, logId, problemId)
  // Take the later of the newest remaining log and the pre-review date, so undoing an older review never rolls back a newer one.
  const latestLog = await getLatestReviewDate(supabase, problemId)
  const lastSolvedAt = [latestLog, previousLastSolvedAt]
    .filter((d): d is string => d !== null)
    .sort()
    .at(-1) ?? null
  await decrementSolveCount(supabase, problemId, usedHint, lastSolvedAt)
  revalidatePath('/')
  revalidatePath('/problems')
}
