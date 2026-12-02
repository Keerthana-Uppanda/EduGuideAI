import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, Award, CalendarClock, CheckCircle2, ExternalLink, GraduationCap, ListChecks, Map, Sparkles } from 'lucide-react'
import { fetchDashboard } from '../api/workspace'
import useFetch from '../hooks/useFetch'
import { useT } from '../i18n'
import { useAuth } from '../context/AuthContext'
import { Alert, Badge, Card, DataState, EmptyState, PageHeader, ProgressBar, Skeleton, Stat, fmtDate } from '../components/ui'

const Section = ({ title, action, children }) => (
  <Card>
    <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-base font-semibold">{title}</h2>{action}</div>
    {children}
  </Card>
)

export default function DashboardPage() {
  const { t } = useT()
  const { user } = useAuth()
  const { data: d, loading, error, reload } = useFetch(fetchDashboard)

  return (
    <>
      <PageHeader title={`${t('dash.welcome')}, ${d?.profile?.name || user?.first_name || user?.username}`}
        subtitle={d?.profile?.academic_stage || d?.profile?.field_of_study ? [d.profile.academic_stage, d.profile.field_of_study].filter(Boolean).join(' · ') : 'Here is where things stand today.'} />
      <DataState loading={loading} error={error} onRetry={reload}
        skeleton={<div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40" />)}</div>}>
        {d && (
          <div className="space-y-4">
            {d.overdue_tasks.length > 0 && (
              <Alert type="warning" title={`${d.overdue_tasks.length} overdue task${d.overdue_tasks.length > 1 ? 's' : ''}`}>
                <Link className="underline" to="/planner">Open your planner</Link> to reschedule or finish them.
              </Alert>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat icon={GraduationCap} label="Saved programs" value={d.counts.saved_programs} />
              <Stat icon={Award} label="Saved scholarships" value={d.counts.saved_scholarships} />
              <Stat icon={ListChecks} label="Open tasks" value={d.counts.tasks_open} />
              <Stat icon={CheckCircle2} label="Tasks completed" value={d.counts.tasks_done} />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
                <Section title="Recommended next actions">
                  {d.recommended_actions.length === 0
                    ? <p className="text-sm text-primary-600">You are all caught up. Ask the assistant what to explore next.</p>
                    : <ul className="space-y-2">{d.recommended_actions.map((a) => (
                      <li key={a.key}><Link to={a.to} className="flex items-center gap-3 rounded-lg border border-warm-200 p-3 text-sm hover:bg-primary-50"><Sparkles className="h-4 w-4 shrink-0 text-accent-600" aria-hidden />{a.text}</Link></li>
                    ))}</ul>}
                </Section>

                <Section title="Skill readiness" action={<Link className="link text-xs" to="/profile">Edit skills</Link>}>
                  {d.skills.length === 0
                    ? <EmptyState icon={Sparkles} title="No skills added yet" action={<Link to="/profile" className="btn-secondary btn-sm">Add your skills</Link>}>Add skills with a level from 0 to 5 to see your readiness for careers.</EmptyState>
                    : <div className="h-56" role="img" aria-label={`Skill levels: ${d.skills.map((s) => `${s.name} ${s.level} of 5`).join(', ')}`}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={d.skills} layout="vertical" margin={{ left: 10, right: 16 }}>
                          <CartesianGrid horizontal={false} stroke="#e9e6de" />
                          <XAxis type="number" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} fontSize={12} />
                          <YAxis type="category" dataKey="name" width={96} fontSize={12} />
                          <Tooltip formatter={(v) => [`${v} / 5`, 'Level']} />
                          <Bar dataKey="level" fill="#12a69d" radius={[0, 6, 6, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>}
                </Section>

                <Section title="Learning roadmaps" action={<Link className="link text-xs" to="/planner">Manage</Link>}>
                  {d.roadmaps.length === 0
                    ? <EmptyState icon={Map} title="No roadmap yet" action={<Link to="/planner" className="btn-secondary btn-sm">Create a roadmap</Link>}>Turn a career goal into milestones you can tick off.</EmptyState>
                    : <ul className="space-y-4">{d.roadmaps.map((r) => (
                      <li key={r.id}><div className="mb-1 flex justify-between text-sm"><span className="font-medium">{r.title}</span><span className="text-primary-500">{r.progress}%</span></div><ProgressBar value={r.progress} label={`${r.title} progress`} /></li>
                    ))}</ul>}
                </Section>
              </div>

              <div className="space-y-4">
                <Section title="Upcoming this week" action={<Link className="link text-xs" to="/planner">Planner</Link>}>
                  {d.upcoming_tasks.length === 0 ? <p className="text-sm text-primary-600">No tasks due in the next 7 days.</p>
                    : <ul className="space-y-2">{d.upcoming_tasks.map((tk) => (
                      <li key={tk.id} className="flex items-start gap-2 text-sm"><CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-primary-400" aria-hidden /><span><span className="font-medium">{tk.title}</span><br /><span className="text-xs text-primary-500">Due {fmtDate(tk.due_date)}</span></span></li>
                    ))}</ul>}
                </Section>

                <Section title="Scholarship deadlines">
                  {d.scholarship_deadlines.length === 0 ? <p className="text-sm text-primary-600">Save scholarships to see their deadlines here.</p>
                    : <ul className="space-y-3">{d.scholarship_deadlines.map((s) => (
                      <li key={s.id} className="text-sm"><p className="font-medium">{s.name}</p>
                        <p className="text-xs text-primary-500">{fmtDate(s.deadline)} {s.verified ? <Badge tone="success">Verified date</Badge> : <Badge tone="warning">Unverified date</Badge>} {s.is_demo && <Badge tone="info">Sample</Badge>}</p></li>
                    ))}</ul>}
                </Section>

                <Section title="Recent resources">
                  {d.recent_resources.length === 0 ? <p className="text-sm text-primary-600">Saved resources appear here.</p>
                    : <ul className="space-y-2">{d.recent_resources.map((r) => (
                      <li key={r.id} className="text-sm">{r.url ? <a className="link inline-flex items-center gap-1" href={r.url} target="_blank" rel="noreferrer noopener">{r.title}<ExternalLink className="h-3 w-3" aria-hidden /></a> : r.title}</li>
                    ))}</ul>}
                </Section>
                {!d.profile.onboarding_complete && <Alert type="info" title="Finish your profile"><Link className="underline" to="/profile">Complete onboarding</Link> to personalise eligibility indicators and skill gaps.</Alert>}
                {d.overdue_tasks.length > 0 && <p className="flex items-center gap-1 text-xs text-amber-800"><AlertTriangle className="h-3 w-3" aria-hidden />Overdue items are listed in your planner.</p>}
              </div>
            </div>
          </div>
        )}
      </DataState>
    </>
  )
}
