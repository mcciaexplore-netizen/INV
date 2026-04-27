import apiClient from './client'

// Items
export const getItems = (params) => apiClient.get('/api/items/', { params })
// For dropdowns: bypasses pagination and returns all active items in one response
export const getItemsAll = () => apiClient.get('/api/items/', { params: { all: 'true' } })
export const createItem = (data) => apiClient.post('/api/items/', data)
export const updateItem = (id, data) => apiClient.patch(`/api/items/${id}/`, data)
export const deleteItem = (id) => apiClient.delete(`/api/items/${id}/`)

// Suppliers
export const getSuppliers = () => apiClient.get('/api/suppliers/')
export const createSupplier = (data) => apiClient.post('/api/suppliers/', data)
export const updateSupplier = (id, data) => apiClient.patch(`/api/suppliers/${id}/`, data)
export const deleteSupplier = (id) => apiClient.delete(`/api/suppliers/${id}/`)

// Transactions
export const getTransactions = (params) => apiClient.get('/api/transactions/', { params })
export const createTransaction = (data) => apiClient.post('/api/transactions/', data)
export const deleteTransaction = (id) => apiClient.delete(`/api/transactions/${id}/`)

// Current stock
export const getCurrentStock = (params) => apiClient.get('/api/stock/current/', { params })
