import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getBusiness, updateBusiness, uploadLogo } from '../../api/business'
import PageHeader from '../../components/PageHeader'
import CardSkeleton from '../../components/CardSkeleton'

export default function SettingsPage() {
  const qc = useQueryClient()
  const { data: business, isLoading } = useQuery({
    queryKey: ['business'],
    queryFn: () => getBusiness().then((r) => r.data),
  })

  const [form, setForm] = useState({ company_name: '', address: '', gstin: '' })
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (business) setForm({ company_name: business.company_name, address: business.address, gstin: business.gstin || '' })
  }, [business])

  const updateMutation = useMutation({
    mutationFn: updateBusiness,
    onSuccess: () => { qc.invalidateQueries(['business']); setSaved(true); setTimeout(() => setSaved(false), 2000) },
    onError: (err) => setError(err.response?.data?.gstin?.[0] || 'Save failed.'),
  })

  const logoMutation = useMutation({
    mutationFn: uploadLogo,
    onSuccess: () => qc.invalidateQueries(['business']),
    onError: () => setError('Logo upload failed.'),
  })

  if (isLoading) return (
    <div className="space-y-6">
      <PageHeader title="Settings" />
      <CardSkeleton count={2} />
    </div>
  )

  return (
    <div className="space-y-6 max-w-lg">
      <PageHeader title="Settings" subtitle="Business profile" />

      {business?.logo_url && (
        <img src={business.logo_url} alt="Logo" className="h-16 rounded border border-border object-contain" />
      )}

      {error && <p className="text-danger text-sm">{error}</p>}
      {saved && <p className="text-success text-sm">Saved.</p>}

      <form onSubmit={(e) => { e.preventDefault(); setError(''); updateMutation.mutate(form) }} className="space-y-4">
        <div>
          <label className="block text-sm text-text-muted mb-1">Company Name *</label>
          <input value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })}
            className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary"
            required />
        </div>
        <div>
          <label className="block text-sm text-text-muted mb-1">Address *</label>
          <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })}
            rows={3} required
            className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary resize-none" />
        </div>
        <div>
          <label className="block text-sm text-text-muted mb-1">GSTIN</label>
          <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
            maxLength={15} placeholder="15-character alphanumeric"
            className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary font-mono" />
        </div>
        <button type="submit" disabled={updateMutation.isPending}
          className="bg-primary text-white px-5 py-2 rounded text-sm font-medium disabled:opacity-60">
          {updateMutation.isPending ? 'Saving…' : 'Save Changes'}
        </button>
      </form>

      <div className="border-t border-border pt-6">
        <h3 className="font-heading font-semibold text-sm mb-3">Logo</h3>
        <input type="file" accept="image/jpeg,image/png,image/webp"
          onChange={(e) => e.target.files[0] && logoMutation.mutate(e.target.files[0])}
          className="text-sm text-text-muted" />
      </div>
    </div>
  )
}
