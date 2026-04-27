import { Outlet } from 'react-router-dom'

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-bg flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="font-heading text-2xl font-semibold text-text">Inventory</h1>
          <p className="text-text-muted text-sm mt-1">MSME Stock Management</p>
        </div>
        <div className="bg-surface border border-border rounded-lg p-6 shadow-sm">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
