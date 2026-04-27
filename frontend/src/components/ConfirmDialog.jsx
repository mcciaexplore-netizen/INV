/**
 * ConfirmDialog — lightweight modal for destructive action confirmation.
 * Usage:
 *   <ConfirmDialog
 *     open={showConfirm}
 *     title="Delete item?"
 *     message="This cannot be undone."
 *     confirmLabel="Delete"
 *     onConfirm={handleDelete}
 *     onCancel={() => setShowConfirm(false)}
 *   />
 */
export default function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', confirmVariant = 'danger', onConfirm, onCancel }) {
  if (!open) return null

  const confirmClass = confirmVariant === 'success'
    ? 'bg-success text-white px-4 py-2 rounded text-sm font-medium hover:bg-success/90 transition-colors'
    : 'bg-danger text-white px-4 py-2 rounded text-sm font-medium hover:bg-danger/90 transition-colors'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4">
      <div className="w-full max-w-sm bg-surface border border-border rounded-lg shadow-xl p-6 space-y-4">
        <h3 className="font-heading font-semibold text-text">{title}</h3>
        {message && <p className="text-sm text-text-muted">{message}</p>}
        <div className="flex gap-3 justify-end pt-1">
          <button
            onClick={onCancel}
            className="border border-border text-text px-4 py-2 rounded text-sm font-medium hover:bg-bg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => { onConfirm(); onCancel() }}
            className={confirmClass}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
