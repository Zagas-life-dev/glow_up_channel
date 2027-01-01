'use client'

/**
 * A field that looks like an input but opens a searchable list — the only way a place gets into
 * onboarding. Nothing is typed into the saved value: the search box filters, the tap decides.
 *
 * Uses the shared Dialog, which is a bottom sheet on phones and a centred card above `sm`.
 */

import { useMemo, useState } from 'react'
import { RiArrowDownSLine, RiCheckLine, RiSearchLine } from 'react-icons/ri'

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

export type PickerOption = { value: string; label: string; leading?: string; group?: string }

const simplify = (value: string) =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function PlacePicker({
  id,
  label,
  placeholder,
  value,
  options,
  onChange,
  disabled = false,
  searchPlaceholder = 'Search',
}: {
  id?: string
  label: string
  placeholder: string
  value: string
  options: PickerOption[]
  onChange: (value: string) => void
  disabled?: boolean
  searchPlaceholder?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = options.find((option) => option.value === value)

  const filtered = useMemo(() => {
    const q = simplify(query.trim())
    return q ? options.filter((option) => simplify(option.label).includes(q)) : options
  }, [options, query])

  // Group headers only when not searching: a filtered list reads better flat.
  const showGroups = !query.trim() && options.some((option) => option.group)

  return (
    <>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => { setQuery(''); setOpen(true) }}
        aria-haspopup="dialog"
        className={cn(
          'flex h-12 w-full items-center gap-2.5 rounded-up-md border-[1.5px] bg-card px-4 text-left text-[15px] transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
          selected ? 'border-up-navy text-foreground dark:border-up-orange' : 'border-border text-muted-foreground hover:border-up-border-hover',
        )}
      >
        {selected?.leading ? <span aria-hidden className="text-lg leading-none">{selected.leading}</span> : null}
        <span className={cn('min-w-0 flex-1 truncate', selected && 'font-semibold')}>{selected ? selected.label : placeholder}</span>
        <RiArrowDownSLine className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[80dvh] flex-col gap-3 overflow-hidden sm:max-h-[70vh]">
          <DialogTitle className="pr-10 font-display text-lg font-bold">{label}</DialogTitle>
          <DialogDescription className="sr-only">Pick one from the list</DialogDescription>
          {options.length > 8 ? (
            <label className="flex h-11 shrink-0 items-center gap-2 rounded-up-md bg-up-fill px-3.5">
              <RiSearchLine className="h-4 w-4 text-muted-foreground" aria-hidden />
              <input
                data-autofocus=""
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
              />
            </label>
          ) : null}
          <ul role="listbox" aria-label={label} className="-mx-2 min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-muted-foreground">Nothing matches “{query}”.</li>
            ) : null}
            {filtered.map((option, index) => {
              const active = option.value === value
              const header = showGroups && option.group && option.group !== filtered[index - 1]?.group
              return (
                <li key={option.value}>
                  {header ? (
                    <p className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{option.group}</p>
                  ) : null}
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => { onChange(option.value); setOpen(false) }}
                    className={cn(
                      'flex min-h-12 w-full items-center gap-3 rounded-up-md px-3 text-left text-[15px] transition-colors',
                      active ? 'bg-up-navy font-semibold text-up-on-navy dark:bg-[#141D4A]' : 'text-foreground hover:bg-up-fill',
                    )}
                  >
                    {option.leading ? <span aria-hidden className="text-lg leading-none">{option.leading}</span> : null}
                    <span className="min-w-0 flex-1">{option.label}</span>
                    {active ? <RiCheckLine className="h-5 w-5 text-up-orange" aria-hidden /> : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  )
}
