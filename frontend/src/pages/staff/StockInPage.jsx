import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import ConfirmScreen from '../../components/ConfirmScreen'
import SearchableSelect from '../../components/SearchableSelect'
import { useTransactionForm } from '../../hooks/useTransactionForm'
import { format } from 'date-fns'

const emptyForm = () => ({ item: '', quantity: '', supplier: '', challan_ref: '', transaction_date: format(new Date(), 'yyyy-MM-dd') })

export default function StockInPage() {
  const [form, setForm] = useState(emptyForm)
  const { data: items = [] } = useQuery({ queryKey: ['items-all'], queryFn: () => import('../../api/inventory').then(m => m.getItemsAll()).then(r => r.data) })
  const { data: suppliers = [] } = useQuery({ queryKey: ['suppliers'], queryFn: () => import('../../api/inventory').then(m => m.getSuppliers()).then(r => r.data) })

  const selectedItem = items.find((i) => String(i.id) === String(form.item))
  const selectedSupplier = suppliers.find((s) => String(s.id) === String(form.supplier))

  const { confirming, setConfirming, error, setError, successMsg, submit, loading } = useTransactionForm({
    type: 'inward',
    buildPayload: (f) => ({ ...f, type: 'inward' }),
    onSuccess: () => setForm(emptyForm()),
  })

  const handleProceed = (e) => {
    e.preventDefault()
    if (!form.item || !form.quantity || !form.supplier) { setError('Item, quantity and supplier are required.'); return }
    setError('')
    setConfirming(true)
  }

  const itemOptions = items.map((i) => ({ value: i.id, label: i.name }))
  const supplierOptions = suppliers.map((s) => ({ value: s.id, label: s.name }))

  const confirmData = {
    'Item': selectedItem?.name,
    'Quantity': `${form.quantity} ${selectedItem?.unit || ''}`,
    'Supplier': selectedSupplier?.name,
    'Challan Ref': form.challan_ref || undefined,
    'Date': form.transaction_date,
  }

  return (
    <div className="p-4 max-w-sm mx-auto">
      <h1 className="font-heading font-semibold text-lg text-text mb-4">Stock In</h1>

      {error && <div className="bg-danger/10 border border-danger/30 text-danger text-sm rounded px-3 py-2 mb-4">{error}</div>}
      {successMsg && <div className="bg-success/10 border border-success/30 text-success text-sm rounded px-3 py-2 mb-4">{successMsg}</div>}

      <form onSubmit={handleProceed} className="space-y-4">
        <div>
          <label className="block text-sm text-text-muted mb-1">Item *</label>
          <SearchableSelect
            value={form.item}
            onChange={(v) => setForm({ ...form, item: v })}
            options={itemOptions}
            placeholder="Select item…"
          />
        </div>

        <div>
          <label className="block text-sm text-text-muted mb-1">Quantity *</label>
          <input type="number" min="0.001" step="0.001" value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            className="w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary font-mono min-h-[52px]"
            required />
        </div>

        <div>
          <label className="block text-sm text-text-muted mb-1">Supplier *</label>
          <SearchableSelect
            value={form.supplier}
            onChange={(v) => setForm({ ...form, supplier: v })}
            options={supplierOptions}
            placeholder="Select supplier…"
          />
        </div>

        <div>
          <label className="block text-sm text-text-muted mb-1">Challan Ref</label>
          <input value={form.challan_ref} onChange={(e) => setForm({ ...form, challan_ref: e.target.value })}
            className="w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary min-h-[52px]" />
        </div>

        <div>
          <label className="block text-sm text-text-muted mb-1">Date *</label>
          <input type="date" value={form.transaction_date}
            onChange={(e) => setForm({ ...form, transaction_date: e.target.value })}
            className="w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary min-h-[52px]"
            required />
        </div>

        <button type="submit"
          className="w-full bg-primary text-white py-3 rounded font-medium text-sm hover:bg-primary/90 transition-colors min-h-[52px]">
          Review Entry
        </button>
      </form>

      {confirming && (
        <ConfirmScreen
          data={confirmData}
          onConfirm={() => submit(form)}
          onEdit={() => setConfirming(false)}
          loading={loading}
        />
      )}
    </div>
  )
}
