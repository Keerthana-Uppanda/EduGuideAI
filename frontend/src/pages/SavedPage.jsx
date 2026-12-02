import { useEffect, useState } from 'react'
import { Download, ExternalLink, Plus, Star, Trash2 } from 'lucide-react'
import * as api from '../api/workspace'
import { errMsg } from '../api/client'
import useFetch from '../hooks/useFetch'
import { Badge, Button, Card, DataState, EmptyState, PageHeader, SelectField, Tabs, TextArea, TextField, Toggle, fmtDate, useToast } from '../components/ui'

const KINDS = [['all', 'All'], ['program', 'Programs'], ['scholarship', 'Scholarships'], ['career', 'Careers'], ['resource', 'Resources']]
const STATUSES = [['interested', 'Interested'], ['preparing', 'Preparing'], ['applied', 'Applied'], ['awarded', 'Awarded'], ['not_selected', 'Not selected']]

function SavedCard({ s, onChange, onRemove }) {
  const toast = useToast()
  const [notes, setNotes] = useState(s.notes)
  useEffect(() => setNotes(s.notes), [s.notes])
  const save = async (changes) => { try { const r = await api.updateSaved(s.id, changes); onChange(r.data) } catch (e) { toast.push(errMsg(e), 'error') } }
  const tick = (field, i) => { const cur = s[field]; save({ [field]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] }) }
  const d = s.detail || {}
  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <div><Badge tone="accent">{s.kind}</Badge><h3 className="mt-1 font-semibold">{s.item.title}</h3><p className="text-sm text-primary-600">{s.item.subtitle}</p></div>
        <Button variant="ghost" size="sm" icon={Trash2} className="text-red-700" onClick={() => onRemove(s)} aria-label={`Remove ${s.item.title} from saved`}>Remove</Button>
      </div>
      {s.item.url && <a className="link mt-1 inline-flex items-center gap-1 text-xs" href={s.item.url} target="_blank" rel="noreferrer noopener">Source<ExternalLink className="h-3 w-3" aria-hidden /></a>}
      {s.kind === 'scholarship' && (
        <div className="mt-4 space-y-4">
          {s.item.deadline && <p className="text-sm">Deadline: <strong>{fmtDate(s.item.deadline)}</strong> {s.item.deadline_verified ? <Badge tone="success">Verified</Badge> : <Badge tone="warning">Unverified - confirm with the provider</Badge>}</p>}
          <SelectField label="Application status" value={s.app_status} onChange={(e) => save({ app_status: e.target.value })} options={STATUSES.map(([value, label]) => ({ value, label }))} />
          {d.eligibility_criteria?.length > 0 && <fieldset><legend className="label">Eligibility checklist</legend><ul className="space-y-1.5">{d.eligibility_criteria.map((c, i) => (
            <li key={i}><label className="flex cursor-pointer items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-accent-600" checked={s.checklist_done.includes(i)} onChange={() => tick('checklist_done', i)} />{c}</label></li>))}</ul>
            <p className="help">{s.checklist_done.length} of {d.eligibility_criteria.length} confirmed - this is your own checklist, not an official decision.</p></fieldset>}
          {d.documents_required?.length > 0 && <fieldset><legend className="label">Document checklist</legend><ul className="space-y-1.5">{d.documents_required.map((c, i) => (
            <li key={i}><label className="flex cursor-pointer items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-accent-600" checked={s.documents_done.includes(i)} onChange={() => tick('documents_done', i)} />{c}</label></li>))}</ul></fieldset>}
        </div>
      )}
      <div className="mt-4">
        <TextArea label="Notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== s.notes && save({ notes })} />
      </div>
    </Card>
  )
}

function Workspace() {
  const toast = useToast()
  const { data, loading, error, reload } = useFetch(api.fetchWorkspace)
  const [ws, setWs] = useState(null)
  const [label, setLabel] = useState('')
  const [question, setQuestion] = useState('')
  useEffect(() => { if (data) setWs(data) }, [data])
  const save = async (changes) => { try { const r = await api.updateWorkspace(changes); setWs(r.data); toast.push('Saved') } catch (e) { toast.push(errMsg(e), 'error') } }
  const exportReport = async () => {
    try {
      const md = (await api.fetchReport()).data.markdown
      const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }))
      const a = document.createElement('a'); a.href = url; a.download = 'my-decision-summary.md'; a.click(); URL.revokeObjectURL(url)
    } catch (e) { toast.push(errMsg(e), 'error') }
  }
  return (
    <DataState loading={loading && !ws} error={error} onRetry={reload}>
      {ws && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card>
            <h2 className="font-semibold">Decision criteria</h2><p className="mb-3 text-xs text-primary-500">What matters most when you compare your options? Rate importance from 1 to 5.</p>
            <ul className="mb-3 space-y-2">{ws.criteria.map((c, i) => (
              <li key={i} className="flex items-center gap-2"><span className="flex-1 text-sm">{c.label}</span>
                <select aria-label={`Importance of ${c.label}`} className="input w-20" value={c.weight} onChange={(e) => save({ criteria: ws.criteria.map((x, j) => (j === i ? { ...x, weight: Number(e.target.value) } : x)) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select>
                <button aria-label={`Remove criterion ${c.label}`} onClick={() => save({ criteria: ws.criteria.filter((_, j) => j !== i) })} className="rounded p-2 text-primary-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button></li>))}
              {ws.criteria.length === 0 && <li className="text-sm text-primary-500">No criteria yet (for example: fees, location, placements support).</li>}</ul>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (label.trim()) { save({ criteria: [...ws.criteria, { label: label.trim(), weight: 3 }] }); setLabel('') } }}>
              <input aria-label="New criterion" className="input" placeholder="Add a criterion" value={label} onChange={(e) => setLabel(e.target.value)} /><Button type="submit" variant="secondary" icon={Plus}>Add</Button></form>
          </Card>
          <Card>
            <h2 className="font-semibold">Unanswered questions</h2><p className="mb-3 text-xs text-primary-500">Things to ask a counsellor or confirm on an official site.</p>
            <ul className="mb-3 space-y-2">{ws.open_questions.map((q, i) => (
              <li key={i} className="flex items-start gap-2"><input type="checkbox" aria-label={`Mark answered: ${q.text}`} className="mt-1 h-4 w-4 accent-accent-600" checked={q.resolved} onChange={() => save({ open_questions: ws.open_questions.map((x, j) => (j === i ? { ...x, resolved: !x.resolved } : x)) })} />
                <span className={q.resolved ? 'flex-1 text-sm text-primary-400 line-through' : 'flex-1 text-sm'}>{q.text}</span>
                <button aria-label="Remove question" onClick={() => save({ open_questions: ws.open_questions.filter((_, j) => j !== i) })} className="rounded p-1 text-primary-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button></li>))}
              {ws.open_questions.length === 0 && <li className="text-sm text-primary-500">No questions yet.</li>}</ul>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (question.trim()) { save({ open_questions: [...ws.open_questions, { text: question.trim(), resolved: false }] }); setQuestion('') } }}>
              <input aria-label="New question" className="input" placeholder="Add a question" value={question} onChange={(e) => setQuestion(e.target.value)} /><Button type="submit" variant="secondary" icon={Plus}>Add</Button></form>
          </Card>
          <Card className="lg:col-span-2">
            <h2 className="font-semibold">Decision summary</h2>
            <TextArea label="" rows={4} value={ws.summary} onChange={(e) => setWs({ ...ws, summary: e.target.value })} onBlur={() => save({ summary: ws.summary })} placeholder="Write down where you are leaning and why." />
            <Button className="mt-3" variant="secondary" icon={Download} onClick={exportReport}>Export my summary (Markdown)</Button>
          </Card>
        </div>
      )}
    </DataState>
  )
}

export default function SavedPage() {
  const [tab, setTab] = useState('all')
  const [view, setView] = useState('items')
  const { data, loading, error, reload, setData } = useFetch(() => api.listSaved())
  const toast = useToast()
  const shown = (data || []).filter((s) => tab === 'all' || s.kind === tab)
  const remove = async (s) => { try { await api.removeSaved(s.id); setData((d) => d.filter((x) => x.id !== s.id)); toast.push('Removed') } catch (e) { toast.push(errMsg(e), 'error') } }
  return (
    <>
      <PageHeader title="Saved & decisions" subtitle="Your shortlist, notes and decision criteria in one place." />
      <Tabs value={view} onChange={setView} tabs={[{ value: 'items', label: 'Saved items', count: data?.length }, { value: 'workspace', label: 'Decision workspace' }]} />
      {view === 'workspace' ? <Workspace /> : (
        <div className="mt-4">
          <div className="mb-4 flex flex-wrap gap-1" role="group" aria-label="Filter by type">{KINDS.map(([v, l]) => <Button key={v} size="sm" variant={tab === v ? 'primary' : 'secondary'} aria-pressed={tab === v} onClick={() => setTab(v)}>{l}</Button>)}</div>
          <DataState loading={loading} error={error} onRetry={reload} empty={shown.length === 0}
            emptyNode={<EmptyState icon={Star} title="Nothing saved here yet">Use the bookmark button on programs, scholarships, careers and resources to build your shortlist.</EmptyState>}>
            <div className="grid gap-4 lg:grid-cols-2">{shown.map((s) => <SavedCard key={s.id} s={s} onRemove={remove} onChange={(u) => setData((d) => d.map((x) => (x.id === u.id ? u : x)))} />)}</div>
          </DataState>
        </div>
      )}
    </>
  )
}
