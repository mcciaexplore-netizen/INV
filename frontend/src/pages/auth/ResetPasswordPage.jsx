import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { requestPasswordReset, confirmPasswordReset } from '../../api/auth'
import PasswordInput from '../../components/PasswordInput'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token')

  const [email, setEmail] = useState('')
  const [form, setForm] = useState({ password: '', confirm: '' })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const handleRequest = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await requestPasswordReset(email)
      setSuccess('If that email is registered, a reset link has been sent.')
    } catch {
      setError('Something went wrong. Try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleConfirm = async (e) => {
    e.preventDefault()
    if (form.password !== form.confirm) { setError('Passwords do not match.'); return }
    setLoading(true)
    try {
      await confirmPasswordReset(token, form.password)
      navigate('/login')
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not reset password.')
    } finally {
      setLoading(false)
    }
  }

  if (token) {
    return (
      <form onSubmit={handleConfirm} className="space-y-4">
        <h2 className="font-heading font-semibold text-lg">New password</h2>
        {error && <p className="text-danger text-sm">{error}</p>}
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
          <label className="block text-sm text-text-muted mb-1">Confirm</label>
          <PasswordInput
            value={form.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            required
            autoComplete="new-password"
          />
        </div>
        <button type="submit" disabled={loading}
          className="w-full bg-primary text-white py-2.5 rounded text-sm font-medium hover:bg-primary/90 disabled:opacity-60">
          {loading ? 'Updating…' : 'Update password'}
        </button>
      </form>
    )
  }

  return (
    <form onSubmit={handleRequest} className="space-y-4">
      <h2 className="font-heading font-semibold text-lg">Reset password</h2>
      {success ? (
        <p className="text-success text-sm">{success}</p>
      ) : (
        <>
          {error && <p className="text-danger text-sm">{error}</p>}
          <div>
            <label className="block text-sm text-text-muted mb-1">Email address</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-border bg-bg rounded px-3 py-2.5 text-sm focus:outline-none focus:border-primary"
              required />
          </div>
          <button type="submit" disabled={loading}
            className="w-full bg-primary text-white py-2.5 rounded text-sm font-medium hover:bg-primary/90 disabled:opacity-60">
            {loading ? 'Sending…' : 'Send reset link'}
          </button>
        </>
      )}
      <button type="button" onClick={() => navigate('/login')}
        className="w-full text-sm text-text-muted hover:text-text">
        Back to sign in
      </button>
    </form>
  )
}
