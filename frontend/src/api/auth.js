import apiClient from './client'

export const login = (identifier, password) =>
  apiClient.post('/api/auth/login/', { identifier, password })

export const refreshToken = () =>
  apiClient.post('/api/auth/refresh/')

export const logout = () =>
  apiClient.post('/api/auth/logout/')

export const requestPasswordReset = (email) =>
  apiClient.post('/api/auth/password-reset/request/', { email })

export const confirmPasswordReset = (token, password) =>
  apiClient.post('/api/auth/password-reset/confirm/', { token, password })

export const setFirstPassword = (token, password) =>
  apiClient.post('/api/auth/first-login/set-password/', { token, password })
