import type { ReviewLog } from '@/types'
import { shiftDate } from '@/lib/utils/dates'

export function getTodayReviewCount(reviewLogs: ReviewLog[], today: string): number {
  return reviewLogs.filter((log) => log.reviewed_at === today).length
}

export function calculateStreak(reviewLogs: ReviewLog[], today: string): number {
  if (reviewLogs.length === 0) return 0

  // Dates after `today` can exist after travelling west; they shouldn't break the streak.
  const reviewedDates = Array.from(
    new Set(reviewLogs.map((log) => log.reviewed_at).filter((d) => d <= today))
  ).sort((a, b) => b.localeCompare(a))

  // Streak must include today or yesterday to be active
  if (reviewedDates.length === 0) return 0
  if (reviewedDates[0] !== today && reviewedDates[0] !== shiftDate(today, -1)) return 0

  let streak = 0
  let expected = reviewedDates[0]
  for (const date of reviewedDates) {
    if (date !== expected) break
    streak++
    expected = shiftDate(expected, -1)
  }

  return streak
}
