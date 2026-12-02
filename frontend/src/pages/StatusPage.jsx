import { CheckCircle2, XCircle } from 'lucide-react'
import { fetchHealth } from '../api/health'
import { fetchRagStats } from '../api/documents'
import useFetch from '../hooks/useFetch'
import { Card, DataState, PageHeader } from '../components/ui'

const Row = ({ label, ok, children }) => (
  <div className="flex items-center justify-between gap-3 border-b border-warm-200 py-3 last:border-0">
    <span className="text-sm font-medium">{label}</span>
    <span className="flex items-center gap-2 text-sm">{children}{ok === undefined ? null : ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-label="OK" /> : <XCircle className="h-4 w-4 text-amber-600" aria-label="Needs attention" />}</span>
  </div>
)

export default function StatusPage() {
  const { data: h, loading, error, reload } = useFetch(fetchHealth)
  const { data: r } = useFetch(fetchRagStats)
  return (
    <>
      <PageHeader title="System status" subtitle="Live check of the API, database and AI configuration (no secrets are shown)." />
      <DataState loading={loading} error={error} onRetry={reload}>
        {h && (
          <Card>
            <Row label="API server" ok={h.status === 'ok'}>{h.service} v{h.version}</Row>
            <Row label="Database" ok={h.database === 'ok'}>{h.database}</Row>
            <Row label="Gemini API key" ok={h.gemini_configured}>{h.gemini_configured ? `configured (${h.gemini_model})` : 'not configured'}</Row>
            <Row label="Retrieval mode">{h.retrieval_mode}</Row>
            {r && <Row label="Indexed sources">{r.indexed_documents} of {r.document_count} ({r.chunk_count} passages)</Row>}
            <Row label="Django / Python">{h.django_version} / {h.python_version}</Row>
            <Row label="Debug mode">{String(h.debug)}</Row>
            {h.ai_message && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{h.ai_message}</p>}
          </Card>
        )}
      </DataState>
    </>
  )
}
