'use client'

import { ACCENT_COLORS } from '@/lib/calendar/accents'
import { printableAccent } from '@/lib/calendar/layout'
import { Check } from '@/components/icons'

interface AccentPickerProps {
  /** The customer's pick, or null for the theme's own color. */
  value: string | null
  /** The theme's own color, offered first. */
  themeAccent?: string
  onChange: (value: string | null) => void
  disabled?: boolean
  className?: string
}

/** Swatches for the color of the dates page. The calendar beside it redraws as one is picked. */
export default function AccentPicker({ value, themeAccent, onChange, disabled, className = '' }: AccentPickerProps) {
  const options: { key: string; name: string; hex: string; pick: string | null }[] = [
    { key: 'theme', name: 'Theme color', hex: printableAccent(themeAccent), pick: null },
    ...ACCENT_COLORS.map((c) => ({ key: c.hex, name: c.name, hex: c.hex, pick: c.hex })),
  ]
  const current = options.find((o) => o.pick === (value ? value.toLowerCase() : null)) ?? options[0]
  return (
    <div className={className}>
      <p className="text-sm font-bold">
        Color of the dates: <span className="font-normal text-ink-soft">{current.name}</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Color of the dates">
        {options.map((option) => {
          const selected = option === current
          return (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={option.name}
              title={option.name}
              disabled={disabled}
              onClick={() => onChange(option.pick)}
              className={`grid h-9 w-9 place-items-center rounded-full border-2 transition-transform hover:scale-110 disabled:opacity-50 ${selected ? 'border-ink' : 'border-transparent'}`}
            >
              <span className="grid h-6 w-6 place-items-center rounded-full text-white" style={{ backgroundColor: option.hex }}>
                {selected && <Check size={14} />}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
