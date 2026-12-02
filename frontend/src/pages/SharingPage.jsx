import { useState } from 'react'
import { HeartHandshake, ShieldCheck } from 'lucide-react'
import * as api from '../api/workspace'
import { errMsg } from '../api/client'
import useFetch from '../hooks/useFetch'
import { Alert, Badge, Button, Card, DataState, EmptyState, PageHeader, Toggle, useToast } from '../components/ui'

const SCOPES = [['share_goals', 'Goals & interests', 'Academic stage, field of study, career interests and learning goals.'],
  ['share_progress', 'Progress summary', 'Only counts: tasks and milestones done out of total. Task titles are not shown.'],
  ['share_saved', 'Saved options', 'Names of programs, scholarships and careers you saved.']]
const NEVER = 'Never shared: your chats with the assistant, resume analyses, notes, email or any other personal details.'

function Request({ c, reload }) {
  const toast = useToast()
  const [s, setS] = useState({ share_goals: true, share_progress: true, share_saved: false })
  const [busy, setBusy] = useState(false)
  const respond = async (accept) => {
    setBusy(true)
    try { await api.respondConsent(c.id, { accept, ...s }); toast.push(accept ? 'Sharing started' : 'Request declined'); reload() } catch (e) { toast.push(errMsg(e), 'error') } finally { setBusy(false) }
  }
  return (
    <Card>
      <p className="font-semibold">{c.parent_name} wants to follow your progress</p>
      <p className="mb-3 text-sm text-primary-600">Nothing is shared unless you accept. Choose exactly what they can see:</p>
      <div className="space-y-3">{SCOPES.map(([k, l, d]) => <Toggle key={k} label={l} description={d} checked={s[k]} onChange={(v) => setS({ ...s, [k]: v })} />)}</div>
      <p className="mt-3 text-xs text-primary-500">{NEVER}</p>
      <div className="mt-4 flex gap-2"><Button loading={busy} onClick={() => respond(true)}>Accept and share selected</Button><Button variant="secondary" disabled={busy} onClick={() => respond(false)}>Decline</Button></div>
    </Card>
  )
}

function Active({ c, reload }) {
  const toast = useToast()
  const patch = async (changes) => { try { await api.updateConsent(c.id, changes); reload() } catch (e) { toast.push(errMsg(e), 'error') } }
  const revoke = async () => { try { await api.revokeConsent(c.id); toast.push('Sharing stopped'); reload() } catch (e) { toast.push(errMsg(e), 'error') } }
  return (
    <Card>
      <div className="flex items-start justify-between gap-2"><div><p className="font-semibold">{c.parent_name}</p><Badge tone="success" icon={ShieldCheck}>Sharing active</Badge></div>
        <Button variant="danger" size="sm" onClick={revoke}>Stop sharing</Button></div>
      <div className="mt-4 space-y-3">{SCOPES.map(([k, l, d]) => <Toggle key={k} label={l} description={d} checked={c[k]} onChange={(v) => patch({ [k]: v })} />)}</div>
      <p className="mt-3 text-xs text-primary-500">{NEVER} Changes apply immediately.</p>
    </Card>
  )
}

export default function SharingPage() {
  const { data, loading, error, reload } = useFetch(api.listConsents)
  const pending = (data || []).filter((c) => c.status === 'pending')
  const active = (data || []).filter((c) => c.status === 'active')
  return (
    <>
      <PageHeader title="Family sharing" subtitle="You decide if a parent or guardian can follow your progress - and what they see." />
      <Alert type="info" className="mb-5">A parent can send you a request using your username or email. You will see it here and can accept, change or stop it at any time.</Alert>
      <DataState loading={loading} error={error} onRetry={reload} empty={pending.length + active.length === 0}
        emptyNode={<EmptyState icon={HeartHandshake} title="No sharing requests">Nothing is shared with anyone. If a parent sends a request, it will appear here.</EmptyState>}>
        <div className="space-y-4">
          {pending.length > 0 && <section aria-label="Pending requests"><h2 className="mb-2 font-semibold">Requests waiting for you</h2><div className="space-y-4">{pending.map((c) => <Request key={c.id} c={c} reload={reload} />)}</div></section>}
          {active.length > 0 && <section aria-label="Active sharing"><h2 className="mb-2 font-semibold">Currently sharing</h2><div className="space-y-4">{active.map((c) => <Active key={c.id} c={c} reload={reload} />)}</div></section>}
        </div>
      </DataState>
    </>
  )
}
