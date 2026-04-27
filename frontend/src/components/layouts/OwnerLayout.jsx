import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../stores/authStore'
import { useNotificationStore } from '../../stores/notificationStore'
import { getNotifications } from '../../api/dashboard'
import { logout } from '../../api/auth'
import { getQueue, removeFromQueue, syncQueue, QUEUE_CHANGE_EVENT } from '../../utils/offlineQueue'
import apiClient from '../../api/client'
import { useEffect, useState } from 'react'

const NAV_SECTIONS = [
  {
    items: [
      { to: '/dashboard', label: 'Dashboard' },
    ],
  },
  {
    heading: 'Inventory',
    items: [
      { to: '/items', label: 'Items' },
      { to: '/suppliers', label: 'Suppliers' },
    ],
  },
  {
    heading: 'Stock',
    items: [
      { to: '/stock/in', label: 'Stock In' },
      { to: '/stock/out', label: 'Stock Out' },
      { to: '/stock/fg', label: 'FG Inward' },
      { to: '/stock/dispatch', label: 'Dispatch' },
      { to: '/stock/current', label: 'Current Stock' },
      { to: '/stock/log', label: 'Transaction Log' },
    ],
  },
  {
    heading: 'Operations',
    items: [
      { to: '/requisitions', label: 'Material Requests' },
      { to: '/adjustments', label: 'Adjustments' },
      { to: '/adjustments/flag', label: 'Report Discrepancy' },
    ],
  },
  {
    heading: 'Activity',
    items: [
      { to: '/audit-log', label: 'Activity Log' },
    ],
  },
  {
    heading: 'Admin',
    items: [
      { to: '/users', label: 'Team' },
      { to: '/settings', label: 'Settings' },
    ],
  },
]

const STORAGE_KEY = 'nav_open_owner'

function linkClass({ isActive }) {
  return `flex items-center px-5 py-2 text-sm transition-colors ${
    isActive
      ? 'bg-primary text-white font-medium'
      : 'text-text-muted hover:bg-border/30 hover:text-text'
  }`
}

export default function OwnerLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout: storeLogout } = useAuthStore()
  const queryClient = useQueryClient()
  const { setNotifications, unreadCount } = useNotificationStore()
  const [queueSize, setQueueSize] = useState(0)
  const [queueEntries, setQueueEntries] = useState([])
  const [queueOpen, setQueueOpen] = useState(false)

  const [openSections, setOpenSections] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY))
      if (stored && typeof stored === 'object') return stored
    } catch {}
    const initial = {}
    NAV_SECTIONS.forEach((section) => {
      if (section.heading) {
        initial[section.heading] = section.items.some(
          (item) => location.pathname === item.to || location.pathname.startsWith(item.to + '/')
        )
      }
    })
    return initial
  })

  const toggleSection = (heading) => setOpenSections((prev) => {
    const next = { ...prev, [heading]: !prev[heading] }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return next
  })

  useQuery({
    queryKey: ['notifications'],
    queryFn: () => getNotifications().then((r) => { setNotifications(r.data); return r.data }),
    refetchInterval: 30_000,
  })

  useEffect(() => {
    const refresh = () => {
      const q = getQueue()
      setQueueSize(q.length)
      setQueueEntries(q)
    }
    refresh()
    // Listen for queue changes dispatched by offlineQueue.js — no polling needed
    window.addEventListener(QUEUE_CHANGE_EVENT, refresh)
    return () => window.removeEventListener(QUEUE_CHANGE_EVENT, refresh)
  }, [])

  const handleLogout = async () => {
    await logout().catch(() => {})
    queryClient.clear()
    storeLogout()
    navigate('/login')
  }

  const handleSyncNow = () => {
    syncQueue(apiClient).then(() => {
      const q = getQueue()
      setQueueEntries(q)
      setQueueSize(q.length)
    })
  }

  return (
    <div className="flex min-h-screen bg-bg">
      <aside className="w-56 shrink-0 bg-surface border-r-2 border-border flex flex-col">
        <div className="px-5 py-4 border-b border-border">
          <span className="font-heading font-semibold text-text">Inventory</span>
        </div>

        <nav className="flex-1 py-2 overflow-y-auto">
          {NAV_SECTIONS.map((section, si) => (
            <div key={si} className={si > 0 ? 'mt-1' : ''}>
              {section.heading ? (
                <>
                  <button
                    onClick={() => toggleSection(section.heading)}
                    className="w-full flex items-center justify-between px-5 pt-3 pb-1 text-xs font-medium text-text-muted uppercase tracking-wide hover:text-text transition-colors"
                  >
                    <span>{section.heading}</span>
                    <svg
                      className={`w-3 h-3 transition-transform duration-150 ${openSections[section.heading] ? '' : '-rotate-90'}`}
                      fill="none" stroke="currentColor" viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  <div className={`grid transition-all duration-150 ${openSections[section.heading] ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                    <div className="overflow-hidden">
                      {section.items.map(({ to, label }) => (
                        <NavLink key={to} to={to} className={linkClass}>
                          {label}
                          {label === 'Adjustments' && unreadCount > 0 && (
                            <span className="ml-auto bg-danger text-white text-xs rounded-full px-1.5 py-0.5 font-mono">
                              {unreadCount}
                            </span>
                          )}
                        </NavLink>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                section.items.map(({ to, label }) => (
                  <NavLink key={to} to={to} className={linkClass}>
                    {label}
                  </NavLink>
                ))
              )}
            </div>
          ))}
        </nav>

        <div className="px-5 py-4 border-t border-border">
          <p className="text-sm font-medium text-text truncate">{user?.name}</p>
          <p className="text-xs text-text-muted mt-0.5">Owner</p>
          <button onClick={handleLogout} className="text-xs text-text-muted hover:text-text mt-2">
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-12 border-b border-border bg-surface flex items-center justify-between px-6 shrink-0">
          <div />
          <div className="flex items-center gap-4">
            {queueSize > 0 && (
              <button
                onClick={() => setQueueOpen(true)}
                className="text-xs text-warning bg-warning/10 px-2 py-1 rounded font-mono hover:bg-warning/20 transition-colors"
              >
                {queueSize} queued offline
              </button>
            )}
            <NotificationBell />
          </div>
        </header>
        <main className="flex-1 p-6 overflow-auto">
          <Outlet />
        </main>
      </div>

      {queueOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/30 px-4">
          <div className="w-full max-w-sm bg-surface border border-border rounded-lg shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-semibold text-text text-sm">Offline Queue</h3>
              <button onClick={() => setQueueOpen(false)} className="text-text-muted hover:text-text text-xs">Close</button>
            </div>
            {queueEntries.length === 0 ? (
              <p className="text-sm text-text-muted">Queue is empty.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {queueEntries.map((entry) => (
                  <div key={entry.localId} className="flex items-center justify-between text-xs border border-border rounded px-3 py-2 bg-bg">
                    <div>
                      <span className="font-medium text-text capitalize">{entry.type}</span>
                      <span className="text-text-muted ml-2 font-mono">{entry.quantity}</span>
                      <p className="text-text-muted/70 font-mono text-xs">{new Date(entry.queuedAt).toLocaleTimeString()}</p>
                    </div>
                    <button
                      onClick={() => { removeFromQueue(entry.localId); const q = getQueue(); setQueueEntries(q); setQueueSize(q.length) }}
                      className="text-danger hover:underline text-xs ml-3 shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
            <button onClick={handleSyncNow} className="w-full bg-primary text-white py-2 rounded text-sm font-medium">
              Sync Now
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function NotificationBell() {
  const { notifications, unreadCount } = useNotificationStore()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  const goAll = () => { setOpen(false); navigate('/notifications') }

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="relative text-text-muted hover:text-text p-1">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 10-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-danger text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-mono leading-none">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-8 w-80 bg-surface border border-border rounded-lg shadow-lg z-50">
          <div className="px-4 py-3 border-b border-border font-heading font-medium text-sm">Notifications</div>
          {notifications.slice(0, 5).length === 0 ? (
            <p className="px-4 py-4 text-sm text-text-muted">No unread notifications</p>
          ) : (
            notifications.slice(0, 5).map((n) => (
              <div key={n.id} className="px-4 py-3 border-b border-border last:border-0 text-sm text-text">{n.message}</div>
            ))
          )}
          <button onClick={goAll} className="w-full px-4 py-2.5 text-xs text-primary hover:bg-bg text-center border-t border-border">
            View all notifications
          </button>
        </div>
      )}
    </div>
  )
}
