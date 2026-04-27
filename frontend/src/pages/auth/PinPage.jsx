import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { refreshToken } from '../../api/auth'
import { useAuthStore } from '../../stores/authStore'
import { verifyPin, clearPin, hasPin } from '../../utils/pin'

export default function PinPage() {
  const navigate = useNavigate()
  const { setAccessToken, user } = useAuthStore()

  if (!user && !hasPin()) return <Navigate to="/login" replace />
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handlePinSubmit = async () => {
    if (pin.length !== 4) return
    setLoading(true)
    setError('')

    const valid = await verifyPin(pin)
    if (!valid) {
      setError('Incorrect PIN')
      setPin('')
      setLoading(false)
      return
    }

    try {
      const { data } = await refreshToken()
      setAccessToken(data.access)
      const home = user?.role === 'owner' ? '/dashboard'
        : user?.role === 'staff' ? '/stock/in'
        : '/requisitions/mine'
      navigate(home)
    } catch {
      clearPin()
      navigate('/login')
    } finally {
      setLoading(false)
    }
  }

  const handleDigit = (d) => {
    if (pin.length < 4) {
      const next = pin + d
      setPin(next)
      if (next.length === 4) {
        setTimeout(() => handlePinSubmit(), 100)
      }
    }
  }

  return (
    <div className="space-y-6 text-center">
      <h2 className="font-heading font-semibold text-lg text-text">Enter PIN</h2>
      <p className="text-sm text-text-muted">{user?.name}</p>

      {error && <p className="text-danger text-sm">{error}</p>}

      {/* PIN dots */}
      <div className="flex justify-center gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`w-4 h-4 rounded-full border-2 transition-colors ${
              pin.length > i ? 'bg-primary border-primary' : 'border-border bg-transparent'
            }`}
          />
        ))}
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-3 gap-3 max-w-48 mx-auto">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, 'del'].map((d, i) => (
          <button
            key={i}
            onClick={() => {
              if (d === 'del') setPin((p) => p.slice(0, -1))
              else if (d !== null) handleDigit(String(d))
            }}
            disabled={d === null}
            className={`h-14 rounded text-lg font-mono font-medium transition-colors ${
              d === null ? 'invisible' :
              d === 'del' ? 'bg-bg text-text-muted hover:bg-border' :
              'bg-surface border border-border hover:bg-bg text-text'
            }`}
          >
            {d === 'del' ? '⌫' : d}
          </button>
        ))}
      </div>

      <button
        onClick={() => navigate('/login')}
        className="text-xs text-text-muted hover:text-text"
      >
        Use password instead
      </button>
    </div>
  )
}
