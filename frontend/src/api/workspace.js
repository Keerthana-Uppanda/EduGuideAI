import apiClient from './client'

export const fetchDashboard = () => apiClient.get('/api/dashboard/')
export const listSaved = (kind) => apiClient.get('/api/saved/', { params: kind ? { kind } : {} })
export const saveItem = (kind, object_id) => apiClient.post('/api/saved/', { kind, object_id })
export const updateSaved = (id, data) => apiClient.patch(`/api/saved/${id}/`, data)
export const removeSaved = (id) => apiClient.delete(`/api/saved/${id}/`)
export const fetchWorkspace = () => apiClient.get('/api/workspace/')
export const updateWorkspace = (data) => apiClient.patch('/api/workspace/', data)
export const fetchReport = () => apiClient.get('/api/workspace/report/')

// planner
export const listTasks = (params = {}) => apiClient.get('/api/tasks/', { params })
export const createTask = (data) => apiClient.post('/api/tasks/', data)
export const updateTask = (id, data) => apiClient.patch(`/api/tasks/${id}/`, data)
export const deleteTask = (id) => apiClient.delete(`/api/tasks/${id}/`)
export const listRoadmaps = () => apiClient.get('/api/roadmaps/')
export const createRoadmap = (data) => apiClient.post('/api/roadmaps/', data)
export const updateRoadmap = (id, data) => apiClient.patch(`/api/roadmaps/${id}/`, data)
export const deleteRoadmap = (id) => apiClient.delete(`/api/roadmaps/${id}/`)
export const roadmapFromCareer = (career_id, target_date) =>
  apiClient.post('/api/roadmaps/from-career/', { career_id, ...(target_date ? { target_date } : {}) })
export const createMilestone = (data) => apiClient.post('/api/milestones/', data)
export const updateMilestone = (id, data) => apiClient.patch(`/api/milestones/${id}/`, data)
export const deleteMilestone = (id) => apiClient.delete(`/api/milestones/${id}/`)

// resume
export const listResumes = () => apiClient.get('/api/resume/')
export const analyseResume = (formData) => apiClient.post('/api/resume/', formData)
export const deleteResume = (id) => apiClient.delete(`/api/resume/${id}/`)

// parent consent
export const listConsents = () => apiClient.get('/api/consents/')
export const requestConsent = (student) => apiClient.post('/api/consents/request/', { student })
export const respondConsent = (id, data) => apiClient.post(`/api/consents/${id}/respond/`, data)
export const updateConsent = (id, data) => apiClient.patch(`/api/consents/${id}/update/`, data)
export const revokeConsent = (id) => apiClient.post(`/api/consents/${id}/revoke/`)
export const fetchSharedView = (id) => apiClient.get(`/api/parent/students/${id}/`)
