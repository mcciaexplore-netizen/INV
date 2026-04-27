import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { login as apiLogin } from '../../api/auth'
import { useAuthStore } from '../../stores/authStore'
import { hasPin, setPin } from '../../utils/pin'
import PasswordInput from '../../components/PasswordInput'

const ROLE_LABEL = { owner: 'Owner', supervisor: 'Supervisor', staff: 'Staff' }

function DeactivationNotice({ notice, onDismiss }) {
  const [remaining, setRemaining] = useState(30)
  const timerRef = useRef(null)

  useEffect(() => {
    timerRef.current = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) { clearInterval(timerRef.current); onDismiss(); return 0 }
        return r - 1
      })
    }, 1000)
    return () => clearInterval(timerRef.current)
  }, [onDismiss])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-surface border border-border rounded-xl shadow-lg p-6 max-w-sm w-full mx-4 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-danger/10 flex items-center justify-center shrink-0 mt-0.5">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-danger">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div>
            <p className="font-medium text-text text-sm">Account Deactivated</p>
            <p className="text-text-muted text-sm mt-1">
              Your account was deactivated by{' '}
              <span className="font-medium text-text">{notice.name}</span>
              {notice.role && (
                <span className="text-text-muted"> ({ROLE_LABEL[notice.role] ?? notice.role})</span>
              )}
              . Contact them to regain access.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-text-muted">Closes in {remaining}s</span>
          <button
            onClick={onDismiss}
            className="bg-primary text-white px-4 py-1.5 rounded text-sm font-medium"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuthStore()
  const [form, setForm] = useState({ identifier: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [deactivationNotice, setDeactivationNotice] = useState(() => {
    const raw = sessionStorage.getItem('deactivation_notice')
    sessionStorage.removeItem('deactivation_notice')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (!parsed.created_at || Date.now() - parsed.created_at < 5 * 60 * 1000) {
        return parsed
      }
    }
    return null
  })

  // PIN setup state — shown as an inline step after successful credential login
  const [pinSetupUser, setPinSetupUser] = useState(null)
  const [pinSetupUser_accessToken, setPinSetupUserAccessToken] = useState(null)
  const [newPin, setNewPin] = useState('')
  const [pinError, setPinError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await apiLogin(form.identifier, form.password)
      login(data.access, data.user)

      if (data.user.force_password_change) {
        navigate('/setup-account')
        return
      }

      // Prompt for PIN setup if none is configured yet (staff/supervisor on shared devices)
      if (!hasPin() && data.user.role !== 'owner') {
        setPinSetupUser(data.user)
        setPinSetupUserAccessToken(data.access)
        return
      }

      _redirectHome(data.user.role)
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  const handlePinDigit = (d) => {
    if (newPin.length < 4) {
      setNewPin((p) => p + d)
    }
  }

  const handlePinConfirm = async () => {
    if (newPin.length !== 4) { setPinError('Enter a 4-digit PIN.'); return }
    setPinError('')
    await setPin(newPin)
    _redirectHome(pinSetupUser.role)
  }

  const handleSkipPin = () => {
    _redirectHome(pinSetupUser.role)
  }

  const _redirectHome = (role) => {
    if (role === 'owner') navigate('/dashboard')
    else if (role === 'staff') navigate('/stock/in')
    else navigate('/requisitions/mine')
  }

  // PIN setup screen
  if (pinSetupUser) {
    return (
      <div className="space-y-5 text-center">
        <div>
          <h2 className="font-heading font-semibold text-lg text-text">Set a Quick PIN</h2>
          <p className="text-sm text-text-muted mt-1">
            Use a 4-digit PIN for faster re-login on this device.
          </p>
        </div>

        {pinError && <p className="text-danger text-sm">{pinError}</p>}

        {/* PIN dots */}
        <div className="flex justify-center gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`w-4 h-4 rounded-full border-2 transition-colors ${
                newPin.length > i ? 'bg-primary border-primary' : 'border-border bg-transparent'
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
                if (d === 'del') setNewPin((p) => p.slice(0, -1))
                else if (d !== null) handlePinDigit(String(d))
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

        <div className="flex gap-3">
          <button
            onClick={handleSkipPin}
            className="flex-1 border border-border text-text py-2.5 rounded text-sm"
          >
            Skip for now
          </button>
          <button
            onClick={handlePinConfirm}
            disabled={newPin.length !== 4}
            className="flex-1 bg-primary text-white py-2.5 rounded text-sm font-medium disabled:opacity-50"
          >
            Set PIN
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      {deactivationNotice && (
        <DeactivationNotice notice={deactivationNotice} onDismiss={() => setDeactivationNotice(null)} />
      )}
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="font-heading font-semibold text-lg text-text">Sign in</h2>

      {error && (
        <div className="bg-danger/10 border border-danger/30 text-danger text-sm rounded px-3 py-2">
          {error}
        </div>
      )}

      <div>
        <label className="block text-sm text-text-muted mb-1">Email or mobile</label>
        <input
          type="text"
          value={form.identifier}
          onChange={(e) => setForm({ ...form, identifier: e.target.value })}
          className="w-full border border-border bg-bg rounded px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary"
          placeholder="you@example.com"
          required
          autoComplete="username"
        />
      </div>

      <div>
        <label className="block text-sm text-text-muted mb-1">Password</label>
        <PasswordInput
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
          autoComplete="current-password"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-primary text-white py-2.5 rounded text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
      >
        {loading ? 'Signing in…' : 'Sign in'}
      </button>

      <div className="text-center">
        <a href="#" onClick={(e) => { e.preventDefault(); navigate('/reset-password') }}
           className="text-xs text-text-muted hover:text-primary">
          Forgot password?
        </a>
      </div>
    </form>
    </>
  )
}
