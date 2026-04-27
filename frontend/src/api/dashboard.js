import apiClient from './client'

export const getDashboardSummary = () => apiClient.get('/api/dashboard/summary/')
export const getNotifications = (all = false) => apiClient.get('/api/notifications/', { params: all ? { all: 1 } : {} })
export const markNotificationRead = (id) => apiClient.patch(`/api/notifications/${id}/read/`)
export const getAuditLog = (params) => apiClient.get('/api/audit-log/', { params })
export const getMyAuditLog = () => apiClient.get('/api/audit-log/mine/')
