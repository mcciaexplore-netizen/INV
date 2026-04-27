import apiClient from './client'

export const getUsers = () => apiClient.get('/api/users/')
export const inviteUser = (data) => apiClient.post('/api/users/invite/', data)
export const deactivateUser = (id) => apiClient.patch(`/api/users/${id}/deactivate/`)
export const reactivateUser = (id) => apiClient.patch(`/api/users/${id}/reactivate/`)
export const toggleUmAccess = (id) => apiClient.patch(`/api/users/${id}/toggle-um-access/`)
export const resetUserPassword = (id) => apiClient.patch(`/api/users/${id}/reset-password/`)
export const deleteUser = (id) => apiClient.delete(`/api/users/${id}/`)
