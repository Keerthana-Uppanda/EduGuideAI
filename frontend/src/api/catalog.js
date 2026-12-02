import apiClient from './client'

/** kind: programs | scholarships | careers | resources */
export const listItems = (kind, params = {}) => apiClient.get(`/api/${kind}/`, { params })
export const getItem = (kind, id) => apiClient.get(`/api/${kind}/${id}/`)
export const createItem = (kind, data) => apiClient.post(`/api/${kind}/`, data)
export const updateItem = (kind, id, data) => apiClient.patch(`/api/${kind}/${id}/`, data)
export const deleteItem = (kind, id) => apiClient.delete(`/api/${kind}/${id}/`)
export const verifyItem = (kind, id, status) => apiClient.post(`/api/${kind}/${id}/verify/`, { status })
export const compareItems = (kind, ids) => apiClient.get(`/api/${kind}/compare/`, { params: { ids: ids.join(',') } })
export const facets = (kind) => apiClient.get(`/api/${kind}/facets/`)
export const skillGap = (careerId) => apiClient.get(`/api/careers/${careerId}/skill-gap/`)
