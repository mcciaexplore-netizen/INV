import axios from 'axios'
import { useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'

// Layouts
import OwnerLayout from './components/layouts/OwnerLayout'
import StaffLayout from './components/layouts/StaffLayout'
import SupervisorLayout from './components/layouts/SupervisorLayout'
import AuthLayout from './components/layouts/AuthLayout'
import RoleLayout from './components/layouts/RoleLayout'

// Route guards
import ProtectedRoute from './components/ProtectedRoute'
import RoleRoute from './components/RoleRoute'
import ErrorBoundary from './components/ErrorBoundary'

// Auth pages
import LoginPage from './pages/auth/LoginPage'
import PinPage from './pages/auth/PinPage'
import SetPasswordPage from './pages/auth/SetPasswordPage'
import ResetPasswordPage from './pages/auth/ResetPasswordPage'

// Owner pages
import DashboardPage from './pages/owner/DashboardPage'
import ItemsPage from './pages/owner/ItemsPage'
import SuppliersPage from './pages/owner/SuppliersPage'
import AuditLogPage from './pages/owner/AuditLogPage'
import SettingsPage from './pages/owner/SettingsPage'
import UsersPage from './pages/owner/UsersPage'
import RequisitionsOwnerPage from './pages/owner/RequisitionsOwnerPage'
import AdjustmentsOwnerPage from './pages/owner/AdjustmentsOwnerPage'
import TransactionLogPage from './pages/owner/TransactionLogPage'
import NotificationsPage from './pages/owner/NotificationsPage'

// Staff pages
import StockInPage from './pages/staff/StockInPage'
import StockOutPage from './pages/staff/StockOutPage'
import FGInwardPage from './pages/staff/FGInwardPage'
import DispatchPage from './pages/staff/DispatchPage'
import CurrentStockPage from './pages/staff/CurrentStockPage'
import MyActivityPage from './pages/staff/MyActivityPage'
import AdjustmentFlagPage from './pages/staff/AdjustmentFlagPage'

// Supervisor pages
import RaiseRequisitionPage from './pages/supervisor/RaiseRequisitionPage'
import MyRequisitionsPage from './pages/supervisor/MyRequisitionsPage'

// Onboarding
import OnboardingPage from './pages/OnboardingPage'

import { useAuthStore } from './stores/authStore'
import { syncQueue } from './utils/offlineQueue'
import { hasPin } from './utils/pin'
import apiClient from './api/client'
import ToastContainer from './components/ToastContainer'

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

function AuthBootstrapper({ children }) {
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping)
  const setBootstrapping = useAuthStore((s) => s.setBootstrapping)

  useEffect(() => {
    axios
      .post(`${API_BASE}/api/auth/refresh/`, {}, { withCredentials: true })
      .then(({ data }) => {
        useAuthStore.getState().setAccessToken(data.access)
        return apiClient.get('/api/auth/me/')
      })
      .then(({ data: user }) => {
        useAuthStore.getState().login(useAuthStore.getState().accessToken, user)
      })
      .catch(() => {
        useAuthStore.getState().logout()
        // If PIN is set the user previously logged in on this device — send them to PIN page
        if (hasPin()) {
          window.location.replace('/pin')
        }
      })
      .finally(() => {
        setBootstrapping(false)
      })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (isBootstrapping) return <div className="min-h-screen bg-bg" />
  return children
}

function PublicOnlyRoute() {
  const accessToken = useAuthStore((s) => s.accessToken)
  const user = useAuthStore((s) => s.user)
  if (!accessToken) return <Outlet />
  if (user?.role === 'owner') return <Navigate to="/dashboard" replace />
  if (user?.role === 'staff') return <Navigate to="/stock/in" replace />
  return <Navigate to="/requisitions/mine" replace />
}

export default function App() {
  useEffect(() => {
    const doSync = () => syncQueue(apiClient)
    doSync()
    window.addEventListener('online', doSync)
    return () => window.removeEventListener('online', doSync)
  }, [])

  return (
    <BrowserRouter>
      <AuthBootstrapper>
        <ErrorBoundary>
          <ToastContainer />
          <Routes>
            {/* Public auth routes — redirect away if already authenticated */}
            <Route element={<PublicOnlyRoute />}>
              <Route element={<AuthLayout />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/pin" element={<PinPage />} />
                <Route path="/setup-account" element={<SetPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
              </Route>
            </Route>

            {/* Onboarding — owner only */}
            <Route element={<ProtectedRoute />}>
              <Route element={<RoleRoute allowedRoles={['owner']} />}>
                <Route path="/onboarding" element={<OnboardingPage />} />
              </Route>
            </Route>

            {/* Owner-only routes */}
            <Route element={<ProtectedRoute />}>
              <Route element={<RoleRoute allowedRoles={['owner']} />}>
                <Route element={<OwnerLayout />}>
                  <Route path="/suppliers" element={<SuppliersPage />} />
                  <Route path="/requisitions" element={<RequisitionsOwnerPage />} />
                  <Route path="/adjustments" element={<AdjustmentsOwnerPage />} />
                  <Route path="/audit-log" element={<AuditLogPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                </Route>
              </Route>
            </Route>

            {/* Owner + Supervisor: dashboard, items, requisition flows */}
            <Route element={<ProtectedRoute />}>
              <Route element={<RoleRoute allowedRoles={['owner', 'supervisor']} />}>
                <Route element={<RoleLayout />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/items" element={<ItemsPage />} />
                  <Route path="/requisitions/raise" element={<RaiseRequisitionPage />} />
                  <Route path="/requisitions/mine" element={<MyRequisitionsPage />} />
                </Route>
              </Route>
            </Route>

            {/* Owner + Supervisor + Staff: stock operations & current stock view */}
            <Route element={<ProtectedRoute />}>
              <Route element={<RoleRoute allowedRoles={['owner', 'supervisor', 'staff']} />}>
                <Route element={<RoleLayout />}>
                  <Route path="/stock/in" element={<StockInPage />} />
                  <Route path="/stock/out" element={<StockOutPage />} />
                  <Route path="/stock/fg" element={<FGInwardPage />} />
                  <Route path="/stock/dispatch" element={<DispatchPage />} />
                  <Route path="/stock/current" element={<CurrentStockPage />} />
                  <Route path="/stock/log" element={<TransactionLogPage />} />
                </Route>
              </Route>
            </Route>

            {/* Supervisor + Staff: personal activity log */}
            <Route element={<ProtectedRoute />}>
              <Route element={<RoleRoute allowedRoles={['supervisor', 'staff']} />}>
                <Route element={<RoleLayout />}>
                  <Route path="/my-activity" element={<MyActivityPage />} />
                </Route>
              </Route>
            </Route>

            {/* Owner + Staff: adjustment flagging */}
            <Route element={<ProtectedRoute />}>
              <Route element={<RoleRoute allowedRoles={['owner', 'staff']} />}>
                <Route element={<RoleLayout />}>
                  <Route path="/adjustments/flag" element={<AdjustmentFlagPage />} />
                </Route>
              </Route>
            </Route>

            {/* Legacy redirect: bookmarked /stock/view → /stock/current */}
            <Route path="/stock/view" element={<Navigate to="/stock/current" replace />} />

            {/* Team management — owner or supervisor with UM access */}
            <Route element={<ProtectedRoute />}>
              <Route
                element={
                  <RoleRoute
                    check={(u) =>
                      u?.role === 'owner' ||
                      (u?.role === 'supervisor' && u?.um_access_granted)
                    }
                  />
                }
              >
                <Route element={<RoleLayout />}>
                  <Route path="/users" element={<UsersPage />} />
                </Route>
              </Route>
            </Route>

            {/* Default redirect */}
            <Route path="/" element={<RootRedirect />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </AuthBootstrapper>
    </BrowserRouter>
  )
}

function RootRedirect() {
  const user = useAuthStore((s) => s.user)
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'owner') return <Navigate to="/dashboard" replace />
  if (user.role === 'staff') return <Navigate to="/stock/in" replace />
  return <Navigate to="/requisitions/mine" replace />
}
