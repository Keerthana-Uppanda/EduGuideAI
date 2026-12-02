import { useRef, useState } from 'react'
import { BookOpen, ExternalLink, RefreshCw, ShieldCheck, ShieldOff, Trash2, Upload } from 'lucide-react'
import * as api from '../api/documents'
import { errMsg } from '../api/client'
import useFetch from '../hooks/useFetch'
import { Alert, Badge, Button, Card, ConfirmDialog, DataState, EmptyState, SelectField, Tabs, TextArea, TextField, fmtDate, useToast } from './ui'

const CATEGORIES = [['general', 'General'], ['admissions', 'Admissions'], ['financial_aid', 'Financial aid'], ['career', 'Career'], ['academic', 'Academic']]
const ING_TONE = { indexed: 'success', pending: 'warning', failed: 'danger' }

function AddSource({ onAdded }) {
  const toast = useToast()
  const fileRef = useRef(null)
  const [mode, setMode] = useState('text')
  const [f, setF] = useState({ title: '', category: 'general', publisher: '', source_url: '', content: '' })
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      let payload
      if (mode === 'file') {
        if (!file) throw new Error('Choose a file (.txt, .md, .pdf or .docx).')
        payload = new FormData()
        payload.append('file', file); ['title', 'category', 'publisher', 'source_url'].forEach((k) => f[k] && payload.append(k, f[k]))
      } else if (mode === 'url') payload = { ...f, ingest_url: true, content: '' }
      else payload = f
      const r = await api.createDocument(payload)
      toast.push(r.data.ingestion_status === 'indexed' ? 'Source added and indexed (unverified)' : 'Source added')
      setF({ title: '', category: 'general', publisher: '', source_url: '', content: '' }); setFile(null); if (fileRef.current) fileRef.current.value = ''
      onAdded()
    } catch (err) { setError(err.response ? errMsg(err) : err.message) } finally { setBusy(false) }
  }
  return (
    <Card>
      <h2 className="mb-1 font-semibold">Add a source</h2>
      <p className="mb-3 text-xs text-primary-500">New sources are <strong>unverified</strong> until you check them and mark them verified. Retrieved text is treated as untrusted reference material.</p>
      <Tabs value={mode} onChange={setMode} tabs={[{ value: 'text', label: 'Paste text' }, { value: 'url', label: 'From URL' }, { value: 'file', label: 'Upload file' }]} />
      <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2">
        <TextField label="Title" value={f.title} onChange={set('title')} required={mode !== 'file'} />
        <SelectField label="Category" value={f.category} onChange={set('category')} options={CATEGORIES.map(([value, label]) => ({ value, label }))} />
        <TextField label="Publisher / organisation" value={f.publisher} onChange={set('publisher')} />
        <TextField label={mode === 'url' ? 'Page URL (public http/https)' : 'Source URL (optional)'} type="url" value={f.source_url} onChange={set('source_url')} required={mode === 'url'} />
        {mode === 'text' && <div className="sm:col-span-2"><TextArea label="Content" rows={6} value={f.content} onChange={set('content')} /></div>}
        {mode === 'file' && <div className="sm:col-span-2"><label htmlFor="src-file" className="label">File (up to 5 MB)</label><input id="src-file" ref={fileRef} type="file" accept=".txt,.md,.pdf,.docx" className="input" onChange={(e) => setFile(e.target.files[0] || null)} /></div>}
        {error && <div className="sm:col-span-2"><Alert type="error">{error}</Alert></div>}
        <div className="sm:col-span-2"><Button type="submit" icon={Upload} loading={busy}>{mode === 'url' ? 'Fetch and index' : 'Add and index'}</Button></div>
      </form>
    </Card>
  )
}

export default function SourcesManager({ isAdmin }) {
  const toast = useToast()
  const [cat, setCat] = useState('')
  const { data, loading, error, reload } = useFetch(() => api.fetchDocuments(cat), [cat])
  const { data: stats, reload: reloadStats } = useFetch(api.fetchRagStats)
  const [del, setDel] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const refresh = () => { reload(); reloadStats() }
  const act = async (id, fn, ok) => { setBusyId(id); try { await fn(); toast.push(ok); refresh() } catch (e) { toast.push(errMsg(e), 'error') } finally { setBusyId(null) } }

  return (
    <div className="space-y-5">
      {stats && <p className="text-sm text-primary-600">{stats.document_count} sources · {stats.chunk_count} passages · {stats.embedded_chunks > 0 ? 'semantic + keyword search' : 'keyword search'}</p>}
      {isAdmin && <AddSource onAdded={refresh} />}
      <div className="flex flex-wrap items-end gap-3"><div className="w-56"><SelectField label="Category" placeholder="All categories" value={cat} onChange={(e) => setCat(e.target.value)} options={CATEGORIES.map(([value, label]) => ({ value, label }))} /></div></div>
      <DataState loading={loading} error={error} onRetry={reload} empty={data?.length === 0}
        emptyNode={<EmptyState icon={BookOpen} title="No sources yet">{isAdmin ? 'Add your first source above so the assistant can cite it.' : 'An administrator has not added any sources yet. The assistant will answer with general guidance only.'}</EmptyState>}>
        <ul className="space-y-3">
          {(data || []).map((d) => (
            <li key={d.id}><Card className="!p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0"><h3 className="font-semibold">{d.title}</h3>
                  <p className="text-xs text-primary-500">{[d.publisher, d.category.replace('_', ' '), d.source_type, d.filename].filter(Boolean).join(' · ')}</p></div>
                <div className="flex flex-wrap gap-1.5">
                  {d.verification_status === 'verified' ? <Badge tone="success" icon={ShieldCheck}>Verified{d.last_verified_at ? ` · ${fmtDate(d.last_verified_at)}` : ''}</Badge>
                    : d.verification_status === 'rejected' ? <Badge tone="danger">Rejected</Badge> : <Badge tone="warning">Unverified</Badge>}
                  <Badge tone={ING_TONE[d.ingestion_status]}>{d.ingestion_status}</Badge>
                </div>
              </div>
              {d.ingestion_error && <p className={`mt-2 text-xs ${d.ingestion_status === 'failed' ? 'text-red-700' : 'text-primary-500'}`}>{d.ingestion_error}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-primary-500">
                <span>{d.chunk_count} passages</span>
                {d.source_url && <a className="link inline-flex items-center gap-1" href={d.source_url} target="_blank" rel="noreferrer noopener">Open source<ExternalLink className="h-3 w-3" aria-hidden /></a>}
              </div>
              {isAdmin && (
                <div className="mt-3 flex flex-wrap gap-1 border-t border-warm-200 pt-3">
                  {d.verification_status !== 'verified'
                    ? <Button size="sm" variant="ghost" icon={ShieldCheck} loading={busyId === d.id} onClick={() => act(d.id, () => api.verifyDocument(d.id, 'verified'), 'Marked verified')}>Mark verified</Button>
                    : <Button size="sm" variant="ghost" icon={ShieldOff} onClick={() => act(d.id, () => api.verifyDocument(d.id, 'unverified'), 'Marked unverified')}>Unverify</Button>}
                  {d.verification_status !== 'rejected' && <Button size="sm" variant="ghost" onClick={() => act(d.id, () => api.verifyDocument(d.id, 'rejected'), 'Source rejected (excluded from answers)')}>Reject</Button>}
                  <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => act(d.id, () => api.indexDocument(d.id), 'Re-indexed')}>Re-index</Button>
                  <Button size="sm" variant="ghost" icon={Trash2} className="text-red-700" onClick={() => setDel(d)}>Delete</Button>
                </div>
              )}
            </Card></li>
          ))}
        </ul>
      </DataState>
      <ConfirmDialog open={!!del} title="Delete this source?" message={`"${del?.title}" and its indexed passages will be removed. The assistant will no longer cite it.`} onConfirm={() => act(del.id, () => api.deleteDocument(del.id), 'Source deleted').then(() => setDel(null))} onClose={() => setDel(null)} />
    </div>
  )
}
