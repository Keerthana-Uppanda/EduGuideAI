/**
 * Programs, Scholarships, Careers and Resources share one generic discovery page (search, filters,
 * sorting, pagination, save, compare, details, and admin management) configured per record type.
 */
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BookmarkCheck, BookmarkPlus, ExternalLink, GitCompare, Pencil, Plus, ShieldCheck, ShieldOff, SearchX, Trash2, Map } from 'lucide-react'
import * as api from '../api/catalog'
import { removeSaved, roadmapFromCareer, saveItem } from '../api/workspace'
import { errMsg, fieldErrors } from '../api/client'
import { useAuth } from '../context/AuthContext'
import useFetch from '../hooks/useFetch'
import useDebounce from '../hooks/useDebounce'
import {
  Badge, Button, Card, ConfirmDialog, DataState, EmptyState, Modal, PageHeader, Pagination, ProgressBar,
  SearchBar, SelectField, SkeletonCards, SourceMeta, TextArea, TextField, Toggle, cx, fmtDate, useToast,
} from '../components/ui'

const inr = (n) => (n || n === 0 ? `₹${Number(n).toLocaleString('en-IN')}` : '-')
const DEGREES = [{ value: 'diploma', label: 'Diploma' }, { value: 'ug', label: 'Undergraduate' }, { value: 'pg', label: 'Postgraduate' }, { value: 'phd', label: 'Doctorate' }]
const degreeLabel = (v) => DEGREES.find((d) => d.value === v)?.label || v
const duration = (m) => (m ? (m % 12 === 0 ? `${m / 12} yr${m > 12 ? 's' : ''}` : `${m} months`) : '-')

function Eligibility({ item }) {
  const map = {
    eligible: ['success', `Meets the listed minimum (${item.min_percentage}%)`],
    below_minimum: ['warning', `Below the listed minimum (${item.min_percentage}%)`],
    unknown: ['neutral', item.min_percentage ? `Minimum ${item.min_percentage}% - add your percentage in Profile to check` : 'No minimum percentage listed'],
  }
  const [tone, text] = map[item.eligibility_indicator] || map.unknown
  return <Badge tone={tone}>{text}</Badge>
}

const Chips = ({ items }) => <div className="flex flex-wrap gap-1.5">{items.filter(Boolean).map((c) => <Badge key={c}>{c}</Badge>)}</div>
const List = ({ items }) => (items?.length ? <ul className="ml-5 list-disc space-y-1 text-sm">{items.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="text-sm text-primary-500">Not listed.</p>)
const Src = ({ url, name }) => (url ? <a className="link inline-flex items-center gap-1 text-sm" href={url} target="_blank" rel="noreferrer noopener">{name || 'Source'}<ExternalLink className="h-3 w-3" aria-hidden /></a> : <span className="text-sm text-primary-500">{name || 'No source link provided'}</span>)
const Row = ({ label, children }) => <div><dt className="text-xs font-semibold uppercase tracking-wide text-primary-500">{label}</dt><dd className="mt-1 text-sm">{children || '-'}</dd></div>

// ── Career skill-gap panel ────────────────────────────────────────────────────
function SkillGap({ career, isStudent }) {
  const { data, loading, error } = useFetch(() => api.skillGap(career.id), [career.id], { enabled: isStudent })
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  if (!isStudent) return null
  const makeRoadmap = async () => {
    setBusy(true)
    try { await roadmapFromCareer(career.id); toast.push('Roadmap created - find it in your planner') } catch (e) { toast.push(errMsg(e), 'error') } finally { setBusy(false) }
  }
  return (
    <section className="mt-5 border-t border-warm-200 pt-4" aria-label="Skill gap">
      <h3 className="mb-2 font-semibold">Your skill gap</h3>
      <DataState loading={loading} error={error} skeleton={<p className="text-sm text-primary-500">Loading…</p>}>
        {data && <>
          <div className="mb-3 flex items-center gap-3"><span className="text-2xl font-bold">{data.readiness}%</span><div className="flex-1"><ProgressBar value={data.readiness} label="Readiness" /><p className="mt-1 text-xs text-primary-500">readiness based on skills you entered in Profile</p></div></div>
          <div className="h-64" role="img" aria-label={`Skill levels versus targets: ${data.skills.map((s) => `${s.skill} ${s.level} of ${s.target}`).join(', ')}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.skills} layout="vertical" margin={{ left: 8, right: 12 }}>
                <CartesianGrid horizontal={false} stroke="#e9e6de" />
                <XAxis type="number" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} fontSize={12} />
                <YAxis type="category" dataKey="skill" width={110} fontSize={12} />
                <Tooltip /><Legend />
                <Bar dataKey="level" name="Your level" fill="#12a69d" radius={[0, 4, 4, 0]} />
                <Bar dataKey="target" name="Target" fill="#c5cdee" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-primary-500">{data.note}</p>
          <Button className="mt-3" variant="accent" size="sm" icon={Map} loading={busy} onClick={makeRoadmap}>Create a learning roadmap</Button>
        </>}
      </DataState>
    </section>
  )
}

// ── Per-kind configuration ────────────────────────────────────────────────────
const CONFIGS = {
  programs: {
    kind: 'programs', saveKind: 'program', title: 'Programs', compare: true,
    subtitle: 'Search degrees and diplomas, filter by what matters to you, and compare side by side.',
    filters: [{ key: 'subject', label: 'Subject', facet: true }, { key: 'degree_level', label: 'Degree', options: DEGREES }, { key: 'location', label: 'Location', facet: true }],
    selects: [{ key: 'max_fee', label: 'Max yearly fee', options: [[50000, 'Up to ₹50,000'], [100000, 'Up to ₹1,00,000'], [150000, 'Up to ₹1,50,000'], [250000, 'Up to ₹2,50,000']] },
      { key: 'max_duration', label: 'Max duration', options: [[24, 'Up to 2 years'], [36, 'Up to 3 years'], [48, 'Up to 4 years']] }],
    toggle: { key: 'eligible', label: 'Only programs I am eligible for', help: 'Uses the percentage in your Profile.' },
    sorts: [['', 'Name (A-Z)'], ['annual_fee_inr', 'Fee: low to high'], ['-annual_fee_inr', 'Fee: high to low'], ['duration_months', 'Shortest first']],
    card: (i) => ({ title: i.name, sub: i.institution, chips: [degreeLabel(i.degree_level), i.subject, duration(i.duration_months), i.annual_fee_inr ? `${inr(i.annual_fee_inr)}/yr` : null], extra: <Eligibility item={i} />, body: i.description }),
    detail: (i) => (
      <dl className="grid gap-4 sm:grid-cols-2">
        <Row label="Institution">{i.institution}</Row><Row label="Degree">{degreeLabel(i.degree_level)}</Row>
        <Row label="Subject">{i.subject}</Row><Row label="Location">{i.location}</Row>
        <Row label="Duration">{duration(i.duration_months)}</Row><Row label="Yearly fee">{i.annual_fee_inr ? inr(i.annual_fee_inr) : 'Not listed'}</Row>
        <div className="sm:col-span-2"><Row label="Eligibility">{i.eligibility || 'Not listed'}</Row></div>
        <div className="sm:col-span-2"><Eligibility item={i} /><p className="mt-1 text-xs text-primary-500">This indicator only compares your percentage with the listed minimum. Confirm eligibility with the institution.</p></div>
        <div className="sm:col-span-2"><Row label="About">{i.description}</Row></div>
        <div className="sm:col-span-2"><Row label="Source"><Src url={i.source_url} name={i.source_name} /></Row></div>
      </dl>),
    compareRows: [['Institution', (i) => i.institution], ['Degree', (i) => degreeLabel(i.degree_level)], ['Subject', (i) => i.subject], ['Location', (i) => i.location], ['Duration', (i) => duration(i.duration_months)],
      ['Yearly fee', (i) => (i.annual_fee_inr ? inr(i.annual_fee_inr) : 'Not listed')], ['Eligibility', (i) => i.eligibility], ['Minimum %', (i) => i.min_percentage ?? 'Not listed'], ['Your eligibility', (i) => <Eligibility item={i} />], ['Verification', (i) => <SourceMeta item={i} />]],
    fields: [{ name: 'name', label: 'Program name', required: true }, { name: 'institution', label: 'Institution', required: true }, { name: 'degree_level', label: 'Degree', type: 'select', options: DEGREES }, { name: 'subject', label: 'Subject', required: true },
      { name: 'location', label: 'Location' }, { name: 'duration_months', label: 'Duration (months)', type: 'number' }, { name: 'annual_fee_inr', label: 'Yearly fee (INR)', type: 'number' }, { name: 'min_percentage', label: 'Minimum percentage', type: 'number' },
      { name: 'eligibility', label: 'Eligibility', type: 'textarea' }, { name: 'description', label: 'Description', type: 'textarea' }, { name: 'source_name', label: 'Source name' }, { name: 'source_url', label: 'Source URL', type: 'url' }],
    emptyForm: { degree_level: 'ug' },
  },
  scholarships: {
    kind: 'scholarships', saveKind: 'scholarship', title: 'Scholarships',
    subtitle: 'Check eligibility, see required documents and keep track of deadlines. Dates marked unverified must be confirmed with the provider.',
    filters: [{ key: 'subject', label: 'Subject', facet: true }, { key: 'provider', label: 'Provider', facet: true }], selects: [],
    toggle: { key: 'eligible', label: 'Only scholarships I may qualify for', help: 'Uses the percentage in your Profile.' },
    toggle2: { key: 'upcoming', label: 'Only with an upcoming deadline' },
    sorts: [['', 'Name (A-Z)'], ['deadline', 'Deadline: soonest first']],
    card: (i) => ({ title: i.name, sub: i.provider, chips: [i.amount_text, i.subject], body: i.description,
      extra: <div className="space-y-1.5"><Eligibility item={i} />{i.deadline ? <p className="text-xs">Deadline: <strong>{fmtDate(i.deadline)}</strong> {i.deadline_verified ? <Badge tone="success">Verified date</Badge> : <Badge tone="warning">Unverified date</Badge>}</p> : <p className="text-xs text-primary-500">No deadline listed - check with the provider.</p>}</div> }),
    detail: (i) => (
      <dl className="grid gap-4 sm:grid-cols-2">
        <Row label="Provider">{i.provider}</Row><Row label="Amount">{i.amount_text || 'Not listed'}</Row>
        <Row label="Deadline">{i.deadline ? <>{fmtDate(i.deadline)} {i.deadline_verified ? <Badge tone="success">Verified</Badge> : <Badge tone="warning">Unverified - confirm with provider</Badge>}</> : 'Not listed'}</Row>
        <Row label="Your eligibility"><Eligibility item={i} /></Row>
        <div className="sm:col-span-2"><Row label="Eligibility checklist"><List items={i.eligibility_criteria} /></Row></div>
        <div className="sm:col-span-2"><Row label="Documents usually required"><List items={i.documents_required} /></Row></div>
        <div className="sm:col-span-2"><Row label="About">{i.description}</Row></div>
        <div className="sm:col-span-2"><Row label="Links">{i.apply_url && <><a className="link text-sm" href={i.apply_url} target="_blank" rel="noreferrer noopener">Apply / official page</a> · </>}<Src url={i.source_url} name={i.source_name} /></Row></div>
        <p className="text-xs text-primary-500 sm:col-span-2">Save this scholarship to tick off eligibility items and documents, set your application status and add notes.</p>
      </dl>),
    fields: [{ name: 'name', label: 'Scholarship name', required: true }, { name: 'provider', label: 'Provider', required: true }, { name: 'amount_text', label: 'Amount (as published)' }, { name: 'subject', label: 'Subject (optional)' },
      { name: 'min_percentage', label: 'Minimum percentage', type: 'number' }, { name: 'eligibility_criteria', label: 'Eligibility checklist', type: 'list', help: 'One item per line' }, { name: 'documents_required', label: 'Documents required', type: 'list', help: 'One per line' },
      { name: 'deadline', label: 'Deadline', type: 'date' }, { name: 'deadline_verified', label: 'Deadline confirmed with the provider', type: 'checkbox' }, { name: 'apply_url', label: 'Application URL', type: 'url' },
      { name: 'description', label: 'Description', type: 'textarea' }, { name: 'source_name', label: 'Source name' }, { name: 'source_url', label: 'Source URL', type: 'url' }],
    emptyForm: {},
  },
  careers: {
    kind: 'careers', saveKind: 'career', title: 'Careers', compare: true,
    subtitle: 'Understand what a career involves, the skills it needs and how to get there. This is general guidance, not employer requirements.',
    filters: [{ key: 'field', label: 'Field', facet: true }], selects: [], sorts: [['', 'Title (A-Z)']],
    card: (i) => ({ title: i.title, sub: i.field, chips: i.required_skills.slice(0, 4), body: i.summary }),
    detail: (i, ctx) => (
      <>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Row label="Summary">{i.summary}</Row></div>
          <div className="sm:col-span-2"><Row label="Typical responsibilities"><List items={i.responsibilities} /></Row></div>
          <Row label="Required skills"><Chips items={i.required_skills} /></Row><Row label="Recommended skills"><Chips items={i.recommended_skills} /></Row>
          <div className="sm:col-span-2"><Row label="Education pathways"><List items={i.degree_pathways} /></Row></div>
          <div className="sm:col-span-2"><Row label="Learning suggestions"><List items={i.learning_suggestions} /></Row></div>
          <div className="sm:col-span-2"><Row label="Next steps"><List items={i.next_steps} /></Row></div>
        </dl>
        <SkillGap career={i} isStudent={ctx.isStudent} />
      </>),
    compareRows: [['Field', (i) => i.field], ['Summary', (i) => i.summary], ['Required skills', (i) => <Chips items={i.required_skills} />], ['Recommended skills', (i) => <Chips items={i.recommended_skills} />], ['Education pathways', (i) => <List items={i.degree_pathways} />], ['Next steps', (i) => <List items={i.next_steps} />]],
    fields: [{ name: 'title', label: 'Career title', required: true }, { name: 'field', label: 'Field' }, { name: 'summary', label: 'Summary', type: 'textarea' }, { name: 'responsibilities', label: 'Responsibilities', type: 'list', help: 'One per line' },
      { name: 'required_skills', label: 'Required skills', type: 'list', help: 'One per line' }, { name: 'recommended_skills', label: 'Recommended skills', type: 'list', help: 'One per line' }, { name: 'degree_pathways', label: 'Education pathways', type: 'list' },
      { name: 'learning_suggestions', label: 'Learning suggestions', type: 'list' }, { name: 'next_steps', label: 'Next steps', type: 'list' }, { name: 'source_name', label: 'Source name' }, { name: 'source_url', label: 'Source URL', type: 'url' }],
    emptyForm: {},
  },
  resources: {
    kind: 'resources', saveKind: 'resource', title: 'Resource hub',
    subtitle: 'Learning resources and official portals. Always check the publisher\'s own site for the latest details.',
    filters: [{ key: 'subject', label: 'Subject', facet: true }, { key: 'resource_type', label: 'Type', options: ['article', 'video', 'course', 'tool', 'guide', 'portal'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) },
      { key: 'difficulty', label: 'Difficulty', options: ['beginner', 'intermediate', 'advanced'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) }], selects: [], sorts: [['', 'Title (A-Z)']],
    card: (i) => ({ title: i.title, sub: i.publisher, chips: [i.resource_type, i.difficulty, i.subject], body: i.description,
      extra: i.url ? <a className="link inline-flex items-center gap-1 text-sm" href={i.url} target="_blank" rel="noreferrer noopener">Open resource<ExternalLink className="h-3 w-3" aria-hidden /></a> : <span className="text-xs text-primary-500">No link provided</span> }),
    detail: (i) => (
      <dl className="grid gap-4 sm:grid-cols-2">
        <Row label="Publisher">{i.publisher}</Row><Row label="Type">{i.resource_type}</Row><Row label="Subject">{i.subject}</Row><Row label="Difficulty">{i.difficulty}</Row>
        <div className="sm:col-span-2"><Row label="About">{i.description}</Row></div>
        <div className="sm:col-span-2"><Row label="Link">{i.url ? <a className="link text-sm" href={i.url} target="_blank" rel="noreferrer noopener">{i.url}</a> : 'No link provided'}</Row></div>
      </dl>),
    fields: [{ name: 'title', label: 'Title', required: true }, { name: 'publisher', label: 'Publisher' }, { name: 'resource_type', label: 'Type', type: 'select', options: ['article', 'video', 'course', 'tool', 'guide', 'portal'] },
      { name: 'difficulty', label: 'Difficulty', type: 'select', options: ['beginner', 'intermediate', 'advanced'] }, { name: 'subject', label: 'Subject' }, { name: 'topic', label: 'Topic' }, { name: 'url', label: 'Link', type: 'url' },
      { name: 'description', label: 'Description', type: 'textarea' }, { name: 'source_name', label: 'Source name' }],
    emptyForm: { resource_type: 'article', difficulty: 'beginner' },
  },
}

// ── Admin add/edit form ───────────────────────────────────────────────────────
function RecordForm({ config, record, onClose, onSaved }) {
  const toast = useToast()
  const init = () => {
    const base = record || config.emptyForm
    return Object.fromEntries(config.fields.map((f) => [f.name, f.type === 'list' ? (base[f.name] || []).join('\n') : (base[f.name] ?? (f.type === 'checkbox' ? false : ''))]))
  }
  const [form, setForm] = useState(init)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErrors({})
    const body = {}
    config.fields.forEach((f) => {
      const v = form[f.name]
      if (f.type === 'list') body[f.name] = v.split('\n').map((x) => x.trim()).filter(Boolean)
      else if (f.type === 'number') body[f.name] = v === '' ? null : Number(v)
      else if (f.type === 'date') body[f.name] = v || null
      else body[f.name] = v
    })
    try {
      const res = record ? await api.updateItem(config.kind, record.id, body) : await api.createItem(config.kind, body)
      toast.push(record ? 'Changes saved' : 'Record added (unverified)')
      onSaved(res.data)
    } catch (err) {
      setErrors(fieldErrors(err))
      if (!Object.keys(fieldErrors(err)).length) toast.push(errMsg(err), 'error')
    } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={record ? `Edit ${config.title.toLowerCase()} record` : `Add to ${config.title.toLowerCase()}`} wide
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button form="record-form" type="submit" loading={busy}>Save</Button></>}>
      <form id="record-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {config.fields.map((f) => {
          const common = { label: f.label, error: errors[f.name], help: f.help, value: form[f.name], onChange: (e) => setForm({ ...form, [f.name]: e.target.value }) }
          const wide = ['textarea', 'list'].includes(f.type) ? 'sm:col-span-2' : ''
          return (
            <div key={f.name} className={wide}>
              {f.type === 'textarea' || f.type === 'list' ? <TextArea {...common} rows={f.type === 'list' ? 4 : 3} />
                : f.type === 'select' ? <SelectField {...common} options={f.options} />
                  : f.type === 'checkbox' ? <Toggle label={f.label} checked={!!form[f.name]} onChange={(v) => setForm({ ...form, [f.name]: v })} />
                    : <TextField {...common} required={f.required} type={f.type === 'number' ? 'number' : f.type || 'text'} />}
            </div>
          )
        })}
        <p className="text-xs text-primary-500 sm:col-span-2">New records start as <strong>unverified</strong>. Use "Mark verified" on the card after checking the official source.</p>
      </form>
    </Modal>
  )
}

// ── Card ──────────────────────────────────────────────────────────────────────
function ItemCard({ item, config, ctx }) {
  const c = config.card(item)
  const saved = !!item.saved_id
  return (
    <Card hover className="flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><h3 className="font-semibold leading-snug">{c.title}</h3><p className="text-sm text-primary-600">{c.sub}</p></div>
        {ctx.isStudent && (
          <button onClick={() => ctx.toggleSave(item)} aria-pressed={saved} aria-label={`${saved ? 'Remove' : 'Save'} ${c.title}`}
            className={cx('shrink-0 rounded-lg p-2', saved ? 'text-accent-700 bg-accent-100' : 'text-primary-400 hover:bg-primary-50')}>
            {saved ? <BookmarkCheck className="h-5 w-5" /> : <BookmarkPlus className="h-5 w-5" />}
          </button>
        )}
      </div>
      <div className="mt-3"><Chips items={c.chips} /></div>
      {c.body && <p className="mt-3 line-clamp-3 text-sm text-primary-700">{c.body}</p>}
      {c.extra && <div className="mt-3">{c.extra}</div>}
      <div className="mt-3"><SourceMeta item={item} /></div>
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        <Button variant="secondary" size="sm" onClick={() => ctx.open(item)}>View details</Button>
        {config.compare && (
          <label className="flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg px-2 text-xs font-medium text-primary-700 hover:bg-primary-50">
            <input type="checkbox" checked={ctx.selected.includes(item.id)} onChange={() => ctx.toggleCompare(item.id)} className="h-4 w-4 rounded accent-accent-600" />Compare
          </label>
        )}
      </div>
      {ctx.isAdmin && (
        <div className="mt-3 flex flex-wrap gap-1 border-t border-warm-200 pt-3">
          <Button variant="ghost" size="sm" icon={Pencil} onClick={() => ctx.edit(item)}>Edit</Button>
          <Button variant="ghost" size="sm" icon={item.verification_status === 'verified' ? ShieldOff : ShieldCheck} onClick={() => ctx.verify(item)}>{item.verification_status === 'verified' ? 'Unverify' : 'Mark verified'}</Button>
          <Button variant="ghost" size="sm" icon={Trash2} className="text-red-700" onClick={() => ctx.remove(item)}>Delete</Button>
        </div>
      )}
    </Card>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
function CatalogPage({ config }) {
  const { role } = useAuth()
  const toast = useToast()
  const ctxBase = { isStudent: role === 'student', isAdmin: role === 'admin' }
  const [q, setQ] = useState('')
  const dq = useDebounce(q, 300)
  const [filters, setFilters] = useState({})
  const [ordering, setOrdering] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState([])
  const [detail, setDetail] = useState(null)
  const [comparing, setComparing] = useState(false)
  const [form, setForm] = useState(null) // {record}
  const [toDelete, setToDelete] = useState(null)

  const params = useMemo(() => ({ q: dq || undefined, ordering: ordering || undefined, page, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) }), [dq, ordering, page, filters])
  const { data, loading, error, reload, setData } = useFetch(() => api.listItems(config.kind, params), [config.kind, JSON.stringify(params)])
  const { data: facetData } = useFetch(() => api.facets(config.kind), [config.kind])
  const { data: compareData, loading: cmpLoading, error: cmpError } = useFetch(() => api.compareItems(config.kind, selected), [comparing, selected.join(',')], { enabled: comparing && selected.length >= 2 })

  const setFilter = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1) }
  const patch = (id, changes) => {
    setData((d) => d && { ...d, results: d.results.map((r) => (r.id === id ? { ...r, ...changes } : r)) })
    setDetail((d) => (d && d.id === id ? { ...d, ...changes } : d))
  }
  const toggleSave = async (item) => {
    try {
      if (item.saved_id) { await removeSaved(item.saved_id); patch(item.id, { saved_id: null }); toast.push('Removed from saved') }
      else { const r = await saveItem(config.saveKind, item.id); patch(item.id, { saved_id: r.data.id }); toast.push('Saved - see it in Saved') }
    } catch (e) { toast.push(errMsg(e), 'error') }
  }
  const toggleCompare = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 4 ? (toast.push('You can compare up to 4 items', 'error'), s) : [...s, id]))
  const verify = async (item) => {
    try { const r = await api.verifyItem(config.kind, item.id, item.verification_status === 'verified' ? 'unverified' : 'verified'); patch(item.id, r.data); toast.push('Verification updated') } catch (e) { toast.push(errMsg(e), 'error') }
  }
  const confirmDelete = async () => {
    try { await api.deleteItem(config.kind, toDelete.id); toast.push('Record deleted'); setToDelete(null); reload() } catch (e) { toast.push(errMsg(e), 'error') }
  }

  const ctx = { ...ctxBase, selected, toggleCompare, toggleSave, open: setDetail, edit: (r) => setForm({ record: r }), verify, remove: setToDelete }
  const results = data?.results || []
  const activeFilters = Object.values(filters).some(Boolean) || q

  return (
    <>
      <PageHeader title={config.title} subtitle={config.subtitle}
        actions={<>
          {config.compare && <Button variant="secondary" icon={GitCompare} disabled={selected.length < 2} onClick={() => setComparing(true)}>Compare ({selected.length})</Button>}
          {ctxBase.isAdmin && <Button icon={Plus} onClick={() => setForm({ record: null })}>Add</Button>}
        </>} />

      <Card className="mb-5">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="md:col-span-2 lg:col-span-4"><SearchBar value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder={`Search ${config.title.toLowerCase()}…`} /></div>
          {config.filters.map((f) => (
            <SelectField key={f.key} label={f.label} placeholder="All" value={filters[f.key] || ''} onChange={(e) => setFilter(f.key, e.target.value)}
              options={f.options || (facetData?.[f.key] || [])} />
          ))}
          {config.selects.map((s) => <SelectField key={s.key} label={s.label} placeholder="Any" value={filters[s.key] || ''} onChange={(e) => setFilter(s.key, e.target.value)} options={s.options.map(([value, label]) => ({ value, label }))} />)}
          <SelectField label="Sort by" value={ordering} onChange={(e) => { setOrdering(e.target.value); setPage(1) }} options={config.sorts.map(([value, label]) => ({ value, label }))} />
          <SelectField label="Verification" placeholder="All records" value={filters.verification_status || ''} onChange={(e) => setFilter('verification_status', e.target.value)} options={[{ value: 'verified', label: 'Verified only' }, { value: 'unverified', label: 'Unverified only' }]} />
        </div>
        {(config.toggle || config.toggle2) && ctxBase.isStudent && (
          <div className="mt-4 flex flex-wrap gap-6">
            {[config.toggle, config.toggle2].filter(Boolean).map((t) => <Toggle key={t.key} label={t.label} description={t.help} checked={filters[t.key] === '1'} onChange={(v) => setFilter(t.key, v ? '1' : '')} />)}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-primary-600">
          <p aria-live="polite">{loading ? 'Searching…' : `${data?.count ?? 0} result${data?.count === 1 ? '' : 's'}`}</p>
          {activeFilters && <button className="link" onClick={() => { setQ(''); setFilters({}); setPage(1) }}>Clear all filters</button>}
        </div>
      </Card>

      <DataState loading={loading} error={error} onRetry={reload} empty={results.length === 0} skeleton={<SkeletonCards />}
        emptyNode={<EmptyState icon={SearchX} title="Nothing matches your search" action={activeFilters && <Button variant="secondary" onClick={() => { setQ(''); setFilters({}) }}>Clear filters</Button>}>
          Try fewer filters or different words.{ctxBase.isAdmin && ' You can also add records with the Add button.'}</EmptyState>}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{results.map((it) => <ItemCard key={it.id} item={it} config={config} ctx={ctx} />)}</div>
        <Pagination page={page} count={data?.count || 0} onChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
      </DataState>

      <Modal open={!!detail} onClose={() => setDetail(null)} wide title={detail ? (detail.name || detail.title) : ''}
        footer={detail && ctxBase.isStudent && <Button variant={detail.saved_id ? 'secondary' : 'primary'} icon={detail.saved_id ? BookmarkCheck : BookmarkPlus} onClick={() => toggleSave(detail)}>{detail.saved_id ? 'Saved - remove' : 'Save'}</Button>}>
        {detail && <><div className="mb-4"><SourceMeta item={detail} /></div>{config.detail(detail, ctxBase)}</>}
      </Modal>

      <Modal open={comparing} onClose={() => setComparing(false)} wide title="Compare">
        <DataState loading={cmpLoading} error={cmpError}>
          {compareData && (
            <div className="overflow-x-auto"><table className="min-w-full text-sm">
              <thead><tr><th className="p-2 text-left"><span className="sr-only">Attribute</span></th>{compareData.map((i) => <th key={i.id} scope="col" className="min-w-[180px] p-2 text-left font-semibold">{i.name || i.title}</th>)}</tr></thead>
              <tbody className="divide-y divide-warm-200">{config.compareRows.map(([label, fn]) => (
                <tr key={label}><th scope="row" className="p-2 text-left align-top text-xs font-semibold uppercase text-primary-500">{label}</th>{compareData.map((i) => <td key={i.id} className="p-2 align-top">{fn(i) || '-'}</td>)}</tr>
              ))}</tbody></table></div>
          )}
        </DataState>
        <Button variant="ghost" size="sm" className="mt-3" onClick={() => { setSelected([]); setComparing(false) }}>Clear selection</Button>
      </Modal>

      {form && <RecordForm config={config} record={form.record} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload() }} />}
      <ConfirmDialog open={!!toDelete} title="Delete this record?" message="It will be removed for everyone, including from students' saved lists." onConfirm={confirmDelete} onClose={() => setToDelete(null)} />
    </>
  )
}

export const ProgramsPage = () => <CatalogPage config={CONFIGS.programs} key="programs" />
export const ScholarshipsPage = () => <CatalogPage config={CONFIGS.scholarships} key="scholarships" />
export const CareersPage = () => <CatalogPage config={CONFIGS.careers} key="careers" />
export const ResourcesPage = () => <CatalogPage config={CONFIGS.resources} key="resources" />
