import apiClient from './client'

export const adminUsers = (q = '') => apiClient.get('/api/admin/users/', { params: q ? { q } : {} })
export const adminUpdateUser = (id, data) => apiClient.patch(`/api/admin/users/${id}/`, data)
export const adminStats = () => apiClient.get('/api/admin/stats/')
export const adminAiHealth = (live = false) => apiClient.get('/api/admin/ai-health/', { params: live ? { live: 1 } : {} })
export const adminErrors = () => apiClient.get('/api/admin/errors/')
export const adminEvaluation = () => apiClient.get('/api/admin/evaluation/')
