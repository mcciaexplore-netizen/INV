import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'

export default function RoleRoute({ allowedRoles, check }) {
  const user = useAuthStore((s) => s.user)
  const allowed = check ? check(user) : allowedRoles?.includes(user?.role)
  if (!user || !allowed) {
    const home = user?.role === 'owner' ? '/dashboard'
      : user?.role === 'staff' ? '/stock/in'
      : '/requisitions/mine'
    return <Navigate to={home} replace />
  }
  return <Outlet />
}
