import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../stores/authStore'
import { logout } from '../../api/auth'
import apiClient from '../../api/client'
import { useState, useEffect } from 'react'

const ROUTE_LABELS = {
  '/dashboard': 'Dashboard',
  '/items': 'Items',
  '/stock/in': 'Stock In',
  '/stock/out': 'Stock Out',
  '/stock/fg': 'FG Inward',
  '/stock/dispatch': 'Dispatch',
  '/stock/current': 'Current Stock',
  '/stock/log': 'Transaction Log',
  '/requisitions/raise': 'Raise Request',
  '/requisitions/mine': 'My Requests',
  '/my-activity': 'My Activity',
  '/users': 'Team',
}

const STORAGE_KEY = 'nav_open_supervisor'

function linkClass({ isActive }) {
  return `flex items-center px-5 py-2 text-sm transition-colors ${
    isActive
      ? 'bg-primary text-white font-medium'
      : 'text-text-muted hover:bg-border/30 hover:text-text'
  }`
}

export default function SupervisorLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout: storeLogout } = useAuthStore()
  const queryClient = useQueryClient()

  const NAV_SECTIONS = [
    {
      heading: null,
      items: [
        { to: '/dashboard', label: 'Dashboard' },
        { to: '/items', label: 'Items' },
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
      heading: 'Requests',
      items: [
        { to: '/requisitions/raise', label: 'Raise Request' },
        { to: '/requisitions/mine', label: 'My Requests' },
      ],
    },
    {
      heading: 'Activity',
      items: [
        { to: '/my-activity', label: 'My Activity' },
      ],
    },
    ...(user?.um_access_granted
      ? [{ heading: 'Team', items: [{ to: '/users', label: 'Members' }] }]
      : []),
  ]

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

  useEffect(() => {
    const syncProfile = () =>
      apiClient.get('/api/auth/me/')
        .then(({ data }) => useAuthStore.getState().setUser(data))
        .catch(() => {})
    syncProfile()
    const interval = setInterval(syncProfile, 15_000)
    const onVisibility = () => { if (document.visibilityState === 'visible') syncProfile() }
    document.addEventListener('visibilitychange', onVisibility)
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', onVisibility) }
  }, [])

  const handleLogout = async () => {
    await logout().catch(() => {})
    queryClient.clear()
    storeLogout()
    navigate('/login')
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
                        <NavLink key={to} to={to} className={linkClass}>{label}</NavLink>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                section.items.map(({ to, label }) => (
                  <NavLink key={to} to={to} className={linkClass}>{label}</NavLink>
                ))
              )}
            </div>
          ))}
        </nav>

        <div className="px-5 py-4 border-t border-border">
          <p className="text-sm font-medium text-text truncate">{user?.name}</p>
          <p className="text-xs text-text-muted mt-0.5">Supervisor</p>
          <button onClick={handleLogout} className="text-xs text-text-muted hover:text-text mt-2">
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-12 border-b border-border bg-surface flex items-center px-6 shrink-0">
          <span className="font-heading font-medium text-sm text-text">
            {ROUTE_LABELS[location.pathname] ?? ''}
          </span>
        </header>
        <main className="flex-1 p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
