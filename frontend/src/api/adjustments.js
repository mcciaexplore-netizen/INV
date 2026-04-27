import apiClient from './client'

export const getAdjustments = (params) => apiClient.get('/api/adjustments/', { params })
export const createAdjustment = (data) => apiClient.post('/api/adjustments/', data)
export const approveAdjustment = (id) => apiClient.patch(`/api/adjustments/${id}/approve/`)
export const rejectAdjustment = (id) => apiClient.patch(`/api/adjustments/${id}/reject/`)
