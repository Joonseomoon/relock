import type { SupabaseClient } from '@supabase/supabase-js'
import type { ReviewLog } from '@/types'

export async function insertReviewLog(
  supabase: SupabaseClient,
  problemId: string,
  userId: string,
  usedHint: boolean,
  reviewedAt: string
): Promise<string> {
  const { data, error } = await supabase
    .from('review_logs')
    .insert({ problem_id: problemId, user_id: userId, used_hint: usedHint, reviewed_at: reviewedAt })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

export async function deleteReviewLog(supabase: SupabaseClient, logId: string, problemId: string) {
  const { error, count } = await supabase
    .from('review_logs')
    .delete({ count: 'exact' })
    .eq('id', logId)
    .eq('problem_id', problemId)
  if (error) throw error
  // RLS silently filters out rows it won't let us delete, so zero rows means the undo did not happen.
  if (count === 0) throw new Error('Review log was not deleted')
}

export async function getLatestReviewDate(supabase: SupabaseClient, problemId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('review_logs')
    .select('reviewed_at')
    .eq('problem_id', problemId)
    .order('reviewed_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data?.reviewed_at ?? null
}

export async function getReviewLogs(supabase: SupabaseClient): Promise<ReviewLog[]> {
  const { data, error } = await supabase
    .from('review_logs')
    .select('*')
    .order('reviewed_at', { ascending: false })

  if (error) throw error
  return data as ReviewLog[]
}
