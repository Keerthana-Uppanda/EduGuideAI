import apiClient from './client'

export const fetchDocuments = (category = '') =>
  apiClient.get('/api/documents/', { params: category ? { category } : {} })
/** `payload` is a plain object (text source / URL ingestion) or a FormData (file upload). */
export const createDocument = (payload) => apiClient.post('/api/documents/', payload)
export const updateDocument = (id, data) => apiClient.patch(`/api/documents/${id}/`, data)
export const deleteDocument = (id) => apiClient.delete(`/api/documents/${id}/`)
export const indexDocument = (id) => apiClient.post(`/api/documents/${id}/index/`)
export const verifyDocument = (id, status) => apiClient.post(`/api/documents/${id}/verify/`, { status })
export const fetchRagStats = () => apiClient.get('/api/rag/stats/')
