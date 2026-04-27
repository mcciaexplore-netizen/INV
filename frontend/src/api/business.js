import apiClient from './client'

export const getBusiness = () => apiClient.get('/api/business/')
export const updateBusiness = (data) => apiClient.patch('/api/business/', data)
export const uploadLogo = (file) => {
  const form = new FormData()
  form.append('logo', file)
  return apiClient.post('/api/business/logo/', form)
}
