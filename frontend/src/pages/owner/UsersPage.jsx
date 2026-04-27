import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getUsers, inviteUser, deactivateUser, reactivateUser, toggleUmAccess, deleteUser, resetUserPassword } from '../../api/users'
import { useAuthStore } from '../../stores/authStore'
import { useToastStore } from '../../stores/toastStore'
import PageHeader from '../../components/PageHeader'
import ConfirmDialog from '../../components/ConfirmDialog'
import TableSkeleton from '../../components/TableSkeleton'

function ResetLinkModal({ name, link, autoCopied, onClose }) {
  const [copied, setCopied] = useState(autoCopied)
  const copy = () => { navigator.clipboard.writeText(link).then(() => setCopied(true)) }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-surface border border-border rounded-xl shadow-lg p-6 max-w-sm w-full mx-4 space-y-4">
        <div>
          <p className="font-heading font-semibold text-text">Password Reset Link</p>
          <p className="text-sm text-text-muted mt-1">
            Share this link with <span className="font-medium text-text">{name}</span>. They'll open it to set a new password. Expires in <span className="font-medium text-text">48 hours</span>, one-time use.
          </p>
        </div>
        {copied && (
          <div className="flex items-center gap-2 text-success text-xs font-medium">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Copied to clipboard
          </div>
        )}
        <div className="flex items-center gap-2 bg-bg border border-border rounded px-3 py-2">
          <span className="flex-1 font-mono text-xs text-text-muted truncate">{link}</span>
          <button onClick={copy} className="text-xs font-medium shrink-0 text-primary hover:text-primary/80 transition-colors">
            {copied ? 'Copy again' : 'Copy'}
          </button>
        </div>
        <p className="text-xs text-text-muted">Make sure you've shared the link before closing — it won't be shown again.</p>
        <button onClick={onClose} className="w-full bg-primary text-white py-2 rounded text-sm font-medium">
          Done, link is shared
        </button>
      </div>
    </div>
  )
}

const PAGE_SIZE = 20

export default function UsersPage() {
  const qc = useQueryClient()
  const { user: currentUser } = useAuthStore()
  const addToast = useToastStore((s) => s.addToast)

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => getUsers().then((r) => r.data.results ?? r.data),
  })

  const [showInvite, setShowInvite] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', role: 'staff' })
  const [formError, setFormError] = useState('')
  const [pendingInvite, setPendingInvite] = useState(null)
  const [deactivateTarget, setDeactivateTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [umTarget, setUmTarget] = useState(null)
  const [resetLink, setResetLink] = useState(null)
  const [copiedId, setCopiedId] = useState(null)
  const [page, setPage] = useState(1)

  const canManageUsers = currentUser?.role === 'owner' || (currentUser?.role === 'supervisor' && currentUser?.um_access_granted)
  const isSupervisor = currentUser?.role === 'supervisor'

  const inviteMutation = useMutation({
    mutationFn: inviteUser,
    onSuccess: () => { qc.invalidateQueries(['users']); setShowInvite(false); setForm({ name: '', email: '', role: 'staff' }); setPendingInvite(null) },
    onError: (err) => { setPendingInvite(null); setFormError(err.response?.data?.email?.[0] || err.response?.data?.detail || 'Invite failed.') },
  })

  const deactivateMutation = useMutation({
    mutationFn: deactivateUser,
    onSuccess: () => qc.invalidateQueries(['users']),
  })

  const reactivateMutation = useMutation({
    mutationFn: reactivateUser,
    onSuccess: () => qc.invalidateQueries(['users']),
  })

  const toggleUmMutation = useMutation({
    mutationFn: toggleUmAccess,
    onSuccess: () => { qc.invalidateQueries(['users']); setUmTarget(null) },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteUser,
    onSuccess: () => { qc.invalidateQueries(['users']); setDeleteTarget(null) },
    onError: (err) => {
      setDeleteTarget(null)
      addToast(err.response?.data?.detail || 'Failed to delete user.', 'error')
    },
  })

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id }) => resetUserPassword(id),
    onSuccess: (res, { name }) => {
      const link = `${window.location.origin}/reset-password?token=${res.data.token}`
      navigator.clipboard.writeText(link).catch(() => {})
      setResetLink({ name, link, autoCopied: true })
    },
  })

  const handleInviteSubmit = (e) => {
    e.preventDefault()
    setFormError('')
    const payload = isSupervisor ? { ...form, role: 'staff' } : form
    setPendingInvite({ ...payload })
    setShowInvite(false)
    inviteMutation.mutate(payload)
  }

  const copyLink = (token, userId) => {
    const url = `${window.location.origin}/setup-account?token=${token}`
    navigator.clipboard.writeText(url).then(() => {
      setCopiedId(userId)
      addToast('Link copied to clipboard')
      setTimeout(() => setCopiedId(null), 2000)
    })
  }

  const ROLE_LABEL = { owner: 'Owner', staff: 'Staff', supervisor: 'Supervisor' }
  const roleBadge = (role) => {
    const c = { owner: 'text-primary bg-primary/10', staff: 'text-text-muted bg-bg', supervisor: 'text-warning bg-warning/10' }
    return <span className={`text-xs px-2 py-0.5 rounded font-mono ${c[role]}`}>{ROLE_LABEL[role] ?? role}</span>
  }

  const allRows = pendingInvite ? [{ _pending: true, ...pendingInvite }, ...users] : users

  const totalPages = Math.ceil(allRows.length / PAGE_SIZE)
  const paged = allRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  useEffect(() => { setPage(1) }, [users.length])

  if (isLoading) return (
    <div className="space-y-6">
      <PageHeader title="Team" />
      <TableSkeleton rows={5} cols={isSupervisor ? 7 : 8} />
    </div>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        action={
          <button onClick={() => { setShowInvite(true); setFormError('') }}
            className="bg-primary text-white px-4 py-2 rounded text-sm font-medium">
            + Invite
          </button>
        }
      />

      {showInvite && (
        <div className="bg-surface border border-border rounded-lg p-5">
          <h2 className="font-heading font-semibold mb-4">Invite Team Member</h2>
          {formError && <p className="text-danger text-sm mb-3">{formError}</p>}
          <form onSubmit={handleInviteSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm text-text-muted mb-1">Name *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary" required />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Email *</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary" required />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Role *</label>
              {isSupervisor ? (
                <div className="w-full border border-border rounded px-3 py-2 text-sm bg-bg/50 text-text-muted">Staff</div>
              ) : (
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary">
                  <option value="staff">Staff</option>
                  <option value="supervisor">Supervisor</option>
                </select>
              )}
            </div>
            <div className="sm:col-span-3 flex gap-3 justify-end">
              <button type="button" onClick={() => setShowInvite(false)}
                className="border border-border px-4 py-2 rounded text-sm">Cancel</button>
              <button type="submit" className="bg-primary text-white px-4 py-2 rounded text-sm">
                Create Invite Link
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-surface border border-border rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border">
            <tr>
              {['Name', 'Email', 'Mobile', 'Role', 'Status', ...(!isSupervisor ? ['Team Access'] : []), 'Invite Link', 'Actions'].map((h) => (
                <th key={h} className="text-left px-4 py-3 text-text-muted text-xs uppercase font-medium whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {paged.map((u, idx) => {
              if (u._pending) {
                return (
                  <tr key={`pending-${idx}`} className="opacity-60">
                    <td className="px-4 py-3 font-medium text-text">{u.name}</td>
                    <td className="px-4 py-3 text-text-muted">{u.email}</td>
                    <td className="px-4 py-3 text-text-muted font-mono text-xs">—</td>
                    <td className="px-4 py-3">{roleBadge(u.role)}</td>
                    <td className="px-4 py-3"><span className="text-xs font-mono text-text-muted">Inactive</span></td>
                    {!isSupervisor && <td className="px-4 py-3" />}
                    <td className="px-4 py-3"><span className="text-xs text-text-muted font-mono">Creating invite link…</span></td>
                    <td className="px-4 py-3" />
                  </tr>
                )
              }
              return (
                <tr key={u.id} className={`hover:bg-bg/50 ${!u.is_active ? 'opacity-60' : ''}`}>
                  <td className="px-4 py-3 font-medium text-text">{u.name}</td>
                  <td className="px-4 py-3 text-text-muted">{u.email}</td>
                  <td className="px-4 py-3 text-text-muted font-mono text-xs">{u.mobile || '—'}</td>
                  <td className="px-4 py-3">{roleBadge(u.role)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-mono ${u.is_active ? 'text-success' : 'text-text-muted'}`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  {!isSupervisor && (
                    <td className="px-4 py-3">
                      {u.role === 'supervisor' && (
                        <button
                          onClick={() => setUmTarget(u)}
                          className={`text-xs font-mono px-2 py-0.5 rounded-full border cursor-pointer transition-colors ${
                            u.um_access_granted
                              ? 'text-success bg-success/10 border-success/30 hover:border-success'
                              : 'text-text-muted bg-bg border-border hover:border-primary hover:text-primary'
                          }`}
                        >
                          {u.um_access_granted ? 'Granted' : 'Revoked'}
                        </button>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3">
                    {!u.is_active && u.invite_token && (!isSupervisor || u.role === 'staff') && (
                      <button
                        onClick={() => copyLink(u.invite_token, u.id)}
                        className={`inline-flex items-center gap-1.5 text-xs font-mono border rounded px-2 py-1 transition-colors ${
                          copiedId === u.id ? 'border-success text-success' : 'border-border text-text-muted hover:border-primary hover:text-primary'
                        }`}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="9" y="9" width="13" height="13" rx="2" />
                          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                        </svg>
                        {copiedId === u.id ? 'Copied!' : 'Copy Link'}
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {(() => {
                      const canAct = u.role !== 'owner' && (!isSupervisor || u.role === 'staff')
                      if (!canAct) return null
                      return (
                        <div className="flex items-center gap-3">
                          {u.has_activity ? (
                            u.is_active ? (
                              <button onClick={() => setDeactivateTarget(u)} className="text-xs text-text-muted hover:text-danger hover:underline">
                                Deactivate
                              </button>
                            ) : (
                              <button onClick={() => reactivateMutation.mutate(u.id)} className="text-xs text-success hover:underline">
                                Activate
                              </button>
                            )
                          ) : null}
                          {u.is_active && u.has_activity && (
                            <button
                              onClick={() => resetPasswordMutation.mutate({ id: u.id, name: u.name })}
                              disabled={resetPasswordMutation.isPending}
                              className="text-xs text-text-muted hover:text-primary hover:underline disabled:opacity-50"
                            >
                              Reset Password
                            </button>
                          )}
                          <button onClick={() => setDeleteTarget(u)} className="text-xs text-danger hover:underline">
                            Delete
                          </button>
                        </div>
                      )
                    })()}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-text-muted">
          <span>Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, allRows.length)} of {allRows.length}</span>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
              className="px-2 py-1 border border-border rounded disabled:opacity-40 hover:bg-bg">Prev</button>
            <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="px-2 py-1 border border-border rounded disabled:opacity-40 hover:bg-bg">Next</button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deactivateTarget}
        title={`Deactivate ${deactivateTarget?.name}?`}
        message="They will be unable to log in. You can reactivate from this page later."
        confirmLabel="Deactivate"
        onConfirm={() => { deactivateMutation.mutate(deactivateTarget.id); setDeactivateTarget(null) }}
        onCancel={() => setDeactivateTarget(null)}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${deleteTarget?.name}?`}
        message={
          deleteTarget?.has_activity
            ? "Their account will be removed. All transactions, adjustments, and requisitions they were part of will remain on record but will show the person as deleted. Inventory balances will not change. This cannot be undone."
            : "This account has no recorded activity and can be safely removed. This cannot be undone."
        }
        confirmLabel="Delete"
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={!!umTarget}
        title={umTarget?.um_access_granted ? `Revoke team access for ${umTarget?.name}?` : `Grant team access to ${umTarget?.name}?`}
        message={umTarget?.um_access_granted
          ? 'They will no longer be able to invite or manage staff members.'
          : 'They will be able to invite new staff members and manage the team.'}
        confirmLabel={umTarget?.um_access_granted ? 'Revoke Access' : 'Grant Access'}
        onConfirm={() => toggleUmMutation.mutate(umTarget.id)}
        onCancel={() => setUmTarget(null)}
      />

      {resetLink && (
        <ResetLinkModal
          name={resetLink.name}
          link={resetLink.link}
          autoCopied={resetLink.autoCopied}
          onClose={() => setResetLink(null)}
        />
      )}
    </div>
  )
}
