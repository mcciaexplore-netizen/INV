const QUEUE_KEY = 'msme_offline_queue'
const MAX_QUEUE_SIZE = 50
const QUEUE_CHANGE_EVENT = 'msme_queue_change'

function notifyQueueChange() {
  window.dispatchEvent(new CustomEvent(QUEUE_CHANGE_EVENT))
}

export function enqueue(entry) {
  const queue = getQueue()
  if (queue.length >= MAX_QUEUE_SIZE) {
    throw new Error('QUEUE_FULL')
  }
  queue.push({ ...entry, localId: crypto.randomUUID(), queuedAt: Date.now() })
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  notifyQueueChange()
}

export function getQueue() {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]')
  } catch {
    return []
  }
}

export function removeFromQueue(localId) {
  const queue = getQueue().filter((e) => e.localId !== localId)
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  notifyQueueChange()
}

export function clearQueue() {
  localStorage.removeItem(QUEUE_KEY)
  notifyQueueChange()
}

export async function syncQueue(apiClient) {
  const queue = getQueue()
  for (const entry of queue) {
    const { localId, queuedAt, ...payload } = entry
    try {
      await apiClient.post('/api/transactions/', payload)
      removeFromQueue(localId)
    } catch (err) {
      if (err.response?.status >= 400 && err.response?.status < 500) {
        // Validation error — this entry can never succeed, discard it
        removeFromQueue(localId)
      }
      // Network error — leave in queue for next sync attempt
    }
  }
}

export { QUEUE_CHANGE_EVENT }
