import { describe, expect, it } from 'vitest'
import { errMsg, fieldErrors } from '../api/client'

describe('errMsg', () => {
  it('explains a network failure', () => {
    expect(errMsg({ message: 'Network Error' })).toMatch(/backend is running/i)
  })
  it('prefers the API detail', () => {
    expect(errMsg({ response: { status: 503, data: { detail: 'AI not configured', code: 'ai_not_configured' } } })).toBe('AI not configured')
  })
  it('reads the first field error', () => {
    expect(errMsg({ response: { status: 400, data: { password: ['Too short.'] } } })).toBe('password: Too short.')
  })
  it('falls back for HTML error pages', () => {
    expect(errMsg({ response: { status: 500, data: '<html>' + 'x'.repeat(300) } })).toMatch(/something went wrong/i)
  })
  it('maps field errors for forms', () => {
    expect(fieldErrors({ response: { data: { email: ['Bad'], username: ['Taken'] } } })).toEqual({ email: 'Bad', username: 'Taken' })
    expect(fieldErrors({ response: { data: { detail: 'x' } } })).toEqual({})
  })
})
