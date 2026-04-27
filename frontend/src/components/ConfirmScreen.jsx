/**
 * ConfirmScreen — full-screen confirmation before any transaction is submitted.
 * Slides up from bottom on mobile (translateY 100% → 0, 200ms ease-out).
 * Required on ALL four transaction types.
 */
export default function ConfirmScreen({ data, onConfirm, onEdit, loading }) {
  const rows = Object.entries(data).filter(([, v]) => v !== null && v !== undefined && v !== '')

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/20">
      <div
        className="w-full max-w-md bg-surface border-t sm:border border-border sm:rounded-lg shadow-xl
                   animate-[slideUp_200ms_ease-out]"
        style={{ '--tw-translate-y': '100%' }}
      >
        <div className="px-5 py-4 border-b border-border">
          <h2 className="font-heading font-semibold text-text">Confirm Entry</h2>
          <p className="text-sm text-text-muted">Review before saving</p>
        </div>

        <div className="px-5 py-4 space-y-3">
          {rows.map(([key, value]) => (
            <div key={key} className="flex justify-between items-center text-sm">
              <span className="text-text-muted capitalize">{key.replace(/_/g, ' ')}</span>
              <span className="font-mono font-medium text-text">{String(value)}</span>
            </div>
          ))}
        </div>

        <div className="px-5 py-4 border-t border-border flex gap-3">
          <button
            onClick={onEdit}
            disabled={loading}
            className="flex-1 border border-border text-text py-3 rounded text-sm font-medium hover:bg-bg transition-colors"
          >
            Edit
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 bg-primary text-white py-3 rounded text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
          >
            {loading ? 'Saving…' : 'Confirm'}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes slideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}
