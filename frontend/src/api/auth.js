import apiClient from './client'

export const register = (data) => apiClient.post('/api/auth/register/', data)
export const login = (data) => apiClient.post('/api/auth/login/', data)
export const logout = () => apiClient.post('/api/auth/logout/')
export const fetchMe = () => apiClient.get('/api/auth/me/')
export const fetchProfile = () => apiClient.get('/api/auth/profile/')
export const updateProfile = (data) => apiClient.patch('/api/auth/profile/', data)
