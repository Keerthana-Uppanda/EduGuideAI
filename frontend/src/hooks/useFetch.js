import { useCallback, useEffect, useRef, useState } from 'react'
import { errMsg } from '../api/client'

/** Run an async API call on mount / when deps change. Returns {data, loading, error, reload, setData}. */
export default function useFetch(fn, deps = [], { select = (r) => r.data, enabled = true } = {}) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState('')
  const alive = useRef(true)
  const fnRef = useRef(fn)
  fnRef.current = fn

  const run = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fnRef.current()
      if (alive.current) setData(select(res))
    } catch (e) {
      if (alive.current) setError(errMsg(e))
    } finally {
      if (alive.current) setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    alive.current = true
    if (enabled) run()
    return () => { alive.current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps])

  return { data, loading, error, reload: run, setData }
}
