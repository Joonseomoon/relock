'use client'

import { useRef, useState, useSyncExternalStore, useTransition, useMemo } from 'react'
import { toast } from 'sonner'

const localStorageListeners = new Map<string, Set<() => void>>()

function subscribeToLocalStorage(key: string, callback: () => void) {
  if (!localStorageListeners.has(key)) localStorageListeners.set(key, new Set())
  const set = localStorageListeners.get(key)!
  set.add(callback)
  return () => set.delete(callback)
}

// Reuse the parsed value while the raw string is unchanged so useSyncExternalStore sees a stable reference for arrays.
const snapshotCache = new Map<string, { raw: string; value: unknown }>()

function readLocalStorage<T>(key: string, initial: T): T {
  try {
    const stored = localStorage.getItem(key)
    if (stored !== null) {
      const cached = snapshotCache.get(key)
      if (cached?.raw === stored) return cached.value as T
      const value = JSON.parse(stored) as T
      snapshotCache.set(key, { raw: stored, value })
      return value
    }
  } catch {}
  return initial
}

function useLocalStorage<T>(key: string, initial: T) {
  const value = useSyncExternalStore(
    (callback) => subscribeToLocalStorage(key, callback),
    () => readLocalStorage(key, initial),
    () => initial
  )

  function set(next: T | ((prev: T) => T)) {
    const resolved = typeof next === 'function' ? (next as (p: T) => T)(readLocalStorage(key, initial)) : next
    try { localStorage.setItem(key, JSON.stringify(resolved)) } catch {}
    localStorageListeners.get(key)?.forEach((cb) => cb())
  }

  return [value, set] as const
}
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select'
import { HoldToConfirmButton } from '@/components/ui/hold-to-confirm-button'
import { PillTabs } from '@/components/ui/pill-tabs'
import ProblemForm from './ProblemForm'
import { deleteProblemAction } from '@/lib/actions/problems'
import { markAsReviewed, undoReview } from '@/lib/actions/reviews'
import ProblemCard from './ProblemCard'
import ProblemRowActions from './ProblemRowActions'
import type { Difficulty, Problem } from '@/types'

const PAGE_SIZE = 20

const difficultyStyles: Record<string, string> = {
  Easy: 'bg-green-100 text-green-700 border border-green-200',
  Medium: 'bg-amber-100 text-amber-700 border border-amber-200',
  Hard: 'bg-red-100 text-red-700 border border-red-200',
}

const DIFFICULTY_FILTERS: { label: string; value: Difficulty | 'All' }[] = [
  { label: 'All', value: 'All' },
  { label: 'Easy', value: 'Easy' },
  { label: 'Medium', value: 'Medium' },
  { label: 'Hard', value: 'Hard' },
]

type SortKey =
  | 'title_asc'
  | 'title_desc'
  | 'difficulty_asc'
  | 'difficulty_desc'
  | 'solves_desc'
  | 'solves_asc'
  | 'reviewed_desc'
  | 'reviewed_asc'

const SORT_OPTIONS: { label: string; value: SortKey }[] = [
  { label: 'Title A→Z', value: 'title_asc' },
  { label: 'Title Z→A', value: 'title_desc' },
  { label: 'Difficulty Easy→Hard', value: 'difficulty_asc' },
  { label: 'Difficulty Hard→Easy', value: 'difficulty_desc' },
  { label: 'Most Solves', value: 'solves_desc' },
  { label: 'Least Solves', value: 'solves_asc' },
  { label: 'Recently Reviewed', value: 'reviewed_desc' },
  { label: 'Least Recently Reviewed', value: 'reviewed_asc' },
]

const DIFFICULTY_ORDER: Record<Difficulty, number> = { Easy: 0, Medium: 1, Hard: 2 }

const NO_TOPICS: string[] = []

const ALL_TOPICS = '__all__'

function sortProblems(problems: Problem[], key: SortKey): Problem[] {
  return [...problems].sort((a, b) => {
    switch (key) {
      case 'title_asc': return a.title.localeCompare(b.title)
      case 'title_desc': return b.title.localeCompare(a.title)
      case 'difficulty_asc': return DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty]
      case 'difficulty_desc': return DIFFICULTY_ORDER[b.difficulty] - DIFFICULTY_ORDER[a.difficulty]
      case 'solves_desc': return b.solve_count - a.solve_count
      case 'solves_asc': return a.solve_count - b.solve_count
      case 'reviewed_desc': return (b.last_solved_at ?? '').localeCompare(a.last_solved_at ?? '')
      case 'reviewed_asc': return (a.last_solved_at ?? '').localeCompare(b.last_solved_at ?? '')
    }
  })
}

export default function ProblemTable({ problems }: { problems: Problem[] }) {
  const [diffFilter, setDiffFilter] = useLocalStorage<Difficulty | 'All'>('relock:diff', 'All')
  const [topicFilter, setTopicFilter] = useLocalStorage<string[]>('relock:topics', NO_TOPICS)
  // Search query is intentionally NOT persisted — it resets on reload and page navigation.
  const [titleQuery, setTitleQuery] = useState('')
  const [sortKey, setSortKey] = useLocalStorage<SortKey>('relock:sort', 'title_asc')
  const [hideTopics, setHideTopics] = useLocalStorage<boolean>('relock:hideTopics', false)
  const [hideTrickNotes, setHideTrickNotes] = useLocalStorage<boolean>('relock:hideTrickNotes', false)
  const [page, setPage] = useState(1)
  // Targets persist after close so dialog content stays rendered through the exit animation.
  const [editTarget, setEditTarget] = useState<Problem | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Problem | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [isDeleting, startTransition] = useTransition()
  const [reviewing, setReviewing] = useState<{ id: string; usedHint: boolean } | null>(null)
  const [flash, setFlash] = useState<{ id: string; usedHint: boolean; phase: 'on' | 'off' } | null>(null)
  const flashTimers = useRef<ReturnType<typeof setTimeout>[]>([])
  const [, startReviewTransition] = useTransition()

  const allTopics = useMemo(() => {
    const set = new Set<string>()
    problems.forEach((p) => p.topics.forEach((t) => set.add(t)))
    return Array.from(set).sort()
  }, [problems])

  const processed = useMemo(() => {
    let result = problems
    if (diffFilter !== 'All') result = result.filter((p) => p.difficulty === diffFilter)
    if (topicFilter.length > 0) result = result.filter((p) => topicFilter.some((t) => p.topics.includes(t)))
    if (titleQuery.trim()) {
      const q = titleQuery.trim().toLowerCase()
      result = result.filter((p) =>
        p.title.toLowerCase().includes(q) ||
        p.trick_note?.toLowerCase().includes(q)
      )
    }
    return sortProblems(result, sortKey)
  }, [problems, diffFilter, topicFilter, titleQuery, sortKey])

  const totalPages = Math.max(1, Math.ceil(processed.length / PAGE_SIZE))
  const paginated = processed.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function applyFilter(diff: Difficulty | 'All') {
    setDiffFilter(diff)
    setPage(1)
  }

  function applyTopicFilter(topics: string[]) {
    setTopicFilter(topics)
    setPage(1)
  }

  // "All Topics" is a sentinel item: checked when nothing is selected, and picking it clears the selection.
  function handleTopicSelect(next: string[]) {
    if (topicFilter.length > 0 && next.includes(ALL_TOPICS)) applyTopicFilter([])
    else applyTopicFilter(next.filter((t) => t !== ALL_TOPICS))
  }

  function toggleTopic(topic: string) {
    applyTopicFilter(
      topicFilter.includes(topic) ? topicFilter.filter((t) => t !== topic) : [...topicFilter, topic]
    )
  }

  function applyTitleQuery(query: string) {
    setTitleQuery(query)
    setPage(1)
  }

  function applySort(key: SortKey) {
    setSortKey(key)
    setPage(1)
  }

  // 'on' tints the row quickly; 'off' removes the tint with a slower transition so it fades out.
  function flashRow(id: string, usedHint: boolean) {
    flashTimers.current.forEach(clearTimeout)
    setFlash({ id, usedHint, phase: 'on' })
    flashTimers.current = [
      setTimeout(() => setFlash({ id, usedHint, phase: 'off' }), 600),
      setTimeout(() => setFlash(null), 1300),
    ]
  }

  function quickReview(problem: Problem, usedHint: boolean) {
    if (reviewing) return
    setReviewing({ id: problem.id, usedHint })
    startReviewTransition(async () => {
      try {
        const { logId, previousLastSolvedAt } = await markAsReviewed(problem.id, usedHint)
        flashRow(problem.id, usedHint)
        const solves = problem.solve_count + 1
        toast(`Logged review · ${problem.title}`, {
          description: `${solves} solve${solves !== 1 ? 's' : ''}${usedHint ? ' · used a hint' : ''}`,
          action: {
            label: 'Undo',
            onClick: async () => {
              try {
                await undoReview(problem.id, logId, usedHint, previousLastSolvedAt)
                toast(`Review undone · ${problem.title}`)
              } catch {
                toast.error('Couldn’t undo that review')
              }
            },
          },
        })
      } catch {
        toast.error(`Couldn’t log review for ${problem.title}`)
      } finally {
        setReviewing(null)
      }
    })
  }

  function confirmDelete() {
    if (!deleteTarget) return
    const id = deleteTarget.id
    startTransition(async () => {
      await deleteProblemAction(id)
      setDeleteOpen(false)
    })
  }

  function goToPage(next: number) {
    setPage(next)
    window.scrollTo({ top: 0 })
  }

  function renderActions(problem: Problem) {
    return (
      <ProblemRowActions
        title={problem.title}
        pending={reviewing?.id === problem.id ? (reviewing.usedHint ? 'hint' : 'plain') : null}
        disabled={reviewing !== null}
        onReview={(usedHint) => quickReview(problem, usedHint)}
        onEdit={() => { setEditTarget(problem); setEditOpen(true) }}
        onDelete={() => { setDeleteTarget(problem); setDeleteOpen(true) }}
      />
    )
  }

  function flashClass(id: string, restingClass: string) {
    if (flash?.id !== id) return `duration-150 ${restingClass}`
    if (flash.phase === 'off') return `duration-700 ${restingClass}`
    return `duration-150 ${flash.usedHint ? 'bg-amber-50' : 'bg-green-50'}`
  }

  return (
    <div className="space-y-3">
      {/* Unified toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Difficulty pills */}
        <PillTabs
          options={DIFFICULTY_FILTERS}
          value={diffFilter}
          onChange={applyFilter}
          className="w-full sm:w-auto"
          buttonClassName="flex-1 sm:flex-none py-2 sm:py-1.5"
        />

        {/* Divider */}
        <div className="hidden lg:block h-5 w-px bg-slate-200 shrink-0" />

        {/* Topic filter */}
        <div className="flex w-[calc(50%-4px)] sm:w-auto items-center gap-1.5">
          <span className="hidden sm:inline text-[11px] font-medium text-slate-400 uppercase tracking-wide">Topic</span>
          <Select
            multiple
            value={topicFilter.length > 0 ? topicFilter : [ALL_TOPICS]}
            onValueChange={handleTopicSelect}
          >
            <SelectTrigger aria-label="Filter by topic" className="w-full min-w-0 sm:w-44 py-2 sm:py-1.5">
              <SelectValue>
                {(value: string[]) =>
                  value.includes(ALL_TOPICS) ? 'All Topics' : value.length === 1 ? value[0] : `${value.length} topics`
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_TOPICS} indicator="checkbox">All Topics</SelectItem>
              <SelectSeparator />
              {allTopics.map((t) => (
                <SelectItem key={t} value={t} indicator="checkbox">{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Sort */}
        <div className="flex w-[calc(50%-4px)] sm:w-auto items-center gap-1.5">
          <span className="hidden sm:inline text-[11px] font-medium text-slate-400 uppercase tracking-wide">Sort</span>
          <Select items={SORT_OPTIONS} value={sortKey} onValueChange={(v) => v && applySort(v)}>
            <SelectTrigger aria-label="Sort problems" className="w-full min-w-0 sm:w-44 py-2 sm:py-1.5">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map(({ label, value }) => (
                <SelectItem key={value} value={value}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Spacer */}
        <div className="hidden lg:block flex-1" />

        {/* Result count */}
        <span className="mr-auto lg:mr-0 text-xs text-slate-400">
          {processed.length} result{processed.length !== 1 ? 's' : ''}
        </span>

        {/* Divider */}
        <div className="hidden lg:block h-5 w-px bg-slate-200 shrink-0" />

        {/* Toggle: topics */}
        <button
          onClick={() => setHideTopics((v) => !v)}
          title={hideTopics ? 'Show topics' : 'Hide topics'}
          aria-label={hideTopics ? 'Show topics' : 'Hide topics'}
          className={`p-2.5 sm:p-1.5 rounded-lg border transition-all duration-200 active:scale-[0.97] cursor-pointer
            ${hideTopics
              ? 'border-slate-200 text-slate-300 bg-slate-50'
              : 'border-slate-200 text-slate-500 hover:text-slate-700 hover:bg-slate-50 bg-white/80'
            }`}
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 6h.008v.008H6V6z" />
          </svg>
        </button>

        {/* Toggle: trick notes */}
        <button
          onClick={() => setHideTrickNotes((v) => !v)}
          title={hideTrickNotes ? 'Show trick notes' : 'Hide trick notes'}
          aria-label={hideTrickNotes ? 'Show trick notes' : 'Hide trick notes'}
          className={`p-2.5 sm:p-1.5 rounded-lg border transition-all duration-200 active:scale-[0.97] cursor-pointer
            ${hideTrickNotes
              ? 'border-slate-200 text-slate-300 bg-slate-50'
              : 'border-slate-200 text-slate-500 hover:text-slate-700 hover:bg-slate-50 bg-white/80'
            }`}
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
          </svg>
        </button>

        {/* Add Problem */}
        <button
          onClick={() => setAddOpen(true)}
          className="px-3.5 py-2.5 sm:py-1.5 rounded-lg text-xs font-medium text-sky-950
            bg-sky-300 hover:bg-sky-200
            transition-all duration-200 active:scale-[0.97] cursor-pointer
            shadow-[0_2px_12px_rgba(125,211,252,0.55)]
            flex items-center gap-1.5"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Add Problem
        </button>
      </div>

      {/* Search + Pagination */}
      <div className="flex items-center justify-between gap-2">
        {/* Title search */}
        <input
          type="text"
          value={titleQuery}
          onChange={(e) => applyTitleQuery(e.target.value)}
          placeholder="Search by title or trick note…"
          className="min-w-0 flex-1 text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white/80 text-slate-700
            placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-200
            transition-all duration-200 ease-out"
        />

        {totalPages > 1 && (
          <div className="hidden lg:flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 text-slate-500
                hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200 active:scale-[0.97] cursor-pointer"
            >
              ← Prev
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2)
              .reduce<(number | '…')[]>((acc, p, idx, arr) => {
                if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push('…')
                acc.push(p)
                return acc
              }, [])
              .map((item, i) =>
                item === '…' ? (
                  <span key={`ellipsis-${i}`} className="px-1.5 text-xs text-slate-300">…</span>
                ) : (
                  <button
                    key={item}
                    onClick={() => setPage(item as number)}
                    className={`w-7 h-7 rounded-lg text-xs font-medium transition-all duration-200 active:scale-[0.97] cursor-pointer
                      ${page === item
                        ? 'bg-sky-300 text-sky-950 shadow-sm'
                        : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                      }`}
                  >
                    {item}
                  </button>
                )
              )}

            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 text-slate-500
                hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200 active:scale-[0.97] cursor-pointer"
            >
              Next →
            </button>

            <span className="ml-2 text-xs text-slate-400">page {page} of {totalPages}</span>
          </div>
        )}
      </div>

      {/* Cards (below lg) */}
      <div className="lg:hidden space-y-3">
        {paginated.length === 0 ? (
          <p className="glass-strong rounded-xl px-4 py-12 text-center text-sm text-slate-400">
            {problems.length === 0 ? 'No problems yet — add your first one' : 'No problems match this filter'}
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {paginated.map((problem) => (
              <ProblemCard
                key={problem.id}
                problem={problem}
                difficultyClassName={difficultyStyles[problem.difficulty]}
                flashClassName={flashClass(problem.id, 'bg-white/85')}
                activeTopics={topicFilter}
                hideTopics={hideTopics}
                hideTrickNotes={hideTrickNotes}
                onToggleTopic={toggleTopic}
                actions={renderActions(problem)}
              />
            ))}
          </ul>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <button
              onClick={() => goToPage(page - 1)}
              disabled={page === 1}
              className="px-4 py-2.5 rounded-lg text-xs font-medium border border-slate-200 bg-white/80 text-slate-600 disabled:opacity-30"
            >
              ← Prev
            </button>
            <span className="text-xs text-slate-400">Page {page} of {totalPages}</span>
            <button
              onClick={() => goToPage(page + 1)}
              disabled={page === totalPages}
              className="px-4 py-2.5 rounded-lg text-xs font-medium border border-slate-200 bg-white/80 text-slate-600 disabled:opacity-30"
            >
              Next →
            </button>
          </div>
        )}
      </div>

      {/* Table (lg and up) */}
      <div className="hidden lg:block glass-strong rounded-xl overflow-hidden">
        <div>
          <table className="w-full table-fixed text-sm">
            <colgroup>
              <col />
              <col className="w-[84px]" />
              {!hideTopics && <col className="w-[15%]" />}
              {!hideTrickNotes && <col />}
              <col className="w-[88px]" />
              <col className="w-[108px]" />
              <col className="w-[212px]" />
            </colgroup>
            <thead>
              <tr className="border-b border-slate-200/60">
                <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Title</th>
                <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Difficulty</th>
                {!hideTopics && (
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Topics</th>
                )}
                {!hideTrickNotes && (
                  <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Trick Note</th>
                )}
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Solves</th>
                <th className="px-4 py-2.5 text-left text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Last Reviewed</th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold text-slate-400 uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-16 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <svg className="w-8 h-8 text-slate-200" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
                      </svg>
                      <span className="text-sm text-slate-400">
                        {problems.length === 0 ? 'No problems yet — add your first one' : 'No problems match this filter'}
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                paginated.map((problem, i) => (
                  <tr
                    key={problem.id}
                    className={`group transition-colors
                      ${flash?.id === problem.id
                        ? flash.phase === 'on'
                          ? `duration-150 ${flash.usedHint ? 'bg-amber-50' : 'bg-green-50'}`
                          : 'duration-700'
                        : 'duration-150 hover:bg-slate-50/70'}
                      ${i < paginated.length - 1 ? 'border-b border-slate-100/80' : ''}`}
                  >
                    <td className="px-4 py-3 break-words">
                      {problem.leetcode_url ? (
                        <a
                          href={problem.leetcode_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-slate-800 hover:text-sky-500 transition-colors cursor-pointer"
                        >
                          {problem.title}
                        </a>
                      ) : (
                        <span className="font-medium text-slate-800">{problem.title}</span>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${difficultyStyles[problem.difficulty]}`}>
                        {problem.difficulty}
                      </span>
                    </td>

                    {!hideTopics && (
                      <td className="px-4 py-3">
                        <div className="flex gap-1 flex-wrap">
                          {problem.topics.map((t) => (
                            <button
                              key={t}
                              onClick={() => toggleTopic(t)}
                              className={`text-xs px-2 py-0.5 rounded-full border whitespace-nowrap transition-all duration-150 active:scale-[0.97] cursor-pointer
                                ${topicFilter.includes(t)
                                  ? 'bg-sky-100 text-sky-700 border-sky-300'
                                  : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-sky-50 hover:text-sky-600 hover:border-sky-200'
                                }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </td>
                    )}

                    {!hideTrickNotes && (
                      <td className="px-4 py-3">
                        <span className="text-xs text-slate-500 leading-relaxed whitespace-normal break-words">
                          {problem.trick_note ?? <span className="text-slate-300">—</span>}
                        </span>
                      </td>
                    )}

                    <td className="px-4 py-3 text-right">
                      <span className="text-sm font-medium text-slate-700">{problem.solve_count}</span>
                      {problem.hint_count > 0 && (
                        <span
                          title={`Reviewed with a hint ${problem.hint_count} time${problem.hint_count !== 1 ? 's' : ''}`}
                          className="ml-1.5 text-[11px] font-medium text-amber-600"
                        >
                          ({problem.hint_count} hint{problem.hint_count !== 1 ? 's' : ''})
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-xs text-slate-400">
                        {problem.last_solved_at ?? '—'}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      {renderActions(problem)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-2xl lg:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Add Problem</DialogTitle>
          </DialogHeader>
          <ProblemForm onClose={() => setAddOpen(false)} />
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-2xl lg:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Edit Problem</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <ProblemForm key={editTarget.id} problem={editTarget} onClose={() => setEditOpen(false)} />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={deleteOpen} onOpenChange={(open) => !isDeleting && setDeleteOpen(open)}>
        <DialogContent showCloseButton={false} className="sm:max-w-md">
          <div className="flex gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 ring-1 ring-red-100">
              <svg className="h-[18px] w-[18px] text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>
            <DialogHeader className="pt-0.5">
              <DialogTitle>Delete problem?</DialogTitle>
              <DialogDescription>
                {deleteTarget && (
                  <>
                    <span className="font-medium text-slate-700">{deleteTarget.title}</span> and its review history
                    {' '}({deleteTarget.solve_count} solve{deleteTarget.solve_count !== 1 ? 's' : ''}
                    {deleteTarget.hint_count > 0 && `, ${deleteTarget.hint_count} hint${deleteTarget.hint_count !== 1 ? 's' : ''}`})
                    {' '}will be permanently deleted. This can&apos;t be undone.
                  </>
                )}
              </DialogDescription>
            </DialogHeader>
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              disabled={isDeleting}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600
                hover:text-slate-900 hover:bg-slate-100
                border border-slate-200
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-all duration-200 active:scale-[0.97] cursor-pointer"
            >
              Cancel
            </button>
            <HoldToConfirmButton
              onConfirm={confirmDelete}
              pending={isDeleting}
              pendingLabel="Deleting…"
              className="min-w-[132px] px-4 py-2 rounded-lg text-sm font-medium text-white
                bg-red-600 hover:bg-red-600/90
                outline-none focus-visible:ring-2 focus-visible:ring-red-300 focus-visible:ring-offset-2
                disabled:cursor-not-allowed transition-colors duration-200 cursor-pointer"
              fillClassName="bg-red-800"
            >
              Hold to delete
            </HoldToConfirmButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
