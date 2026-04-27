import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createTransaction } from '../api/inventory'
import { enqueue, getQueue } from '../utils/offlineQueue'

/**
 * Shared hook for all four transaction form types.
 * Handles: form state, confirmation screen, online/offline dispatch, error handling.
 */
export function useTransactionForm({ type, buildPayload, onSuccess }) {
  const qc = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const mutation = useMutation({
    mutationFn: createTransaction,
    onSuccess: () => {
      // Invalidate both paginated management view and full dropdown list
      qc.invalidateQueries(['transactions'])
      qc.invalidateQueries(['items'])
      qc.invalidateQueries(['items-all'])
      setConfirming(false)
      setSuccessMsg('Entry saved.')
      setTimeout(() => setSuccessMsg(''), 3000)
      onSuccess?.()
    },
    onError: (err) => {
      setConfirming(false)
      const data = err.response?.data
      setError(
        typeof data === 'object'
          ? Object.values(data).flat().join(' ')
          : 'Failed to save. Check your connection.'
      )
    },
  })

  const submit = (formData) => {
    const payload = buildPayload(formData)

    if (!navigator.onLine) {
      try {
        enqueue(payload)
        setConfirming(false)
        setSuccessMsg('Saved offline. Will sync when connected.')
        setTimeout(() => setSuccessMsg(''), 4000)
        onSuccess?.()
      } catch (e) {
        if (e.message === 'QUEUE_FULL') {
          setError('Offline queue is full (50 entries). Connect to internet to sync.')
        }
      }
      return
    }

    mutation.mutate(payload)
  }

  return { confirming, setConfirming, error, setError, successMsg, submit, loading: mutation.isPending }
}
