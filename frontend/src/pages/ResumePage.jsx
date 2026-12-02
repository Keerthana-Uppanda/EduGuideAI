import { useRef, useState } from 'react'
import { FileText, Lock, Trash2, Upload } from 'lucide-react'
import * as api from '../api/workspace'
import { listItems } from '../api/catalog'
import { errMsg } from '../api/client'
import useFetch from '../hooks/useFetch'
import { Alert, Badge, Button, Card, ConfirmDialog, DataState, EmptyState, PageHeader, ProgressBar, TextField, fmtDate, useToast } from '../components/ui'

const MAX_MB = 5

function Result({ a }) {
  const r = a.result
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold">{a.filename}</span><span className="text-primary-500">for {a.target_role}</span>
        <Badge tone={r.method === 'ai_enhanced' ? 'accent' : 'neutral'}>{r.method === 'ai_enhanced' ? 'Rule-based + AI feedback' : 'Rule-based analysis'}</Badge></div>
      {r.ai_note && <Alert type="info">{r.ai_note}</Alert>}
      {!r.role_matched_in_catalogue && <Alert type="info">"{r.target_role}" is not in the career catalogue, so general skills were used for matching.</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card><p className="text-sm text-primary-600">Structure &amp; clarity</p><p className="text-3xl font-bold">{r.scores.structure}%</p><ProgressBar value={r.scores.structure} label="Structure score" className="mt-2" /></Card>
        <Card><p className="text-sm text-primary-600">Role skill match</p><p className="text-3xl font-bold">{r.scores.role_skill_match}%</p><ProgressBar value={r.scores.role_skill_match} label="Skill match" className="mt-2" /></Card>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card><h3 className="mb-2 font-semibold text-emerald-800">Strengths</h3>{r.strengths.length ? <ul className="ml-5 list-disc space-y-1 text-sm">{r.strengths.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="text-sm text-primary-500">None detected yet.</p>}</Card>
        <Card><h3 className="mb-2 font-semibold text-amber-800">Ways to improve</h3>{r.improvements.length ? <ul className="ml-5 list-disc space-y-1 text-sm">{r.improvements.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="text-sm text-primary-500">Looks solid.</p>}</Card>
      </div>
      <Card>
        <h3 className="mb-2 font-semibold">Skills found in your resume</h3>
        <div className="flex flex-wrap gap-1.5">{r.skills_found.length ? r.skills_found.map((s) => <Badge key={s} tone="success">{s}</Badge>) : <span className="text-sm text-primary-500">No matching skills detected.</span>}</div>
        {r.skills_to_consider.length > 0 && <>
          <h3 className="mb-1 mt-4 font-semibold">Skills to consider</h3>
          <p className="mb-2 text-xs text-primary-500">Add these only if you genuinely have them - never list skills you cannot demonstrate. Otherwise treat them as things to learn.</p>
          <div className="flex flex-wrap gap-1.5">{r.skills_to_consider.map((s) => <Badge key={s.skill} tone="warning">{s.skill}</Badge>)}</div></>}
      </Card>
      {r.ai_feedback && <Card><h3 className="mb-2 font-semibold">AI feedback</h3><p className="whitespace-pre-wrap text-sm leading-relaxed">{r.ai_feedback}</p></Card>}
    </div>
  )
}

export default function ResumePage() {
  const toast = useToast()
  const input = useRef(null)
  const { data: history, reload, error, loading } = useFetch(api.listResumes)
  const { data: careers } = useFetch(() => listItems('careers', { page_size: 50 }))
  const [file, setFile] = useState(null)
  const [role, setRole] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [current, setCurrent] = useState(null)
  const [del, setDel] = useState(null)

  const pick = (f) => {
    setFormError('')
    if (!f) return setFile(null)
    if (!/\.(pdf|docx)$/i.test(f.name)) { setFormError('Please choose a PDF or DOCX file.'); return setFile(null) }
    if (f.size > MAX_MB * 1024 * 1024) { setFormError(`That file is larger than ${MAX_MB} MB.`); return setFile(null) }
    setFile(f)
  }
  const submit = async (e) => {
    e.preventDefault(); setFormError('')
    if (!file) return setFormError('Choose your resume first.')
    if (!role.trim()) return setFormError('Enter the role you are targeting.')
    const fd = new FormData(); fd.append('file', file); fd.append('target_role', role.trim())
    setBusy(true)
    try { const r = await api.analyseResume(fd); setCurrent(r.data); setFile(null); if (input.current) input.current.value = ''; reload(); toast.push('Analysis ready') }
    catch (err) { setFormError(errMsg(err)) } finally { setBusy(false) }
  }
  const remove = async () => { try { await api.deleteResume(del.id); if (current?.id === del.id) setCurrent(null); toast.push('Analysis deleted'); setDel(null); reload() } catch (e) { toast.push(errMsg(e), 'error') } }

  return (
    <>
      <PageHeader title="Resume analysis" subtitle="Get honest, structured feedback for a target role." />
      <Alert type="info" className="mb-5"><Lock className="mr-1 inline h-3.5 w-3.5" aria-hidden />Your file is read in memory and <strong>never stored</strong>. Only the feedback is saved so you can revisit it, and you can delete it any time. Parents never see it.</Alert>
      <Card className="mb-6">
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2" noValidate>
          <div>
            <label htmlFor="resume-file" className="label">Resume (PDF or DOCX, up to {MAX_MB} MB)</label>
            <input id="resume-file" ref={input} type="file" accept=".pdf,.docx" onChange={(e) => pick(e.target.files[0])} className="input file:mr-3 file:rounded-md file:border-0 file:bg-primary-50 file:px-3 file:py-1.5 file:text-sm file:font-medium" />
            {file && <p className="help">{file.name} · {(file.size / 1024).toFixed(0)} KB</p>}
          </div>
          <div>
            <TextField label="Target role" value={role} onChange={(e) => setRole(e.target.value)} list="role-list" placeholder="e.g. Software Developer" required />
            <datalist id="role-list">{(careers?.results || []).map((c) => <option key={c.id} value={c.title} />)}</datalist>
          </div>
          {formError && <div className="md:col-span-2"><Alert type="error">{formError}</Alert></div>}
          <div className="md:col-span-2"><Button type="submit" icon={Upload} loading={busy}>{busy ? 'Analysing…' : 'Analyse resume'}</Button></div>
        </form>
      </Card>

      {current && <div className="mb-8"><Result a={current} /></div>}

      <h2 className="mb-3 text-lg font-semibold">Previous analyses</h2>
      <DataState loading={loading} error={error} onRetry={reload} empty={history?.length === 0}
        emptyNode={<EmptyState icon={FileText} title="No analyses yet">Upload a resume above to get started.</EmptyState>}>
        <ul className="space-y-2">
          {(history || []).map((h) => (
            <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warm-200 bg-white p-3">
              <div><p className="text-sm font-medium">{h.filename}</p><p className="text-xs text-primary-500">{h.target_role} · {fmtDate(h.created_at)} · structure {h.result.scores?.structure}%</p></div>
              <div className="flex gap-1"><Button size="sm" variant="secondary" onClick={() => { setCurrent(h); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>View</Button>
                <Button size="sm" variant="ghost" icon={Trash2} className="text-red-700" onClick={() => setDel(h)} aria-label={`Delete analysis of ${h.filename}`}>Delete</Button></div>
            </li>
          ))}
        </ul>
      </DataState>
      <ConfirmDialog open={!!del} title="Delete this analysis?" message="The saved feedback will be permanently removed." onConfirm={remove} onClose={() => setDel(null)} />
    </>
  )
}
