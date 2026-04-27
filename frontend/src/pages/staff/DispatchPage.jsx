import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import ConfirmScreen from '../../components/ConfirmScreen'
import SearchableSelect from '../../components/SearchableSelect'
import { useTransactionForm } from '../../hooks/useTransactionForm'
import { format } from 'date-fns'

const emptyForm = () => ({ item: '', quantity: '', customer_name: '', transaction_date: format(new Date(), 'yyyy-MM-dd') })

export default function DispatchPage() {
  const [form, setForm] = useState(emptyForm)
  const { data: items = [] } = useQuery({
    queryKey: ['items-all'],
    queryFn: () => import('../../api/inventory').then(m => m.getItemsAll()).then(r => r.data),
  })
  const selectedItem = items.find((i) => String(i.id) === String(form.item))

  const { confirming, setConfirming, error, setError, successMsg, submit, loading } = useTransactionForm({
    type: 'dispatch',
    buildPayload: (f) => ({ ...f, type: 'dispatch', purpose: 'dispatch_to_customer' }),
    onSuccess: () => setForm(emptyForm()),
  })

  const handleProceed = (e) => {
    e.preventDefault()
    if (!form.item) { setError('Please select an item.'); return }
    if (selectedItem && parseFloat(form.quantity) > parseFloat(selectedItem.current_balance)) {
      setError(`Quantity exceeds current stock (${selectedItem.current_balance} ${selectedItem.unit}).`)
      return
    }
    setError('')
    setConfirming(true)
  }

  const itemOptions = items.map((i) => ({ value: i.id, label: i.name }))

  return (
    <div className="p-4 max-w-sm mx-auto">
      <h1 className="font-heading font-semibold text-lg text-text mb-4">Dispatch</h1>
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
          <input type="number" min="0.001" step="0.001"
            max={selectedItem?.current_balance}
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            className="w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary font-mono min-h-[52px]" required />
        </div>
        <div>
          <label className="block text-sm text-text-muted mb-1">Customer Name</label>
          <input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
            className="w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary min-h-[52px]" />
        </div>
        <div>
          <label className="block text-sm text-text-muted mb-1">Date *</label>
          <input type="date" value={form.transaction_date}
            onChange={(e) => setForm({ ...form, transaction_date: e.target.value })}
            className="w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary min-h-[52px]" required />
        </div>
        <button type="submit"
          className="w-full bg-primary text-white py-3 rounded font-medium text-sm hover:bg-primary/90 min-h-[52px]">
          Review Entry
        </button>
      </form>

      {confirming && (
        <ConfirmScreen
          data={{ 'Item': selectedItem?.name, 'Quantity': `${form.quantity} ${selectedItem?.unit || ''}`, 'Customer': form.customer_name || undefined, 'Date': form.transaction_date }}
          onConfirm={() => submit(form)} onEdit={() => setConfirming(false)} loading={loading}
        />
      )}
    </div>
  )
}
