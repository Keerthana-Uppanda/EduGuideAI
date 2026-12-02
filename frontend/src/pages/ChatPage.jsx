import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, ExternalLink, MessageSquarePlus, RotateCcw, Send, ShieldAlert, ShieldCheck, Trash2, User } from 'lucide-react'
import * as chat from '../api/chat'
import { fetchHealth } from '../api/health'
import { errMsg } from '../api/client'
import { useT } from '../i18n'
import { useAuth } from '../context/AuthContext'
import useFetch from '../hooks/useFetch'
import { Alert, Badge, Button, ConfirmDialog, RichText, Skeleton, cx, fmtDate, useToast } from '../components/ui'

const SUGGESTIONS = {
  student: ['What documents do I usually need for a scholarship application?', 'Help me plan a weekly study schedule for my first semester', 'What skills should I build to become a data analyst?', 'What questions should I ask an admissions counsellor?'],
  parent: ['How does college admission work in simple terms?', 'What should I ask about fees before choosing a program?', 'How can I support my child during their first year?', 'What scholarships should we look for?'],
  admin: ['Summarise how sources are verified in this app'],
}

/** Rebuild citation list from stored retrieval context (for older messages). */
function citationsFrom(ctx = []) {
  const seen = new Set()
  return ctx.filter((c) => !seen.has(c.doc_id) && seen.add(c.doc_id)).map((c, i) => ({ index: i + 1, ...c }))
}

function Citations({ citations }) {
  if (!citations.length) return (
    <p className="mt-3 flex items-center gap-1.5 text-xs text-amber-800"><ShieldAlert className="h-3.5 w-3.5" aria-hidden />General guidance - not based on a verified source. Confirm important details with the official office.</p>
  )
  return (
    <div className="mt-3 border-t border-primary-100 pt-2">
      <p className="mb-1.5 text-xs font-semibold text-primary-600">Sources used</p>
      <ul className="space-y-1.5">
        {citations.map((c) => (
          <li key={c.doc_id} className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold text-primary-700">[{c.index}]</span>
            {c.source_url ? <a className="link inline-flex items-center gap-1" href={c.source_url} target="_blank" rel="noreferrer noopener">{c.title}<ExternalLink className="h-3 w-3" aria-hidden /></a> : <span>{c.title}</span>}
            {c.publisher && <span className="text-primary-500">· {c.publisher}</span>}
            {c.verification_status === 'verified'
              ? <Badge tone="success" icon={ShieldCheck}>Verified{c.last_verified_at ? ` ${fmtDate(c.last_verified_at)}` : ''}</Badge>
              : <Badge tone="warning" icon={ShieldAlert}>Unverified</Badge>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Bubble({ m }) {
  const mine = m.role === 'user'
  return (
    <div className={cx('flex gap-3', mine && 'flex-row-reverse')}>
      <div className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', mine ? 'bg-primary-800 text-white' : 'bg-accent-100 text-accent-700')} aria-hidden>
        {mine ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>
      <div className={cx('max-w-[88%] rounded-2xl px-4 py-3 text-sm', mine ? 'rounded-tr-sm bg-primary-800 text-white' : 'rounded-tl-sm border border-warm-200 bg-white shadow-card')}>
        <span className="sr-only">{mine ? 'You said:' : 'Assistant said:'}</span>
        {mine ? <p className="whitespace-pre-wrap">{m.content}</p> : <><RichText text={m.content} /><Citations citations={m.citations ?? citationsFrom(m.rag_context)} /></>}
      </div>
    </div>
  )
}

export default function ChatPage() {
  const { t, lang } = useT()
  const { role } = useAuth()
  const toast = useToast()
  const { data: health } = useFetch(fetchHealth)
  const { data: sessions, setData: setSessions, reload: reloadSessions } = useFetch(chat.fetchSessions)
  const [active, setActive] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null) // {text, code, message}
  const [loadingSession, setLoadingSession] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [showList, setShowList] = useState(false)
  const endRef = useRef(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, sending])

  const open = useCallback(async (id) => {
    setActive(id); setError(null); setShowList(false)
    if (!id) { setMessages([]); return }
    setLoadingSession(true)
    try { setMessages((await chat.fetchSession(id)).data.messages) } catch (e) { setError({ message: errMsg(e) }) } finally { setLoadingSession(false) }
  }, [])

  const send = async (text) => {
    const body = (text ?? input).trim()
    if (!body || sending) return
    setSending(true); setError(null)
    try {
      let id = active
      if (!id) { const s = (await chat.createSession()).data; id = s.id; setActive(id) }
      setMessages((m) => [...m, { id: `tmp-${Date.now()}`, role: 'user', content: body }])
      setInput('')
      const res = (await chat.sendMessage(id, body, '', lang)).data
      setMessages((m) => [...m.filter((x) => !String(x.id).startsWith('tmp-')), res.user_message, { ...res.assistant_message, citations: res.citations }])
      reloadSessions()
    } catch (e) {
      setMessages((m) => m.filter((x) => !String(x.id).startsWith('tmp-')))
      setInput(body)
      setError({ text: body, code: e.response?.data?.code, message: errMsg(e) })
    } finally { setSending(false) }
  }

  const removeSession = async () => {
    try {
      await chat.deleteSession(confirm)
      setSessions((s) => s.filter((x) => x.id !== confirm))
      if (active === confirm) open(null)
      toast.push('Conversation deleted')
    } catch (e) { toast.push(errMsg(e), 'error') }
    setConfirm(null)
  }

  const aiDown = health && !health.gemini_configured
  const list = (
    <div className="flex h-full flex-col">
      <Button variant="secondary" icon={MessageSquarePlus} className="mb-3 w-full" onClick={() => open(null)}>New conversation</Button>
      <ul className="flex-1 space-y-1 overflow-y-auto">
        {(sessions || []).map((s) => (
          <li key={s.id} className={cx('group flex items-center gap-1 rounded-lg', active === s.id ? 'bg-primary-100' : 'hover:bg-primary-50')}>
            <button onClick={() => open(s.id)} className="min-h-[44px] flex-1 truncate px-3 py-2 text-left text-sm" aria-current={active === s.id}>{s.title || 'Conversation'}</button>
            <button onClick={() => setConfirm(s.id)} aria-label={`Delete conversation ${s.title}`} className="rounded p-2 text-primary-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
        {sessions && sessions.length === 0 && <li className="px-2 text-sm text-primary-500">No conversations yet.</li>}
      </ul>
    </div>
  )

  return (
    <div className="grid h-[calc(100vh-9.5rem)] min-h-[480px] gap-4 lg:h-[calc(100vh-4rem)] lg:grid-cols-[260px_1fr]">
      <aside className="card hidden overflow-hidden p-3 lg:block" aria-label="Conversations">{list}</aside>
      <section className="card flex min-h-0 flex-col p-0" aria-label="Assistant">
        <div className="flex items-center justify-between gap-2 border-b border-warm-200 px-4 py-3">
          <div>
            <h1 className="text-lg font-semibold">{t('nav.assistant')}</h1>
            <p className="flex items-center gap-1.5 text-xs text-primary-500">
              <span className={cx('h-2 w-2 rounded-full', !health ? 'bg-primary-200' : health.gemini_configured ? 'bg-emerald-500' : 'bg-amber-500')} aria-hidden />
              {!health ? 'Checking AI service…' : health.gemini_configured ? 'AI available' : 'AI not configured'}
              {health && <span>· search: {health.retrieval_mode}</span>}
            </p>
          </div>
          <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setShowList(!showList)}>History</Button>
        </div>
        {showList && <div className="max-h-64 overflow-y-auto border-b border-warm-200 p-3 lg:hidden">{list}</div>}

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5" aria-live="polite">
          <div className="mx-auto max-w-3xl space-y-5">
            {aiDown && (
              <Alert type="warning" title="The AI assistant is not configured yet">
                {role === 'admin'
                  ? <>Add <code>GEMINI_API_KEY</code> to <code>backend/.env</code> and restart Django. The rest of the app works without it.</>
                  : <>An administrator needs to add the Gemini API key. You can still use programs, scholarships, careers and your planner.</>}
              </Alert>
            )}
            {loadingSession && <Skeleton className="h-24 w-full" />}
            {!loadingSession && messages.length === 0 && (
              <div className="py-6 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent-100 text-accent-700"><Bot className="h-6 w-6" aria-hidden /></div>
                <h2 className="text-xl font-semibold">How can I help today?</h2>
                <p className="mx-auto mt-1 max-w-md text-sm text-primary-600">Ask about courses, careers, scholarships or study plans. I cite my sources and tell you when I don't have verified information.</p>
                <div className="mx-auto mt-5 grid max-w-2xl gap-2 sm:grid-cols-2">
                  {(SUGGESTIONS[role] || SUGGESTIONS.student).map((s) => (
                    <button key={s} onClick={() => send(s)} disabled={sending} className="rounded-xl border border-primary-200 bg-white p-3 text-left text-sm hover:border-accent-500 hover:bg-accent-50 disabled:opacity-50">{s}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => <Bubble key={m.id} m={m} />)}
            {sending && <div className="flex items-center gap-3 text-sm text-primary-500" role="status"><Bot className="h-5 w-5 animate-pulse text-accent-600" aria-hidden />Thinking…</div>}
            {error && (
              <Alert type="error" title={error.code === 'ai_not_configured' ? 'AI not configured' : 'Could not get an answer'}>
                {error.message}
                {error.text && error.code !== 'ai_not_configured' && <button onClick={() => send(error.text)} className="ml-2 inline-flex items-center gap-1 font-semibold underline"><RotateCcw className="h-3 w-3" aria-hidden />{t('common.retry')}</button>}
              </Alert>
            )}
            <div ref={endRef} />
          </div>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); send() }} className="border-t border-warm-200 p-3">
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <label htmlFor="chat-input" className="sr-only">Your message</label>
            <textarea id="chat-input" rows={1} maxLength={4000} value={input} onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
              placeholder="Type your question… (Enter to send, Shift+Enter for a new line)" className="input max-h-40 flex-1 resize-none" />
            <Button type="submit" loading={sending} disabled={!input.trim()} icon={Send} aria-label="Send message"><span className="hidden sm:inline">Send</span></Button>
          </div>
          <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-primary-400">AI can make mistakes. Check fees, deadlines and eligibility with the institution. <Link className="underline" to="/sources">View sources</Link></p>
        </form>
      </section>
      <ConfirmDialog open={!!confirm} title="Delete conversation?" message="This permanently deletes the conversation and its messages." onConfirm={removeSession} onClose={() => setConfirm(null)} />
    </div>
  )
}
