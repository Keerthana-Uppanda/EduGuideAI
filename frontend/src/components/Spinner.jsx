import { Loader2 } from 'lucide-react'

export default function Spinner({ fullPage = false, label = 'Loading' }) {
  const spinner = <Loader2 className="h-6 w-6 animate-spin text-accent-600" aria-hidden />
  return fullPage ? (
    <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label={label}>{spinner}</div>
  ) : (
    <span role="status" aria-label={label}>{spinner}</span>
  )
}
