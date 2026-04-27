import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { updateBusiness } from '../api/business'
import { createItem } from '../api/inventory'
import { createSupplier } from '../api/inventory'
import { inviteUser } from '../api/users'

const STEPS = ['Business', 'First Item', 'First Supplier', 'Invite Team']

function StepIndicator({ current }) {
  return (
    <div className="flex items-center gap-2 mb-8">
      {STEPS.map((label, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono font-semibold transition-colors ${
            i < current ? 'bg-primary text-white' :
            i === current ? 'bg-primary text-white' :
            'bg-border text-text-muted'
          }`}>
            {i < current ? '✓' : i + 1}
          </div>
          {i < STEPS.length - 1 && <div className={`h-px w-8 ${i < current ? 'bg-primary' : 'bg-border'}`} />}
        </div>
      ))}
    </div>
  )
}

export default function OnboardingPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  // Persist wizard state in sessionStorage
  const savedStep = parseInt(sessionStorage.getItem('onboarding_step') || '0', 10)
  const [step, setStep] = useState(savedStep)
  const [error, setError] = useState('')

  const [bizForm, setBizForm] = useState(
    JSON.parse(sessionStorage.getItem('onboarding_biz') || '{}')
  )
  const [itemForm, setItemForm] = useState(
    JSON.parse(sessionStorage.getItem('onboarding_item') || '{"category":"raw_material","reorder_level":"0"}')
  )
  const [supplierForm, setSupplierForm] = useState(
    JSON.parse(sessionStorage.getItem('onboarding_supplier') || '{}')
  )

  const advance = (n) => {
    sessionStorage.setItem('onboarding_step', n)
    setStep(n)
    setError('')
  }

  const bizMutation = useMutation({
    mutationFn: updateBusiness,
    onSuccess: () => { sessionStorage.setItem('onboarding_biz', JSON.stringify(bizForm)); advance(1) },
    onError: (err) => setError(err.response?.data?.detail || 'Save failed.'),
  })

  const itemMutation = useMutation({
    mutationFn: createItem,
    onSuccess: () => { sessionStorage.setItem('onboarding_item', JSON.stringify(itemForm)); qc.invalidateQueries(['items']); advance(2) },
    onError: (err) => setError(err.response?.data?.name?.[0] || 'Save failed.'),
  })

  const supplierMutation = useMutation({
    mutationFn: createSupplier,
    onSuccess: () => { sessionStorage.setItem('onboarding_supplier', JSON.stringify(supplierForm)); qc.invalidateQueries(['suppliers']); advance(3) },
    onError: (err) => setError(err.response?.data?.detail || 'Save failed.'),
  })

  const completeMutation = useMutation({
    mutationFn: () => updateBusiness({ wizard_completed: true }),
    onSuccess: () => {
      sessionStorage.removeItem('onboarding_step')
      sessionStorage.removeItem('onboarding_biz')
      sessionStorage.removeItem('onboarding_item')
      sessionStorage.removeItem('onboarding_supplier')
      qc.invalidateQueries(['business'])
      navigate('/dashboard', { state: { wizardCompleted: true } })
    },
  })

  const [inviteForm, setInviteForm] = useState({ name: '', email: '', role: 'staff' })
  const inviteMutation = useMutation({
    mutationFn: inviteUser,
    onSuccess: () => completeMutation.mutate(),
    onError: (err) => setError(err.response?.data?.detail || 'Invite failed.'),
  })

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <div className="mb-6">
          <h1 className="font-heading font-semibold text-2xl text-text">Set up your inventory</h1>
          <p className="text-text-muted text-sm mt-1">Quick setup — takes about 2 minutes.</p>
        </div>

        <StepIndicator current={step} />

        <div className="bg-surface border border-border rounded-lg p-6">
          {error && <p className="text-danger text-sm mb-4">{error}</p>}

          {/* Step 0: Business */}
          {step === 0 && (
            <form onSubmit={(e) => { e.preventDefault(); setError(''); bizMutation.mutate(bizForm) }} className="space-y-4">
              <h2 className="font-heading font-semibold text-lg">Business Profile</h2>
              <div>
                <label className="block text-sm text-text-muted mb-1">Company Name *</label>
                <input value={bizForm.company_name || ''} onChange={(e) => setBizForm({ ...bizForm, company_name: e.target.value })}
                  className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary" required />
              </div>
              <div>
                <label className="block text-sm text-text-muted mb-1">Address *</label>
                <textarea value={bizForm.address || ''} onChange={(e) => setBizForm({ ...bizForm, address: e.target.value })}
                  rows={2} required
                  className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary resize-none" />
              </div>
              <div>
                <label className="block text-sm text-text-muted mb-1">GSTIN <span className="text-text-muted">(optional)</span></label>
                <input value={bizForm.gstin || ''} onChange={(e) => setBizForm({ ...bizForm, gstin: e.target.value.toUpperCase() })}
                  maxLength={15} className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary font-mono" />
              </div>
              <button type="submit" disabled={bizMutation.isPending}
                className="w-full bg-primary text-white py-2.5 rounded text-sm font-medium disabled:opacity-60">
                {bizMutation.isPending ? 'Saving…' : 'Continue →'}
              </button>
            </form>
          )}

          {/* Step 1: First Item */}
          {step === 1 && (
            <form onSubmit={(e) => { e.preventDefault(); setError(''); itemMutation.mutate(itemForm) }} className="space-y-4">
              <h2 className="font-heading font-semibold text-lg">Add Your First Item</h2>
              <p className="text-sm text-text-muted">This populates your item catalog. You can add more later.</p>
              <div>
                <label className="block text-sm text-text-muted mb-1">Item Name *</label>
                <input value={itemForm.name || ''} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                  className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-text-muted mb-1">Category *</label>
                  <select value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                    className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary">
                    <option value="raw_material">Raw Material</option>
                    <option value="finished_good">Finished Good</option>
                    <option value="consumable">Consumable</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-text-muted mb-1">Unit *</label>
                  <input value={itemForm.unit || ''} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                    placeholder="kg / piece…"
                    className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary" required maxLength={20} />
                </div>
              </div>
              <div>
                <label className="block text-sm text-text-muted mb-1">Reorder Level *</label>
                <input type="number" min="0" step="0.001" value={itemForm.reorder_level}
                  onChange={(e) => setItemForm({ ...itemForm, reorder_level: e.target.value })}
                  className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary font-mono" required />
              </div>
              <button type="submit" disabled={itemMutation.isPending}
                className="w-full bg-primary text-white py-2.5 rounded text-sm font-medium disabled:opacity-60">
                {itemMutation.isPending ? 'Saving…' : 'Continue →'}
              </button>
            </form>
          )}

          {/* Step 2: First Supplier */}
          {step === 2 && (
            <form onSubmit={(e) => { e.preventDefault(); setError(''); supplierMutation.mutate(supplierForm) }} className="space-y-4">
              <h2 className="font-heading font-semibold text-lg">Add Your First Supplier</h2>
              <div>
                <label className="block text-sm text-text-muted mb-1">Supplier Name *</label>
                <input value={supplierForm.name || ''} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
                  className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary" required />
              </div>
              <div>
                <label className="block text-sm text-text-muted mb-1">Contact Person</label>
                <input value={supplierForm.contact_person || ''} onChange={(e) => setSupplierForm({ ...supplierForm, contact_person: e.target.value })}
                  className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary" />
              </div>
              <div>
                <label className="block text-sm text-text-muted mb-1">Phone</label>
                <input value={supplierForm.phone || ''} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                  className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary font-mono" />
              </div>
              <button type="submit" disabled={supplierMutation.isPending}
                className="w-full bg-primary text-white py-2.5 rounded text-sm font-medium disabled:opacity-60">
                {supplierMutation.isPending ? 'Saving…' : 'Continue →'}
              </button>
            </form>
          )}

          {/* Step 3: Invite Team (optional) */}
          {step === 3 && (
            <div className="space-y-4">
              <h2 className="font-heading font-semibold text-lg">Invite Your Team</h2>
              <p className="text-sm text-text-muted">This step is optional — you can invite team members from Settings later.</p>
              <div>
                <label className="block text-sm text-text-muted mb-1">Name</label>
                <input value={inviteForm.name} onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                  className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary" />
              </div>
              <div>
                <label className="block text-sm text-text-muted mb-1">Email</label>
                <input type="email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary" />
              </div>
              <div>
                <label className="block text-sm text-text-muted mb-1">Role</label>
                <select value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                  className="w-full border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary">
                  <option value="staff">Staff</option>
                  <option value="supervisor">Supervisor</option>
                </select>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => completeMutation.mutate()}
                  disabled={completeMutation.isPending}
                  className="flex-1 border border-border text-text py-2.5 rounded text-sm font-medium hover:bg-bg">
                  Skip for now
                </button>
                <button
                  onClick={() => { if (inviteForm.name && inviteForm.email) inviteMutation.mutate(inviteForm); else completeMutation.mutate() }}
                  disabled={inviteMutation.isPending || completeMutation.isPending}
                  className="flex-1 bg-primary text-white py-2.5 rounded text-sm font-medium disabled:opacity-60">
                  {inviteMutation.isPending ? 'Sending…' : 'Invite & Finish'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
