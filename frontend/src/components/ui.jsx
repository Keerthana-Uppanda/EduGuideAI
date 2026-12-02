/**
 * EDUguide design system - every reusable UI primitive lives here so pages stay consistent.
 * Tokens (colours, radii, shadows) are defined in tailwind.config.js and index.css.
 */
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Info, Loader2, Search, ShieldAlert, ShieldCheck, X,
} from 'lucide-react'

export const cx = (...c) => c.filter(Boolean).join(' ')

// ── Buttons ──────────────────────────────────────────────────────────────────
export function Button({ variant = 'primary', size, loading, icon: Icon, children, className, ...rest }) {
  return (
    <button
      className={cx(`btn-${variant}`, size === 'sm' && 'btn-sm', className)}
      disabled={loading || rest.disabled}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : Icon && <Icon className="h-4 w-4" aria-hidden />}
      {children}
    </button>
  )
}

// ── Layout ───────────────────────────────────────────────────────────────────
export const Card = ({ className, hover, children, as: Tag = 'div', ...rest }) => (
  <Tag className={cx('card', hover && 'card-hover', className)} {...rest}>{children}</Tag>
)

export function PageHeader({ title, subtitle, actions, breadcrumbs }) {
  return (
    <header className="mb-6">
      {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-primary-950">{title}</h1>
          {subtitle && <p className="mt-1 max-w-2xl text-sm sm:text-base text-primary-600">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}

export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-2">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-primary-500">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3 w-3" aria-hidden />}
            {it.to ? <Link className="hover:text-accent-700 hover:underline" to={it.to}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  )
}

// ── Badges ───────────────────────────────────────────────────────────────────
const BADGE_TONES = {
  neutral: 'bg-primary-50 text-primary-700',
  accent: 'bg-accent-100 text-accent-800',
  success: 'bg-emerald-100 text-emerald-800',
  warning: 'bg-amber-100 text-amber-900',
  danger: 'bg-red-100 text-red-800',
  info: 'bg-sky-100 text-sky-800',
}
export const Badge = ({ tone = 'neutral', icon: Icon, children, className }) => (
  <span className={cx('badge', BADGE_TONES[tone], className)}>
    {Icon && <Icon className="h-3 w-3" aria-hidden />}
    {children}
  </span>
)

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '')

/** Verification + sample-data indicators shown on every catalogue record. */
export function SourceMeta({ item }) {
  const verified = item.verification_status === 'verified'
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {verified ? (
        <Badge tone="success" icon={ShieldCheck}>Verified{item.last_verified_at ? ` · ${fmtDate(item.last_verified_at)}` : ''}</Badge>
      ) : (
        <Badge tone="warning" icon={ShieldAlert}>Unverified - confirm on the official site</Badge>
      )}
      {item.is_demo && <Badge tone="info">Sample data</Badge>}
    </div>
  )
}

// ── Alerts & toasts ──────────────────────────────────────────────────────────
const ALERT_STYLES = {
  error: ['bg-red-50 border-red-200 text-red-900', AlertCircle],
  success: ['bg-emerald-50 border-emerald-200 text-emerald-900', CheckCircle2],
  warning: ['bg-amber-50 border-amber-200 text-amber-900', AlertCircle],
  info: ['bg-sky-50 border-sky-200 text-sky-900', Info],
}
export function Alert({ type = 'info', title, children, onRetry, className }) {
  const [style, Icon] = ALERT_STYLES[type] || ALERT_STYLES.info
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={cx('flex gap-3 rounded-lg border p-3 text-sm', style, className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
      {onRetry && <button onClick={onRetry} className="shrink-0 font-semibold underline">Try again</button>}
    </div>
  )
}

const ToastContext = createContext({ push: () => {} })
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const push = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).slice(2)
    setToasts((t) => [...t, { id, message, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
  }, [])
  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div aria-live="polite" className="fixed inset-x-0 bottom-20 z-[100] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:pr-6 pointer-events-none">
        {toasts.map((t) => (
          <div key={t.id} className={cx('pointer-events-auto flex max-w-sm items-center gap-2 rounded-lg px-4 py-3 text-sm text-white shadow-pop',
            t.type === 'error' ? 'bg-red-700' : 'bg-primary-900')}>
            {t.type === 'error' ? <AlertCircle className="h-4 w-4" aria-hidden /> : <CheckCircle2 className="h-4 w-4 text-accent-300" aria-hidden />}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// ── Forms ────────────────────────────────────────────────────────────────────
export function Field({ label, help, error, required, children, htmlFor }) {
  return (
    <div>
      {label && <label htmlFor={htmlFor} className="label">{label}{required && <span className="text-red-600" aria-hidden> *</span>}</label>}
      {children}
      {help && !error && <p className="help">{help}</p>}
      {error && <p role="alert" className="mt-1 text-xs font-medium text-red-700">{error}</p>}
    </div>
  )
}

export function TextField({ label, help, error, required, className, ...rest }) {
  const id = useId()
  return (
    <Field label={label} help={help} error={error} required={required} htmlFor={id}>
      <input id={id} className={cx('input', error && 'border-red-400', className)} required={required} aria-invalid={!!error} {...rest} />
    </Field>
  )
}

export function TextArea({ label, help, error, rows = 3, ...rest }) {
  const id = useId()
  return (
    <Field label={label} help={help} error={error} htmlFor={id}>
      <textarea id={id} rows={rows} className="input" aria-invalid={!!error} {...rest} />
    </Field>
  )
}

export function SelectField({ label, help, error, options, placeholder, className, ...rest }) {
  const id = useId()
  return (
    <Field label={label} help={help} error={error} htmlFor={id}>
      <select id={id} className={cx('input', className)} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const v = typeof o === 'string' ? o : o.value
          const l = typeof o === 'string' ? o : o.label
          return <option key={v} value={v}>{l}</option>
        })}
      </select>
    </Field>
  )
}

export function SearchBar({ value, onChange, placeholder = 'Search…', label = 'Search', className }) {
  return (
    <div role="search" className={cx('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary-400" aria-hidden />
      <input type="search" aria-label={label} className="input pl-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}

export function Toggle({ checked, onChange, label, description, disabled }) {
  const id = useId()
  return (
    <div className="flex items-start gap-3">
      <button id={id} type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={cx('relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50', checked ? 'bg-accent-600' : 'bg-primary-200')}>
        <span className={cx('absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
      </button>
      <label htmlFor={id} className="text-sm">
        <span className="font-medium text-primary-900">{label}</span>
        {description && <span className="block text-xs text-primary-500">{description}</span>}
      </label>
    </div>
  )
}

// ── Modal ────────────────────────────────────────────────────────────────────
export function Modal({ open, onClose, title, children, wide, footer }) {
  const ref = useRef(null)
  const titleId = useId()
  useEffect(() => {
    if (!open) return undefined
    const prev = document.activeElement
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    setTimeout(() => ref.current?.querySelector('button, input, select, textarea')?.focus(), 0)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus?.()
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="absolute inset-0 bg-primary-950/50" aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={cx('relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-pop sm:rounded-2xl', wide ? 'sm:max-w-4xl' : 'sm:max-w-xl')}>
        <div className="flex items-start justify-between gap-4 border-b border-warm-200 px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close dialog" className="rounded-lg p-2 text-primary-500 hover:bg-primary-50"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-warm-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', onConfirm, onClose, loading }) {
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>
      <p className="text-sm text-primary-700">{message}</p>
    </Modal>
  )
}

// ── Tabs ─────────────────────────────────────────────────────────────────────
export function Tabs({ tabs, value, onChange, className }) {
  const onKey = (e) => {
    const i = tabs.findIndex((t) => t.value === value)
    if (e.key === 'ArrowRight') onChange(tabs[(i + 1) % tabs.length].value)
    if (e.key === 'ArrowLeft') onChange(tabs[(i - 1 + tabs.length) % tabs.length].value)
  }
  return (
    <div role="tablist" onKeyDown={onKey} className={cx('flex gap-1 overflow-x-auto border-b border-warm-200', className)}>
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} tabIndex={value === t.value ? 0 : -1}
          onClick={() => onChange(t.value)}
          className={cx('whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors min-h-[44px]',
            value === t.value ? 'border-accent-600 text-primary-900' : 'border-transparent text-primary-500 hover:text-primary-800')}>
          {t.label}{t.count !== undefined && <span className="ml-1.5 rounded-full bg-primary-50 px-1.5 text-xs">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

// ── Feedback states ──────────────────────────────────────────────────────────
export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-primary-200 bg-white/60 px-6 py-12 text-center">
      {Icon && <div className="mb-3 rounded-full bg-accent-100 p-3 text-accent-700"><Icon className="h-6 w-6" aria-hidden /></div>}
      <h3 className="text-base font-semibold">{title}</h3>
      {children && <p className="mt-1 max-w-md text-sm text-primary-600">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export const Skeleton = ({ className }) => <div className={cx('skeleton', className)} aria-hidden />

export function SkeletonCards({ count = 6 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card space-y-3"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-16 w-full" /></div>
      ))}
    </div>
  )
}

export function ProgressBar({ value, label, tone = 'accent', className }) {
  const v = Math.max(0, Math.min(100, value || 0))
  return (
    <div className={className}>
      <div className="h-2 overflow-hidden rounded-full bg-primary-100" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={cx('h-full rounded-full transition-all', tone === 'accent' ? 'bg-accent-500' : 'bg-primary-600')} style={{ width: `${v}%` }} />
      </div>
    </div>
  )
}

/** Wrapper that shows skeleton / error / empty / content for list-style data. */
export function DataState({ loading, error, onRetry, empty, emptyNode, skeleton, children }) {
  if (loading) return skeleton || <SkeletonCards />
  if (error) return <Alert type="error" onRetry={onRetry}>{error}</Alert>
  if (empty) return emptyNode
  return children
}

// ── Pagination & tables ──────────────────────────────────────────────────────
export function Pagination({ page, count, pageSize = 12, onChange }) {
  const pages = Math.max(1, Math.ceil(count / pageSize))
  if (pages <= 1) return null
  return (
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-3">
      <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Button>
      <span className="text-sm text-primary-600" aria-live="polite">Page {page} of {pages}</span>
      <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next <ChevronRight className="h-4 w-4" aria-hidden /></Button>
    </nav>
  )
}

export function Table({ columns, rows, caption, empty = 'Nothing to show.' }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-warm-200 bg-white">
      <table className="min-w-full text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-primary-50 text-left text-xs uppercase tracking-wide text-primary-600">
          <tr>{columns.map((c) => <th key={c.key} scope="col" className="px-4 py-3 font-semibold">{c.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-warm-200">
          {rows.length === 0 && <tr><td colSpan={columns.length} className="px-4 py-8 text-center text-primary-500">{empty}</td></tr>}
          {rows.map((r, i) => (
            <tr key={r.id ?? i} className="hover:bg-warm-50">
              {columns.map((c) => <td key={c.key} className="px-4 py-3 align-top">{c.render ? c.render(r) : r[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Stat({ label, value, hint, icon: Icon }) {
  return (
    <div className="card flex items-center gap-4">
      {Icon && <div className="rounded-lg bg-primary-50 p-3 text-primary-700"><Icon className="h-5 w-5" aria-hidden /></div>}
      <div><p className="text-2xl font-bold">{value}</p><p className="text-sm text-primary-600">{label}</p>{hint && <p className="text-xs text-primary-400">{hint}</p>}</div>
    </div>
  )
}

/** Tiny safe renderer for assistant replies: paragraphs, bullet/numbered lists, **bold**. No raw HTML. */
export function RichText({ text }) {
  const inline = (s) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p))
  const blocks = []
  let list = null
  text.split('\n').forEach((line, i) => {
    const m = line.match(/^\s*([-*•]|\d+[.)])\s+(.*)/)
    if (m) {
      const ordered = /\d/.test(m[1])
      if (!list || list.ordered !== ordered) { list = { ordered, items: [] }; blocks.push(list) }
      list.items.push(m[2])
    } else if (line.trim()) { list = null; blocks.push({ p: line, key: i }) } else list = null
  })
  return (
    <div className="space-y-2 leading-relaxed">
      {blocks.map((b, i) => b.items
        ? (b.ordered
          ? <ol key={i} className="ml-5 list-decimal space-y-1">{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ol>
          : <ul key={i} className="ml-5 list-disc space-y-1">{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ul>)
        : <p key={i}>{inline(b.p)}</p>)}
    </div>
  )
}
