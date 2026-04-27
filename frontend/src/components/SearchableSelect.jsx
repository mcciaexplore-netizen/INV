import { useState, useEffect, useRef } from 'react'

export default function SearchableSelect({ value, onChange, options = [], placeholder = 'Select…', disabled = false }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapperRef = useRef(null)
  const searchRef = useRef(null)

  const selected = options.find((o) => String(o.value) === String(value))
  const filtered = query
    ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
    : options

  useEffect(() => {
    if (open) searchRef.current?.focus()
    else setQuery('')
  }, [open])

  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const select = (opt) => {
    onChange(opt.value)
    setOpen(false)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') setOpen(false)
    if (e.key === 'Enter' && filtered.length > 0) { e.preventDefault(); select(filtered[0]) }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary min-h-[52px] text-left flex items-center justify-between transition-colors ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${open ? 'border-primary' : ''}`}
      >
        <span className={selected ? 'text-text' : 'text-text-muted'}>
          {selected ? selected.label : placeholder}
        </span>
        <svg
          className={`w-3 h-3 text-text-muted shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          fill="none" stroke="currentColor" viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-40 top-full left-0 right-0 mt-1 bg-surface border border-border rounded shadow-md max-h-52 overflow-y-auto">
          <div className="sticky top-0 bg-surface border-b border-border">
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type to search…"
              className="w-full px-3 py-2 text-sm bg-surface focus:outline-none text-text placeholder:text-text-muted"
            />
          </div>
          {filtered.length === 0 ? (
            <p className="px-3 py-2 text-sm text-text-muted">No results.</p>
          ) : (
            <ul>
              {filtered.map((opt) => (
                <li
                  key={opt.value}
                  onMouseDown={() => select(opt)}
                  className={`px-3 py-2 text-sm cursor-pointer hover:bg-bg text-text ${String(opt.value) === String(value) ? 'bg-bg font-medium' : ''}`}
                >
                  {opt.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
