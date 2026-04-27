import { useEffect } from 'react'
import { useToastStore } from '../stores/toastStore'

const TOAST_STYLES = {
  success: 'bg-text text-bg',
  error: 'bg-danger text-white',
}

function ToastItem({ id, message, type = 'success' }) {
  const removeToast = useToastStore((s) => s.removeToast)

  useEffect(() => {
    const t = setTimeout(() => removeToast(id), 4000)
    return () => clearTimeout(t)
  }, [id, removeToast])

  const cls = TOAST_STYLES[type] ?? TOAST_STYLES.success

  return (
    <div className={`flex items-center gap-3 ${cls} text-xs px-4 py-2.5 rounded shadow-md font-mono whitespace-nowrap`}>
      <span>{message}</span>
      <button
        onClick={() => removeToast(id)}
        className="opacity-60 hover:opacity-100 leading-none shrink-0"
        aria-label="Dismiss"
      >
        ×
      </button>
    </div>
  )
}

export default function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts)
  if (toasts.length === 0) return null

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 flex flex-col gap-2 z-[60] items-center pointer-events-none">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto">
          <ToastItem id={t.id} message={t.message} type={t.type} />
        </div>
      ))}
    </div>
  )
}
