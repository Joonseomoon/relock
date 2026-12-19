'use client'

import { useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { createProblemAction, updateProblemAction } from '@/lib/actions/problems'
import { PillTabs, type PillTabOption } from '@/components/ui/pill-tabs'
import type { Difficulty, Problem } from '@/types'

const primaryButtonClass = `px-3 sm:px-4 py-2.5 sm:py-2 whitespace-nowrap rounded-lg text-sm font-medium text-sky-950
  bg-sky-300 hover:bg-sky-200
  disabled:opacity-50 disabled:cursor-not-allowed
  transition-all duration-200 active:scale-[0.97] cursor-pointer
  shadow-[0_2px_12px_rgba(125,211,252,0.55)]`

function SaveButton() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={primaryButtonClass}>
      {pending ? 'Saving…' : 'Save changes'}
    </button>
  )
}

function SolvedButtons({ onSubmit }: { onSubmit: (formData: FormData, usedHint: boolean) => Promise<void> }) {
  const { pending } = useFormStatus()
  const [usedHint, setUsedHint] = useState<boolean | null>(null)

  function submitWith(hint: boolean) {
    return (formData: FormData) => {
      setUsedHint(hint)
      return onSubmit(formData, hint)
    }
  }

  return (
    <>
      <button
        type="submit"
        disabled={pending}
        formAction={submitWith(true)}
        className="px-3 sm:px-4 py-2.5 sm:py-2 whitespace-nowrap rounded-lg text-sm font-medium text-amber-700
          bg-amber-100 hover:bg-amber-200 border border-amber-200
          disabled:opacity-50 disabled:cursor-not-allowed
          transition-all duration-200 active:scale-[0.97] cursor-pointer"
      >
        {pending && usedHint === true ? 'Saving…' : 'Solved with Hint'}
      </button>
      <button
        type="submit"
        disabled={pending}
        formAction={submitWith(false)}
        className={primaryButtonClass}
      >
        {pending && usedHint === false ? 'Saving…' : 'Solved'}
      </button>
    </>
  )
}

interface Props {
  problem?: Problem
  onClose: () => void
}

const inputClass = `w-full px-3 py-2 rounded-lg text-sm text-slate-900 placeholder-slate-400
  bg-slate-50 border border-slate-200
  focus:outline-none focus:border-sky-300/80 focus:ring-2 focus:ring-sky-300/30
  transition-all duration-200`

const labelClass = 'block text-xs font-medium text-slate-500 uppercase tracking-wide mb-1.5'

export const TOPICS = [
  'Arrays & Hashing',
  'Two Pointers',
  'Stack',
  'Binary Search',
  'Sliding Window',
  'Linked List',
  'Trees',
  'Tries',
  'Backtracking',
  'Heap / Priority Queue',
  'Graphs',
  '1-D DP',
  'Intervals',
  'Greedy',
  'Advanced Graphs',
  '2-D DP',
  'Bit Manipulation',
  'Math & Geometry',
] as const

const DIFFICULTY_OPTIONS: PillTabOption<Difficulty>[] = [
  { label: 'Easy',   value: 'Easy',   indicatorClassName: 'bg-green-100 border border-green-300', activeClassName: 'text-green-700', inactiveClassName: 'text-slate-500 hover:text-green-600' },
  { label: 'Medium', value: 'Medium', indicatorClassName: 'bg-amber-100 border border-amber-300', activeClassName: 'text-amber-700', inactiveClassName: 'text-slate-500 hover:text-amber-600' },
  { label: 'Hard',   value: 'Hard',   indicatorClassName: 'bg-red-100 border border-red-300',     activeClassName: 'text-red-700',   inactiveClassName: 'text-slate-500 hover:text-red-600' },
]

export default function ProblemForm({ problem, onClose }: Props) {
  const [selectedTopics, setSelectedTopics] = useState<string[]>(problem?.topics ?? [])
  const [difficulty, setDifficulty] = useState<Difficulty>(problem?.difficulty ?? 'Medium')
  const submittingRef = useRef(false)

  function toggleTopic(topic: string) {
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    )
  }

  async function handleSubmit(formData: FormData, usedHint = false) {
    if (submittingRef.current) return
    submittingRef.current = true
    selectedTopics.forEach((t) => formData.append('topics', t))
    if (problem) {
      await updateProblemAction(problem.id, formData)
    } else {
      await createProblemAction(formData, usedHint)
    }
    onClose()
  }

  return (
    <form action={(formData) => handleSubmit(formData)} className="space-y-4 max-h-[calc(100dvh-8rem)] sm:max-h-[80vh] overflow-y-auto px-1">

      {/* Row 1: Title + Difficulty */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-4 sm:gap-3">
        <div>
          <label htmlFor="title" className={labelClass}>Title *</label>
          <input
            id="title"
            name="title"
            required
            defaultValue={problem?.title}
            placeholder="Two Sum"
            className={inputClass}
          />
        </div>
        <div>
          <span className={labelClass}>Difficulty *</span>
          <input type="hidden" name="difficulty" value={difficulty} />
          <PillTabs
            options={DIFFICULTY_OPTIONS}
            value={difficulty}
            onChange={setDifficulty}
            className="gap-1.5 p-1.5 bg-slate-50 border-slate-200"
            buttonClassName="flex-1 px-0 font-semibold border border-transparent"
          />
        </div>
      </div>

      {/* Row 2: URL */}
      <div>
        <label htmlFor="leetcode_url" className={labelClass}>LeetCode URL</label>
        <input
          id="leetcode_url"
          name="leetcode_url"
          type="url"
          defaultValue={problem?.leetcode_url ?? ''}
          placeholder="https://leetcode.com/problems/..."
          className={inputClass}
        />
      </div>

      {/* Row 4: Topics */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className={labelClass} style={{ marginBottom: 0 }}>Topics</span>
          {selectedTopics.length > 0 && (
            <span className="text-xs text-sky-500 font-medium">{selectedTopics.length} selected</span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
          {TOPICS.map((topic) => {
            const active = selectedTopics.includes(topic)
            return (
              <button
                key={topic}
                type="button"
                onClick={() => toggleTopic(topic)}
                className={`px-2.5 py-1 sm:py-0.5 rounded-full text-xs font-medium border transition-all duration-150 active:scale-[0.97] cursor-pointer whitespace-nowrap
                  ${active
                    ? 'bg-sky-100 text-sky-700 border-sky-300'
                    : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700'
                  }`}
              >
                {topic}
              </button>
            )
          })}
        </div>
      </div>

      {/* Row 5: Trick / Insight */}
      <div>
        <label htmlFor="trick_note" className={labelClass}>Trick / Insight</label>
        <textarea
          id="trick_note"
          name="trick_note"
          rows={3}
          defaultValue={problem?.trick_note ?? ''}
          placeholder="Key insight or pattern to remember…"
          className={`${inputClass} resize-y`}
        />
      </div>

      {/* Footer */}
      <div className="flex flex-wrap justify-end gap-2 pt-1 sticky bottom-0 bg-white/95 backdrop-blur-sm pb-1">
        <button
          type="button"
          onClick={onClose}
          className="px-3 sm:px-4 py-2.5 sm:py-2 whitespace-nowrap rounded-lg text-sm font-medium text-slate-600
            hover:text-slate-900 hover:bg-slate-100
            border border-slate-200
            transition-all duration-200 active:scale-[0.97] cursor-pointer"
        >
          Cancel
        </button>
        {problem ? <SaveButton /> : <SolvedButtons onSubmit={handleSubmit} />}
      </div>
    </form>
  )
}
