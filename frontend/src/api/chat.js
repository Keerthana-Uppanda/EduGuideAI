import apiClient from './client'

export const fetchSessions = () => apiClient.get('/api/chat/sessions/')
export const createSession = (title = '') => apiClient.post('/api/chat/sessions/', { title })
export const fetchSession = (id) => apiClient.get(`/api/chat/sessions/${id}/`)
export const deleteSession = (id) => apiClient.delete(`/api/chat/sessions/${id}/`)
export const sendMessage = (sessionId, message, categoryFilter = '', language = undefined) =>
  apiClient.post(`/api/chat/sessions/${sessionId}/message/`, {
    message,
    category_filter: categoryFilter,
    ...(language ? { language } : {}),
  })
