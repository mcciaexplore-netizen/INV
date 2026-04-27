import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { setFirstPassword } from '../../api/auth'
import PasswordInput from '../../components/PasswordInput'

function InvalidLinkScreen() {
  return (
    <div className="text-center space-y-5 py-2">
      <div className="inline-flex items-center justify-center w-10 h-10 border border-border rounded mx-auto">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-text-muted">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <div className="space-y-2">
        <h2 className="font-heading font-semibold text-base text-text">
          Invalid or Expired Link
        </h2>
        <p className="text-sm text-text-muted leading-relaxed">
          This invitation has been reset or revoked by the administrator.
          Please contact your admin for a new link.
        </p>
      </div>
      <div className="border-t border-border pt-4">
        <a href="/login" className="text-xs font-mono text-text-muted hover:text-primary underline">
          Return to login
        </a>
      </div>
    </div>
  )
}

export default function SetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') || ''
  const [form, setForm] = useState({ password: '', confirm: '' })
  const [error, setError] = useState('')
  const [invalidLink, setInvalidLink] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirm) {
      setError('Passwords do not match.')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setLoading(true)
    try {
      await setFirstPassword(token, form.password)
      navigate('/login')
    } catch (err) {
      const detail = err.response?.data?.detail || ''
      if (
        detail.toLowerCase().includes('invalid') ||
        detail.toLowerCase().includes('expired') ||
        detail.toLowerCase().includes('revoked')
      ) {
        setInvalidLink(true)
      } else {
        setError(detail || 'Could not set password.')
      }
    } finally {
      setLoading(false)
    }
  }

  if (!token || invalidLink) {
    return <InvalidLinkScreen />
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="font-heading font-semibold text-lg text-text">Set your password</h2>
      <p className="text-sm text-text-muted">Choose a password to activate your account.</p>

      {error && (
        <div className="bg-danger/10 border border-danger/30 text-danger text-sm rounded px-3 py-2">
          {error}
        </div>
      )}

      <div>
        <label className="block text-sm text-text-muted mb-1">New password</label>
        <PasswordInput
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
          autoComplete="new-password"
        />
      </div>

      <div>
        <label className="block text-sm text-text-muted mb-1">Confirm password</label>
        <PasswordInput
          value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          required
          autoComplete="new-password"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-primary text-white py-2.5 rounded text-sm font-medium hover:bg-primary/90 disabled:opacity-60"
      >
        {loading ? 'Setting password…' : 'Set password & sign in'}
      </button>
    </form>
  )
}
