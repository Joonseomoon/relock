'use client'

import { Menu } from '@base-ui/react/menu'
import { CheckIcon, LightbulbIcon, Loader2Icon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  title: string
  pending: 'plain' | 'hint' | null
  disabled: boolean
  onReview: (usedHint: boolean) => void
  onEdit: () => void
  onDelete: () => void
}

const segmentClass = `flex items-center gap-1 px-3 py-2 text-xs lg:px-2 lg:py-1 lg:text-[11px] font-medium text-slate-500
  transition-colors duration-150 cursor-pointer outline-none
  focus-visible:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50`

const menuItemClass = `flex items-center gap-2 px-2 py-2.5 lg:py-1.5 rounded-md text-xs cursor-pointer select-none outline-none
  transition-colors duration-100`

export default function ProblemRowActions({ title, pending, disabled, onReview, onEdit, onDelete }: Props) {
  return (
    <div className="flex items-center justify-end gap-1.5">
      <div className="inline-flex items-stretch rounded-lg border border-slate-200 bg-white/80 overflow-hidden divide-x divide-slate-200">
        <button
          type="button"
          onClick={() => onReview(false)}
          disabled={disabled}
          title="Log a review where you solved it on your own"
          aria-label={`Mark ${title} as reviewed`}
          className={cn(segmentClass, 'hover:bg-green-50 hover:text-green-700')}
        >
          {pending === 'plain'
            ? <Loader2Icon className="h-3 w-3 animate-spin" />
            : <CheckIcon className="h-3 w-3" strokeWidth={2.5} />}
          Reviewed
        </button>
        <button
          type="button"
          onClick={() => onReview(true)}
          disabled={disabled}
          title="Log a review where you needed a hint"
          aria-label={`Mark ${title} as reviewed with a hint`}
          className={cn(segmentClass, 'hover:bg-amber-50 hover:text-amber-700')}
        >
          {pending === 'hint'
            ? <Loader2Icon className="h-3 w-3 animate-spin" />
            : <LightbulbIcon className="h-3 w-3" strokeWidth={2.25} />}
          Hint
        </button>
      </div>

      <Menu.Root>
        <Menu.Trigger
          aria-label={`More actions for ${title}`}
          className="flex h-9 w-9 lg:h-[26px] lg:w-[26px] items-center justify-center rounded-lg text-slate-400 outline-none cursor-pointer
            transition-colors duration-150 hover:bg-slate-100 hover:text-slate-700
            focus-visible:ring-2 focus-visible:ring-sky-200 data-[popup-open]:bg-slate-100 data-[popup-open]:text-slate-700"
        >
          <MoreHorizontalIcon className="h-4 w-4" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner side="bottom" align="end" sideOffset={4} className="z-50 outline-none">
            <Menu.Popup
              className="min-w-[132px] origin-[var(--transform-origin)] rounded-xl border border-slate-200/80 bg-white/95 p-1
                shadow-[0_8px_30px_rgba(15,23,42,0.10)] backdrop-blur-md outline-none
                transition-[opacity,transform] duration-150
                data-[starting-style]:scale-95 data-[starting-style]:opacity-0
                data-[ending-style]:scale-95 data-[ending-style]:opacity-0"
            >
              <Menu.Item
                onClick={onEdit}
                className={cn(menuItemClass, 'text-slate-600 data-[highlighted]:bg-slate-100 data-[highlighted]:text-slate-900')}
              >
                <PencilIcon className="h-3.5 w-3.5" />
                Edit
              </Menu.Item>
              <Menu.Separator className="-mx-1 my-1 h-px bg-slate-100" />
              <Menu.Item
                onClick={onDelete}
                className={cn(menuItemClass, 'text-red-600 data-[highlighted]:bg-red-50 data-[highlighted]:text-red-700')}
              >
                <Trash2Icon className="h-3.5 w-3.5" />
                Delete…
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  )
}
