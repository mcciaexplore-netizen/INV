import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../stores/authStore'
import { getBusiness } from '../api/business'

export default function ProtectedRoute() {
  const accessToken = useAuthStore((s) => s.accessToken)
  const user = useAuthStore((s) => s.user)
  const location = useLocation()

  const { data: business, isLoading } = useQuery({
    queryKey: ['business'],
    queryFn: () => getBusiness().then((r) => r.data),
    // Only fetch when the owner is logged in — other roles don't need this check
    enabled: !!accessToken && user?.role === 'owner',
    staleTime: 60_000,
  })

  if (!accessToken) return <Navigate to="/login" replace />

  // For owners: wait for the business record, then enforce onboarding
  if (user?.role === 'owner') {
    if (isLoading) return <div className="min-h-screen bg-bg" />

    const onOnboarding = location.pathname === '/onboarding'
    if (business && !business.wizard_completed && !onOnboarding) {
      return <Navigate to="/onboarding" replace />
    }
    // If already completed onboarding but navigating back to it, redirect to dashboard
    if (business?.wizard_completed && onOnboarding) {
      return <Navigate to="/dashboard" replace />
    }
  }

  return <Outlet />
}
