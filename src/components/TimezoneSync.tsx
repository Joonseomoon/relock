'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { TIMEZONE_COOKIE } from '@/lib/utils/dates'

export default function TimezoneSync() {
  const router = useRouter()

  useEffect(() => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

    const current = document.cookie
      .split('; ')
      .find((c) => c.startsWith(`${TIMEZONE_COOKIE}=`))
      ?.slice(TIMEZONE_COOKIE.length + 1)
    if (!current || decodeURIComponent(current) !== timeZone) {
      document.cookie = `${TIMEZONE_COOKIE}=${encodeURIComponent(timeZone)}; path=/; max-age=31536000; samesite=lax`
      router.refresh()
    }

    // Keep the account's timezone current so server-side jobs (e.g. data backfills) can use each user's own zone.
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session && session.user.user_metadata?.timezone !== timeZone) {
        supabase.auth.updateUser({ data: { timezone: timeZone } })
      }
    })
  }, [router])

  return null
}
