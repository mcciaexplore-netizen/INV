import { useAuthStore } from '../../stores/authStore'
import OwnerLayout from './OwnerLayout'
import SupervisorLayout from './SupervisorLayout'
import StaffLayout from './StaffLayout'

export default function RoleLayout() {
  const user = useAuthStore((s) => s.user)
  if (user?.role === 'owner') return <OwnerLayout />
  if (user?.role === 'supervisor') return <SupervisorLayout />
  return <StaffLayout />
}
