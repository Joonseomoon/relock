import { cookies } from 'next/headers'
import { TIMEZONE_COOKIE, dateInTimeZone, isValidTimeZone } from '@/lib/utils/dates'

// The user's local calendar date, from the timezone cookie set by TimezoneSync; falls back to UTC.
export async function getToday(): Promise<string> {
  const raw = (await cookies()).get(TIMEZONE_COOKIE)?.value
  let timeZone = 'UTC'
  if (raw) {
    try {
      const decoded = decodeURIComponent(raw)
      if (isValidTimeZone(decoded)) timeZone = decoded
    } catch {}
  }
  return dateInTimeZone(new Date(), timeZone)
}
