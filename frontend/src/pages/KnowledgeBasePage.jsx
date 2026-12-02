import { useAuth } from '../context/AuthContext'
import SourcesManager from '../components/SourcesManager'
import { PageHeader } from '../components/ui'

export default function KnowledgeBasePage() {
  const { role } = useAuth()
  return (
    <>
      <PageHeader title="Sources" subtitle={role === 'admin' ? 'Manage the documents the assistant can cite. Verification is decided here - uploading never verifies a source.' : 'These are the documents the assistant can cite. Each shows whether an administrator has verified it.'} />
      <SourcesManager isAdmin={role === 'admin'} />
    </>
  )
}
