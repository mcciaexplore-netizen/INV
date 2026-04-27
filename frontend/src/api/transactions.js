import apiClient from './client'

export const getTransactions = (params) => apiClient.get('/api/transactions/', { params })
