import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import en from './en'
import hi from './hi'

const DICTS = { en, hi }
const LanguageContext = createContext({ lang: 'en', setLang: () => {}, t: (k) => en[k] || k })

export function LanguageProvider({ children, initial }) {
  const [lang, setLangState] = useState(() => initial || localStorage.getItem('eduguide_lang') || 'en')

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((l) => {
    setLangState(l)
    try { localStorage.setItem('eduguide_lang', l) } catch { /* storage unavailable */ }
  }, [])

  const t = useCallback((key, fallback) => DICTS[lang]?.[key] ?? en[key] ?? fallback ?? key, [lang])
  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export const useT = () => useContext(LanguageContext)
