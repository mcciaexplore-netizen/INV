import { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getSuppliers, createSupplier, updateSupplier, deleteSupplier } from '../../api/inventory'
import PageHeader from '../../components/PageHeader'
import EmptyState from '../../components/EmptyState'
import ConfirmDialog from '../../components/ConfirmDialog'
import TableSkeleton from '../../components/TableSkeleton'

const EMPTY = { name: '', contact_person: '', phone: '', address: '' }
const PAGE_SIZE = 20

export default function SuppliersPage() {
  const qc = useQueryClient()
  const { data: suppliers = [], isLoading } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => getSuppliers().then((r) => r.data),
  })

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [page, setPage] = useState(1)
  const formRef = useRef(null)

  const totalPages = Math.ceil(suppliers.length / PAGE_SIZE)
  const paged = suppliers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const saveMutation = useMutation({
    mutationFn: (data) => editing ? updateSupplier(editing.id, data) : createSupplier(data),
    onSuccess: () => { qc.invalidateQueries(['suppliers']); setShowForm(false); setEditing(null); setForm(EMPTY) },
    onError: (err) => setError(err.response?.data?.detail || 'Save failed.'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteSupplier,
    onSuccess: () => { qc.invalidateQueries(['suppliers']); setDeleteTarget(null) },
  })

  const openAdd = () => {
    setShowForm(true); setEditing(null); setForm(EMPTY); setError('')
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  const openEdit = (s) => {
    setEditing(s)
    setForm({ name: s.name, contact_person: s.contact_person || '', phone: s.phone || '', address: s.address || '' })
    setShowForm(true)
    setError('')
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  const handleSubmit = (e) => { e.preventDefault(); setError(''); saveMutation.mutate(form) }

  if (isLoading) return (
    <div className="space-y-6">
      <PageHeader title="Suppliers" />
      <TableSkeleton rows={5} cols={4} />
    </div>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers"
        action={
          <button onClick={openAdd} className="bg-primary text-white px-4 py-2 rounded text-sm font-medium">
            + Add Supplier
          </button>
        }
      />

      {showForm && (
        <div ref={formRef} className="bg-surface border border-border rounded-lg p-5">
          <h2 className="font-heading font-semibold mb-4">{editing ? 'Edit Supplier' : 'New Supplier'}</h2>
          {error && <p className="text-danger text-sm mb-3">{error}</p>}
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { field: 'name', label: 'Name', required: true },
              { field: 'contact_person', label: 'Contact Person' },
              { field: 'phone', label: 'Phone' },
            ].map(({ field, label, required }) => (
              <div key={field}>
                <label className="block text-sm text-text-muted mb-1">{label}{required && ' *'}</label>
                <input value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                  className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary"
                  required={required} />
              </div>
            ))}
            <div className="sm:col-span-2">
              <label className="block text-sm text-text-muted mb-1">Address</label>
              <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })}
                rows={2}
                className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary resize-none" />
            </div>
            <div className="sm:col-span-2 flex gap-3 justify-end">
              <button type="button" onClick={() => { setShowForm(false); setEditing(null) }}
                className="border border-border px-4 py-2 rounded text-sm">Cancel</button>
              <button type="submit" disabled={saveMutation.isPending}
                className="bg-primary text-white px-4 py-2 rounded text-sm disabled:opacity-60">
                {saveMutation.isPending ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {suppliers.length === 0 ? (
        <EmptyState message="No suppliers yet." />
      ) : (
        <>
          <div className="bg-surface border border-border rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border">
                <tr>{['Name', 'Contact', 'Phone', ''].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-text-muted font-medium text-xs uppercase">{h}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paged.map((s) => (
                  <tr key={s.id} className="hover:bg-bg/50">
                    <td className="px-4 py-3 font-medium text-text">{s.name}</td>
                    <td className="px-4 py-3 text-text-muted">{s.contact_person || '—'}</td>
                    <td className="px-4 py-3 font-mono text-text-muted">{s.phone || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(s)} className="text-xs text-primary hover:underline">Edit</button>
                        <button onClick={() => setDeleteTarget(s)} className="text-xs text-danger hover:underline">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, suppliers.length)} of {suppliers.length}</span>
              <div className="flex gap-2">
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
                  className="px-2 py-1 border border-border rounded disabled:opacity-40 hover:bg-bg">Prev</button>
                <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                  className="px-2 py-1 border border-border rounded disabled:opacity-40 hover:bg-bg">Next</button>
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete "${deleteTarget?.name}"?`}
        message="The supplier will be removed from all views. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
