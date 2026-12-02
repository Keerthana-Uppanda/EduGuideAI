import { useState } from 'react'
import { Users } from 'lucide-react'
import * as api from '../api/workspace'
import { errMsg } from '../api/client'
import useFetch from '../hooks/useFetch'
import { Alert, Badge, Button, Card, DataState, EmptyState, Modal, PageHeader, ProgressBar, TextField, useToast } from '../components/ui'

const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0)

function SharedView({ id, onClose }) {
  const { data, loading, error } = useFetch(() => api.fetchSharedView(id), [id])
  const s = data?.shared || {}
  return (
    <Modal open onClose={onClose} wide title={data ? `${data.student_name}'s shared information` : 'Shared information'}>
      <DataState loading={loading} error={error}>
        {data && (
          <div className="space-y-4">
            <Alert type="info">You are seeing only what {data.student_name} chose to share. They can change or stop this at any time.</Alert>
            {Object.keys(s).length === 0 && <p className="text-sm text-primary-600">Nothing is being shared yet.</p>}
            {s.goals && <Card><h3 className="mb-2 font-semibold">Goals and interests</h3><dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-primary-500">Stage</dt><dd>{s.goals.academic_stage || '-'}</dd></div><div><dt className="text-xs text-primary-500">Field of study</dt><dd>{s.goals.field_of_study || '-'}</dd></div>
              <div><dt className="text-xs text-primary-500">Target qualification</dt><dd>{s.goals.target_qualification || '-'}</dd></div><div><dt className="text-xs text-primary-500">Career interests</dt><dd>{s.goals.career_interests.join(', ') || '-'}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs text-primary-500">Learning goals</dt><dd>{s.goals.learning_goals || '-'}</dd></div></dl></Card>}
            {s.progress && <Card><h3 className="mb-3 font-semibold">Progress</h3>
              <p className="mb-1 text-sm">Study tasks: {s.progress.tasks_done} of {s.progress.tasks_total} done</p><ProgressBar value={pct(s.progress.tasks_done, s.progress.tasks_total)} label="Tasks" className="mb-3" />
              <p className="mb-1 text-sm">Roadmap milestones: {s.progress.milestones_done} of {s.progress.milestones_total} done</p><ProgressBar value={pct(s.progress.milestones_done, s.progress.milestones_total)} label="Milestones" /></Card>}
            {s.saved && <Card><h3 className="mb-2 font-semibold">Options they are considering</h3>{s.saved.length === 0 ? <p className="text-sm text-primary-600">Nothing saved yet.</p> :
              <ul className="space-y-1 text-sm">{s.saved.map((x, i) => <li key={i}><Badge tone="accent">{x.kind}</Badge> <strong>{x.title}</strong> <span className="text-primary-500">{x.subtitle}</span></li>)}</ul>}</Card>}
          </div>
        )}
      </DataState>
    </Modal>
  )
}

export default function ParentPage() {
  const toast = useToast()
  const { data, loading, error, reload } = useFetch(api.listConsents)
  const [student, setStudent] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [view, setView] = useState(null)
  const send = async (e) => {
    e.preventDefault(); if (!student.trim()) return
    setBusy(true); setMsg('')
    try { const r = await api.requestConsent(student.trim()); setMsg(r.data.message); setStudent(''); reload() } catch (err) { toast.push(errMsg(err), 'error') } finally { setBusy(false) }
  }
  const stop = async (c) => { try { await api.revokeConsent(c.id); toast.push('Link removed'); reload() } catch (e) { toast.push(errMsg(e), 'error') } }
  const list = (data || []).filter((c) => c.status === 'active' || c.status === 'pending')
  return (
    <>
      <PageHeader title="Your students" subtitle="Follow your child's progress - only with their permission." />
      <Card className="mb-6">
        <h2 className="mb-1 font-semibold">Link with a student</h2>
        <p className="mb-3 text-sm text-primary-600">Enter your child's username or email. They will get a request and choose what to share. You cannot see anything until they accept.</p>
        <form onSubmit={send} className="flex flex-col gap-2 sm:flex-row sm:items-end"><div className="flex-1"><TextField label="Student's username or email" value={student} onChange={(e) => setStudent(e.target.value)} /></div><Button type="submit" loading={busy}>Send request</Button></form>
        {msg && <Alert type="success" className="mt-3">{msg}</Alert>}
      </Card>
      <DataState loading={loading} error={error} onRetry={reload} empty={list.length === 0}
        emptyNode={<EmptyState icon={Users} title="No linked students yet">Send a request above. Meanwhile, the AI assistant and the scholarship pages can help you learn how things work.</EmptyState>}>
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((c) => (
            <Card key={c.id}>
              <p className="font-semibold">{c.student_name}</p>
              {c.status === 'pending' ? <><Badge tone="warning">Waiting for their reply</Badge><div className="mt-3"><Button variant="secondary" size="sm" onClick={() => stop(c)}>Cancel request</Button></div></>
                : <><Badge tone="success">Sharing active</Badge><p className="mt-2 text-xs text-primary-500">Shared: {[c.share_goals && 'goals', c.share_progress && 'progress', c.share_saved && 'saved options'].filter(Boolean).join(', ') || 'nothing yet'}</p>
                  <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => setView(c.id)}>View shared information</Button><Button variant="ghost" size="sm" onClick={() => stop(c)}>Remove link</Button></div></>}
            </Card>
          ))}
        </div>
      </DataState>
      {view && <SharedView id={view} onClose={() => setView(null)} />}
    </>
  )
}
