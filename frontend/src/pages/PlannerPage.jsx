import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Circle, ListChecks, Map, Pencil, Plus, Trash2 } from 'lucide-react'
import * as api from '../api/workspace'
import { listItems } from '../api/catalog'
import { errMsg, fieldErrors } from '../api/client'
import useFetch from '../hooks/useFetch'
import {
  Alert, Badge, Button, Card, ConfirmDialog, DataState, EmptyState, Modal, PageHeader, ProgressBar, SelectField,
  Tabs, TextArea, TextField, cx, fmtDate, useToast,
} from '../components/ui'

const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const startOfWeek = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }
const PRIORITY_TONE = { high: 'danger', medium: 'warning', low: 'neutral' }

function TaskForm({ task, roadmaps, onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState({ title: task?.title || '', description: task?.description || '', priority: task?.priority || 'medium', due_date: task?.due_date || '', status: task?.status || 'todo', milestone: task?.milestone || '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const milestones = roadmaps.flatMap((r) => r.milestones.map((m) => ({ value: m.id, label: `${r.title}: ${m.title}` })))
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErrors({})
    const body = { ...f, due_date: f.due_date || null, milestone: f.milestone || null }
    try { const r = task ? await api.updateTask(task.id, body) : await api.createTask(body); toast.push(task ? 'Task updated' : 'Task added'); onSaved(r.data) }
    catch (err) { const fe = fieldErrors(err); setErrors(fe); if (!Object.keys(fe).length) toast.push(errMsg(err), 'error') } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={task ? 'Edit task' : 'New task'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="task-form" loading={busy}>Save</Button></>}>
      <form id="task-form" onSubmit={submit} className="space-y-4">
        <TextField label="Title" required value={f.title} onChange={set('title')} error={errors.title} maxLength={200} autoFocus />
        <TextArea label="Notes" value={f.description} onChange={set('description')} />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Due date" type="date" value={f.due_date} onChange={set('due_date')} error={errors.due_date} />
          <SelectField label="Priority" value={f.priority} onChange={set('priority')} options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }]} />
          <SelectField label="Status" value={f.status} onChange={set('status')} options={[{ value: 'todo', label: 'To do' }, { value: 'doing', label: 'In progress' }, { value: 'done', label: 'Done' }]} />
        </div>
        {milestones.length > 0 && <SelectField label="Linked milestone (optional)" placeholder="None" value={f.milestone} onChange={set('milestone')} options={milestones} error={errors.milestone} />}
      </form>
    </Modal>
  )
}

function TaskRow({ t, onToggle, onEdit, onDelete }) {
  const done = t.status === 'done'
  return (
    <li className={cx('flex items-start gap-3 rounded-lg border bg-white p-3', t.is_overdue ? 'border-red-300' : 'border-warm-200')}>
      <button onClick={() => onToggle(t)} aria-label={done ? `Mark "${t.title}" as not done` : `Mark "${t.title}" as done`} className="mt-0.5 shrink-0 rounded p-1 text-primary-400 hover:text-accent-700">
        {done ? <CheckCircle2 className="h-5 w-5 text-accent-600" /> : <Circle className="h-5 w-5" />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cx('font-medium', done && 'text-primary-400 line-through')}>{t.title}</p>
        {t.description && <p className="text-xs text-primary-500">{t.description}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
          <Badge tone={PRIORITY_TONE[t.priority]}>{t.priority}</Badge>
          {t.status === 'doing' && <Badge tone="info">In progress</Badge>}
          {t.due_date && <span className={t.is_overdue ? 'font-semibold text-red-700' : 'text-primary-500'}>{t.is_overdue && <AlertTriangle className="mr-1 inline h-3 w-3" aria-hidden />}{t.is_overdue ? 'Overdue · ' : 'Due '}{fmtDate(t.due_date)}</span>}
        </div>
      </div>
      <button onClick={() => onEdit(t)} aria-label={`Edit ${t.title}`} className="rounded p-2 text-primary-400 hover:bg-primary-50"><Pencil className="h-4 w-4" /></button>
      <button onClick={() => onDelete(t)} aria-label={`Delete ${t.title}`} className="rounded p-2 text-primary-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
    </li>
  )
}

function TasksTab({ tasks, reload, setTasks, roadmaps }) {
  const toast = useToast()
  const [filter, setFilter] = useState('open')
  const [form, setForm] = useState(null)
  const [del, setDel] = useState(null)
  const shown = tasks.filter((t) => (filter === 'open' ? t.status !== 'done' : filter === 'done' ? t.status === 'done' : true))
  const toggle = async (t) => {
    try { const r = await api.updateTask(t.id, { status: t.status === 'done' ? 'todo' : 'done' }); setTasks(tasks.map((x) => (x.id === t.id ? r.data : x))) } catch (e) { toast.push(errMsg(e), 'error') }
  }
  const remove = async () => { try { await api.deleteTask(del.id); toast.push('Task deleted'); setDel(null); reload() } catch (e) { toast.push(errMsg(e), 'error') } }
  return (
    <div className="mt-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1" role="group" aria-label="Filter tasks">
          {[['open', 'Open'], ['done', 'Completed'], ['all', 'All']].map(([v, l]) => <Button key={v} size="sm" variant={filter === v ? 'primary' : 'secondary'} aria-pressed={filter === v} onClick={() => setFilter(v)}>{l}</Button>)}
        </div>
        <Button icon={Plus} onClick={() => setForm({})}>New task</Button>
      </div>
      {shown.length === 0
        ? <EmptyState icon={ListChecks} title={filter === 'done' ? 'No completed tasks yet' : 'No tasks here'} action={<Button icon={Plus} onClick={() => setForm({})}>Add a task</Button>}>Break your goals into small tasks with due dates.</EmptyState>
        : <ul className="space-y-2">{shown.map((t) => <TaskRow key={t.id} t={t} onToggle={toggle} onEdit={(x) => setForm({ task: x })} onDelete={setDel} />)}</ul>}
      {form && <TaskForm task={form.task} roadmaps={roadmaps} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload() }} />}
      <ConfirmDialog open={!!del} title="Delete task?" message={`"${del?.title}" will be permanently deleted.`} onConfirm={remove} onClose={() => setDel(null)} />
    </div>
  )
}

function WeekTab({ tasks, reload, roadmaps }) {
  const toast = useToast()
  const [start, setStart] = useState(() => startOfWeek(new Date()))
  const [form, setForm] = useState(null)
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d }), [start])
  const todayIso = iso(new Date())
  const shift = (n) => setStart((s) => { const d = new Date(s); d.setDate(d.getDate() + n * 7); return d })
  const toggle = async (t) => { try { await api.updateTask(t.id, { status: t.status === 'done' ? 'todo' : 'done' }); reload() } catch (e) { toast.push(errMsg(e), 'error') } }
  const inWeek = tasks.filter((t) => t.due_date && t.due_date >= iso(days[0]) && t.due_date <= iso(days[6]))
  const done = inWeek.filter((t) => t.status === 'done').length
  return (
    <div className="mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" icon={ChevronLeft} aria-label="Previous week" onClick={() => shift(-1)} />
          <p className="min-w-[10rem] text-center text-sm font-semibold">{fmtDate(days[0])} - {fmtDate(days[6])}</p>
          <Button variant="secondary" size="sm" icon={ChevronRight} aria-label="Next week" onClick={() => shift(1)} />
          <Button variant="ghost" size="sm" onClick={() => setStart(startOfWeek(new Date()))}>This week</Button>
        </div>
        <div className="w-48"><p className="mb-1 text-xs text-primary-500">{done} of {inWeek.length} tasks done this week</p><ProgressBar value={inWeek.length ? (100 * done) / inWeek.length : 0} label="Weekly progress" /></div>
      </div>
      <div className="grid gap-3 md:grid-cols-7">
        {days.map((d) => {
          const key = iso(d)
          const list = tasks.filter((t) => t.due_date === key)
          return (
            <section key={key} aria-label={d.toDateString()} className={cx('rounded-xl border p-2.5', key === todayIso ? 'border-accent-500 bg-accent-50' : 'border-warm-200 bg-white')}>
              <header className="mb-2 flex items-center justify-between"><h3 className="text-xs font-semibold uppercase text-primary-600">{d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</h3>
                <button onClick={() => setForm({ date: key })} aria-label={`Add task on ${d.toDateString()}`} className="rounded p-1 text-primary-400 hover:bg-primary-50"><Plus className="h-4 w-4" /></button></header>
              <ul className="space-y-1.5">
                {list.length === 0 && <li className="text-xs text-primary-300">-</li>}
                {list.map((t) => (
                  <li key={t.id}><button onClick={() => toggle(t)} className={cx('w-full rounded-lg px-2 py-1.5 text-left text-xs', t.status === 'done' ? 'bg-primary-50 text-primary-400 line-through' : t.is_overdue ? 'bg-red-50 text-red-800' : 'bg-primary-50 text-primary-900 hover:bg-primary-100')} aria-label={`${t.title}, ${t.status === 'done' ? 'done' : 'not done'}. Click to toggle.`}>{t.title}</button></li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      {form && <TaskForm task={{ due_date: form.date }} roadmaps={roadmaps} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload() }} />}
    </div>
  )
}

function RoadmapsTab({ roadmaps, reload }) {
  const toast = useToast()
  const { data: careers } = useFetch(() => listItems('careers', { page_size: 50 }))
  const [title, setTitle] = useState('')
  const [goal, setGoal] = useState('')
  const [career, setCareer] = useState('')
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState(null)
  const [ms, setMs] = useState({})

  const run = async (fn, ok) => { try { await fn(); if (ok) toast.push(ok); reload() } catch (e) { toast.push(errMsg(e), 'error') } }
  const create = async (e) => {
    e.preventDefault(); setBusy(true)
    try {
      if (career) await api.roadmapFromCareer(Number(career), target || undefined)
      else await api.createRoadmap({ title, goal, target_date: target || null })
      toast.push('Roadmap created'); setTitle(''); setGoal(''); setCareer(''); setTarget(''); reload()
    } catch (err) { toast.push(errMsg(err), 'error') } finally { setBusy(false) }
  }
  return (
    <div className="mt-4 space-y-5">
      <Card>
        <h2 className="mb-3 font-semibold">Create a roadmap</h2>
        <form onSubmit={create} className="grid gap-3 md:grid-cols-2">
          <SelectField label="Start from a career (optional)" placeholder="Blank roadmap" value={career} onChange={(e) => setCareer(e.target.value)} options={(careers?.results || []).map((c) => ({ value: c.id, label: c.title }))} help="Creates milestones from the career's skills." />
          <TextField label="Target date" type="date" value={target} onChange={(e) => setTarget(e.target.value)} />
          {!career && <><TextField label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} /><TextField label="Goal" value={goal} onChange={(e) => setGoal(e.target.value)} /></>}
          <div className="md:col-span-2"><Button type="submit" loading={busy} icon={Plus}>Create roadmap</Button></div>
        </form>
      </Card>
      {roadmaps.length === 0 ? <EmptyState icon={Map} title="No roadmaps yet">Create one above to turn a goal into milestones.</EmptyState>
        : roadmaps.map((r) => (
          <Card key={r.id}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><h2 className="text-lg font-semibold">{r.title}</h2>{r.goal && <p className="text-sm text-primary-600">{r.goal}</p>}{r.target_date && <p className="text-xs text-primary-500">Target: {fmtDate(r.target_date)}</p>}</div>
              <Button variant="ghost" size="sm" icon={Trash2} className="text-red-700" onClick={() => setDel(r)}>Delete</Button>
            </div>
            <div className="my-3 flex items-center gap-3"><div className="flex-1"><ProgressBar value={r.progress} label={`${r.title} progress`} /></div><span className="text-sm font-semibold">{r.progress}%</span></div>
            <ol className="space-y-2">
              {r.milestones.map((m) => (
                <li key={m.id} className="flex items-start gap-3 rounded-lg border border-warm-200 p-2.5">
                  <button onClick={() => run(() => api.updateMilestone(m.id, { completed: !m.completed }))} aria-label={`Mark "${m.title}" as ${m.completed ? 'not done' : 'done'}`} className="mt-0.5 rounded p-1">
                    {m.completed ? <CheckCircle2 className="h-5 w-5 text-accent-600" /> : <Circle className="h-5 w-5 text-primary-400" />}
                  </button>
                  <div className="min-w-0 flex-1"><p className={cx('text-sm font-medium', m.completed && 'text-primary-400 line-through')}>{m.title}</p>{m.target_date && <p className="text-xs text-primary-500">By {fmtDate(m.target_date)}</p>}</div>
                  <button onClick={() => run(() => api.deleteMilestone(m.id))} aria-label={`Delete milestone ${m.title}`} className="rounded p-2 text-primary-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ol>
            <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); const v = (ms[r.id] || '').trim(); if (v) run(() => api.createMilestone({ roadmap: r.id, title: v, order: r.milestones.length }), 'Milestone added').then(() => setMs({ ...ms, [r.id]: '' })) }}>
              <label className="sr-only" htmlFor={`ms-${r.id}`}>New milestone</label>
              <input id={`ms-${r.id}`} className="input" placeholder="Add a milestone…" value={ms[r.id] || ''} onChange={(e) => setMs({ ...ms, [r.id]: e.target.value })} />
              <Button type="submit" variant="secondary">Add</Button>
            </form>
          </Card>
        ))}
      <ConfirmDialog open={!!del} title="Delete roadmap?" message={`"${del?.title}" and its milestones will be deleted. Linked tasks are kept.`} onConfirm={() => run(() => api.deleteRoadmap(del.id), 'Roadmap deleted').then(() => setDel(null))} onClose={() => setDel(null)} />
    </div>
  )
}

export default function PlannerPage() {
  const [tab, setTab] = useState('tasks')
  const tasks = useFetch(() => api.listTasks())
  const roadmaps = useFetch(() => api.listRoadmaps())
  const overdue = (tasks.data || []).filter((t) => t.is_overdue).length
  const loading = tasks.loading || roadmaps.loading
  const error = tasks.error || roadmaps.error
  const reload = () => { tasks.reload(); roadmaps.reload() }
  return (
    <>
      <PageHeader title="Planner" subtitle="Tasks, a weekly view and learning roadmaps - all saved to your account." />
      {overdue > 0 && <Alert type="warning" className="mb-4" title={`${overdue} overdue task${overdue > 1 ? 's' : ''}`}>Reschedule or complete them from the Tasks tab.</Alert>}
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'tasks', label: 'Tasks' }, { value: 'week', label: 'Week view' }, { value: 'roadmaps', label: 'Roadmaps', count: roadmaps.data?.length }]} />
      <DataState loading={loading && !tasks.data} error={error} onRetry={reload}>
        {tasks.data && roadmaps.data && (tab === 'tasks' ? <TasksTab tasks={tasks.data} setTasks={tasks.setData} reload={reload} roadmaps={roadmaps.data} />
          : tab === 'week' ? <WeekTab tasks={tasks.data} reload={reload} roadmaps={roadmaps.data} />
            : <RoadmapsTab roadmaps={roadmaps.data} reload={reload} />)}
      </DataState>
    </>
  )
}
