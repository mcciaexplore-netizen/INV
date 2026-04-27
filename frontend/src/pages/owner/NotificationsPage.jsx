import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { getNotifications, markNotificationRead } from '../../api/dashboard'
import PageHeader from '../../components/PageHeader'
import EmptyState from '../../components/EmptyState'
import CardSkeleton from '../../components/CardSkeleton'

export default function NotificationsPage() {
  const qc = useQueryClient()

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications', 'all'],
    queryFn: () => getNotifications(true).then((r) => r.data),
  })

  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      qc.invalidateQueries(['notifications'])
    },
  })

  if (isLoading) return (
    <div className="space-y-4">
      <PageHeader title="Notifications" />
      <CardSkeleton count={5} />
    </div>
  )

  return (
    <div className="space-y-4">
      <PageHeader title="Notifications" />

      {notifications.length === 0 ? (
        <EmptyState message="No notifications yet." />
      ) : (
        <div className="bg-surface border border-border rounded-lg divide-y divide-border">
          {notifications.map((n) => (
            <div key={n.id} className={`flex items-start gap-4 px-5 py-4 ${n.is_read ? 'opacity-50' : ''}`}>
              <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${n.is_read ? 'bg-border' : 'bg-primary'}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-text">{n.message}</p>
                <p className="text-xs text-text-muted font-mono mt-1">
                  {format(new Date(n.created_at), 'dd MMM yyyy, HH:mm')}
                </p>
              </div>
              {!n.is_read && (
                <button
                  onClick={() => readMutation.mutate(n.id)}
                  disabled={readMutation.isPending}
                  className="text-xs text-text-muted hover:text-primary shrink-0 mt-0.5"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
