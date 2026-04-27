import apiClient from './client'

export const getRequisitions = (params) => apiClient.get('/api/requisitions/', { params })
export const createRequisition = (data) => apiClient.post('/api/requisitions/', data)
export const fulfilRequisition = (id) => apiClient.patch(`/api/requisitions/${id}/fulfil/`)
export const cancelRequisition = (id) => apiClient.patch(`/api/requisitions/${id}/cancel/`)
