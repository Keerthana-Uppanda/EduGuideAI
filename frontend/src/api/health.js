import apiClient from './client'

export const fetchHealth = () => apiClient.get('/api/health/')
