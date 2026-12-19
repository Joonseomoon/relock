'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  onConfirm: () => void
  children: React.ReactNode
  pendingLabel?: React.ReactNode
  pending?: boolean
  duration?: number
  className?: string
  fillClassName?: string
}

export function HoldToConfirmButton({
  onConfirm,
  children,
  pendingLabel,
  pending = false,
  duration = 1000,
  className,
  fillClassName,
}: Props) {
  const [progress, setProgress] = useState(0)
  const progressRef = useRef(0)
  const holdingRef = useRef(false)
  const firedRef = useRef(false)
  const frameRef = useRef<number | null>(null)
  const lastTimeRef = useRef(0)
  const onConfirmRef = useRef(onConfirm)

  useEffect(() => {
    onConfirmRef.current = onConfirm
  }, [onConfirm])

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
  }, [])

  function tick(now: number) {
    const dt = now - lastTimeRef.current
    lastTimeRef.current = now
    // Fill over `duration` while held; drain at twice that speed once released.
    const delta = holdingRef.current ? dt / duration : -dt / (duration / 2)
    const next = Math.min(1, Math.max(0, progressRef.current + delta))
    progressRef.current = next
    setProgress(next)

    if (next >= 1) {
      frameRef.current = null
      firedRef.current = true
      onConfirmRef.current()
      return
    }
    if (next <= 0 && !holdingRef.current) {
      frameRef.current = null
      return
    }
    frameRef.current = requestAnimationFrame(tick)
  }

  function start() {
    if (pending || firedRef.current) return
    holdingRef.current = true
    if (frameRef.current === null) {
      lastTimeRef.current = performance.now()
      frameRef.current = requestAnimationFrame(tick)
    }
  }

  function release() {
    holdingRef.current = false
  }

  const isHoldKey = (key: string) => key === ' ' || key === 'Enter'

  return (
    <button
      type="button"
      disabled={pending}
      onPointerDown={(e) => { if (e.button === 0) start() }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onKeyDown={(e) => {
        if (!isHoldKey(e.key)) return
        e.preventDefault()
        if (!e.repeat) start()
      }}
      onKeyUp={(e) => { if (isHoldKey(e.key)) release() }}
      onBlur={release}
      onContextMenu={(e) => e.preventDefault()}
      className={cn('relative overflow-hidden select-none touch-none', className)}
    >
      <span
        aria-hidden
        className={cn('pointer-events-none absolute inset-0 origin-left', fillClassName)}
        style={{ transform: `scaleX(${pending ? 1 : progress})` }}
      />
      <span className="relative">{pending && pendingLabel ? pendingLabel : children}</span>
    </button>
  )
}
