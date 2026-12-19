'use client'

import type { Problem } from '@/types'

interface Props {
  problem: Problem
  difficultyClassName: string
  flashClassName: string
  activeTopics: string[]
  hideTopics: boolean
  hideTrickNotes: boolean
  onToggleTopic: (topic: string) => void
  actions: React.ReactNode
}

export default function ProblemCard({
  problem,
  difficultyClassName,
  flashClassName,
  activeTopics,
  hideTopics,
  hideTrickNotes,
  onToggleTopic,
  actions,
}: Props) {
  return (
    <li className={`flex flex-col gap-3 rounded-xl border border-slate-200/70 p-4 shadow-sm transition-colors ${flashClassName}`}>
      <div className="flex items-start justify-between gap-3">
        {problem.leetcode_url ? (
          <a
            href={problem.leetcode_url}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 break-words font-medium text-slate-800 hover:text-sky-500 transition-colors"
          >
            {problem.title}
          </a>
        ) : (
          <span className="min-w-0 break-words font-medium text-slate-800">{problem.title}</span>
        )}
        <span className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${difficultyClassName}`}>
          {problem.difficulty}
        </span>
      </div>

      {!hideTopics && problem.topics.length > 0 && (
        <div className="flex gap-1.5 flex-wrap">
          {problem.topics.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onToggleTopic(t)}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors cursor-pointer
                ${activeTopics.includes(t)
                  ? 'bg-sky-100 text-sky-700 border-sky-300'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {!hideTrickNotes && problem.trick_note && (
        <p className="text-[13px] leading-relaxed text-slate-500 break-words">{problem.trick_note}</p>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-slate-100 pt-3">
        <div className="text-xs text-slate-400">
          <p>
            <span className="font-medium text-slate-700">{problem.solve_count}</span> solve{problem.solve_count !== 1 ? 's' : ''}
            {problem.hint_count > 0 && (
              <span className="text-amber-600"> · {problem.hint_count} hint{problem.hint_count !== 1 ? 's' : ''}</span>
            )}
          </p>
          <p className="mt-0.5">{problem.last_solved_at ?? 'No review date'}</p>
        </div>
        {actions}
      </div>
    </li>
  )
}
