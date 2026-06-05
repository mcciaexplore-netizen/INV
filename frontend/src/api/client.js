import axios from 'axios'
import { useAuthStore } from '../stores/authStore'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000',
  withCredentials: true, // sends HttpOnly refresh token cookie
})

// Attach access token to every request
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let isRefreshing = false
let refreshSubscribers = []

function onTokenRefreshed(token) {
  refreshSubscribers.forEach((cb) => cb(token))
  refreshSubscribers = []
}

// On 401: refresh once, retry, or redirect to login
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    // Skip refresh-retry for the login endpoint — a 401 there means wrong credentials,
    // not an expired token, so we let it propagate to the caller's catch block.
    const url = originalRequest.url || ''
    if (error.response?.status === 401 && !originalRequest._retry && !url.endsWith('/auth/login/')) {
      if (isRefreshing) {
        return new Promise((resolve) => {
          refreshSubscribers.push((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`
            resolve(apiClient(originalRequest))
          })
        })
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        const { data } = await axios.post(
          `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}/api/auth/refresh/`,
          {},
          { withCredentials: true }
        )
        const newToken = data.access
        useAuthStore.getState().setAccessToken(newToken)
        onTokenRefreshed(newToken)
        isRefreshing = false
        originalRequest.headers.Authorization = `Bearer ${newToken}`
        return apiClient(originalRequest)
      } catch (refreshError) {
        isRefreshing = false
        const rd = refreshError.response?.data
        if (rd?.deactivated_by_name) {
          sessionStorage.setItem('deactivation_notice', JSON.stringify({
            name: rd.deactivated_by_name,
            role: rd.deactivated_by_role,
            created_at: Date.now(),
          }))
        }
        useAuthStore.getState().logout()
        window.location.href = '/login'
        return Promise.reject(error)
      }
    }

    return Promise.reject(error)
  }
)

export default apiClient
