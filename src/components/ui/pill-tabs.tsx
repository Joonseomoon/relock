'use client'

import { useLayoutEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

const EASE = 'cubic-bezier(0.3, 0, 0, 1)'
const LEAD_MS = 180
const TRAIL_MS = 300
const TRAIL_DELAY_MS = 40
const COLOR_TRANSITION = `background-color 250ms ${EASE}, border-color 250ms ${EASE}, box-shadow 250ms ${EASE}`

export interface PillTabOption<T extends string> {
  label: string
  value: T
  indicatorClassName?: string
  activeClassName?: string
  inactiveClassName?: string
}

interface Props<T extends string> {
  options: PillTabOption<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
  buttonClassName?: string
  indicatorClassName?: string
}

function placeIndicator(
  container: HTMLElement,
  indicator: HTMLElement,
  button: HTMLElement,
  fromIndex: number | null,
  toIndex: number
) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (fromIndex === null || fromIndex === toIndex || reduceMotion) {
    indicator.style.transition = 'none'
  } else {
    // The edge facing the direction of travel leads; the opposite edge trails behind, so the pill stretches then settles.
    const lead = `${LEAD_MS}ms ${EASE}`
    const trail = `${TRAIL_MS}ms ${EASE} ${TRAIL_DELAY_MS}ms`
    const edges = toIndex > fromIndex
      ? `right ${lead}, left ${trail}`
      : `left ${lead}, right ${trail}`
    indicator.style.transition = `${edges}, ${COLOR_TRANSITION}`
  }
  indicator.style.top = `${button.offsetTop}px`
  indicator.style.height = `${button.offsetHeight}px`
  indicator.style.left = `${button.offsetLeft}px`
  indicator.style.right = `${container.clientWidth - button.offsetLeft - button.offsetWidth}px`
  indicator.style.opacity = '1'
}

export function PillTabs<T extends string>({
  options,
  value,
  onChange,
  className,
  buttonClassName,
  indicatorClassName = 'bg-white shadow-sm',
}: Props<T>) {
  const containerRef = useRef<HTMLDivElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])
  const currentIndexRef = useRef<number | null>(null)
  const animateNextRef = useRef(false)

  const activeOption = options.find((o) => o.value === value)

  useLayoutEffect(() => {
    const container = containerRef.current
    const indicator = indicatorRef.current
    const index = options.findIndex((o) => o.value === value)
    const button = buttonRefs.current[index]
    if (!container || !indicator || !button) return

    const from = animateNextRef.current ? currentIndexRef.current : null
    animateNextRef.current = false
    currentIndexRef.current = index
    placeIndicator(container, indicator, button, from, index)
  }, [value, options])

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver(() => {
      const index = currentIndexRef.current
      const indicator = indicatorRef.current
      const button = index !== null ? buttonRefs.current[index] : null
      if (index !== null && indicator && button) placeIndicator(container, indicator, button, null, index)
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={containerRef}
      className={cn('relative flex gap-1 p-1 rounded-lg bg-black/[0.04] border border-black/[0.06]', className)}
    >
      <span
        ref={indicatorRef}
        aria-hidden
        className={cn(
          'pointer-events-none absolute rounded-md opacity-0',
          activeOption?.indicatorClassName ?? indicatorClassName
        )}
      />
      {options.map((option, i) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            ref={(el) => { buttonRefs.current[i] = el }}
            type="button"
            aria-pressed={active}
            onClick={() => {
              if (active) return
              animateNextRef.current = true
              onChange(option.value)
            }}
            className={cn(
              'relative px-3 py-1.5 text-xs font-medium rounded-md transition-[color,transform] duration-200 active:scale-[0.97] cursor-pointer',
              buttonClassName,
              active
                ? option.activeClassName ?? 'text-slate-900'
                : option.inactiveClassName ?? 'text-slate-500 hover:text-slate-800'
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
