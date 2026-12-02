import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Alert, Badge, DataState, EmptyState, Modal, Pagination, RichText, SourceMeta, Tabs, TextField, Toggle } from '../components/ui'
import { LanguageProvider, useT } from '../i18n'

describe('RichText', () => {
  it('renders lists and bold without raw HTML', () => {
    const { container } = render(<RichText text={'Intro **bold**\n- one\n- two\n<script>alert(1)</script>'} />)
    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(container.querySelector('strong')).toHaveTextContent('bold')
    expect(container.querySelector('script')).toBeNull()
    expect(container).toHaveTextContent('<script>alert(1)</script>')
  })
})

describe('SourceMeta', () => {
  it('shows verification state and sample label', () => {
    const { rerender } = render(<SourceMeta item={{ verification_status: 'unverified', is_demo: true }} />)
    expect(screen.getByText(/Unverified/)).toBeInTheDocument()
    expect(screen.getByText('Sample data')).toBeInTheDocument()
    rerender(<SourceMeta item={{ verification_status: 'verified', last_verified_at: '2026-01-05T00:00:00Z' }} />)
    expect(screen.getByText(/^Verified/)).toBeInTheDocument()
  })
})

describe('DataState', () => {
  it('shows loading, error with retry, empty and content', async () => {
    const retry = vi.fn()
    const { rerender } = render(<DataState loading skeleton={<p>loading…</p>}>content</DataState>)
    expect(screen.getByText('loading…')).toBeInTheDocument()
    rerender(<DataState error="Boom" onRetry={retry}>content</DataState>)
    expect(screen.getByRole('alert')).toHaveTextContent('Boom')
    await userEvent.click(screen.getByText('Try again'))
    expect(retry).toHaveBeenCalled()
    rerender(<DataState empty emptyNode={<EmptyState title="Nothing here" />}>content</DataState>)
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
    rerender(<DataState>content</DataState>)
    expect(screen.getByText('content')).toBeInTheDocument()
  })
})

describe('Modal', () => {
  it('is an accessible dialog that closes on Escape', async () => {
    const onClose = vi.fn()
    render(<Modal open onClose={onClose} title="Details"><button>Inside</button></Modal>)
    expect(screen.getByRole('dialog', { name: 'Details' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })
  it('renders nothing when closed', () => {
    render(<Modal open={false} onClose={() => {}} title="Hidden">x</Modal>)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('Tabs / Toggle / Pagination / TextField', () => {
  it('Tabs switch with click and arrow keys', async () => {
    function Demo() { const [v, setV] = useState('a'); return <Tabs value={v} onChange={setV} tabs={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} /> }
    render(<Demo />)
    await userEvent.click(screen.getByRole('tab', { name: 'B' }))
    expect(screen.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true')
    screen.getByRole('tab', { name: 'B' }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('aria-selected', 'true')
  })
  it('Toggle exposes switch semantics', async () => {
    const onChange = vi.fn()
    render(<Toggle label="Share goals" checked={false} onChange={onChange} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Share goals' }))
    expect(onChange).toHaveBeenCalledWith(true)
  })
  it('Pagination hides for one page and navigates otherwise', async () => {
    const onChange = vi.fn()
    const { rerender } = render(<Pagination page={1} count={5} pageSize={12} onChange={onChange} />)
    expect(screen.queryByRole('navigation')).toBeNull()
    rerender(<Pagination page={1} count={30} pageSize={12} onChange={onChange} />)
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
    await userEvent.click(screen.getByText('Next'))
    expect(onChange).toHaveBeenCalledWith(2)
  })
  it('TextField labels the input and announces errors', () => {
    render(<TextField label="Email" error="Enter a valid email" />)
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email')
  })
  it('Alert and Badge render', () => {
    render(<><Alert type="error">Bad</Alert><Badge tone="success">OK</Badge></>)
    expect(screen.getByRole('alert')).toHaveTextContent('Bad')
    expect(screen.getByText('OK')).toBeInTheDocument()
  })
})

describe('i18n', () => {
  function Probe() { const { t, setLang } = useT(); return <><p>{t('nav.dashboard')}</p><p>{t('missing.key', 'fallback text')}</p><button onClick={() => setLang('hi')}>hi</button></> }
  it('switches to Hindi and falls back for missing keys', async () => {
    render(<LanguageProvider initial="en"><Probe /></LanguageProvider>)
    expect(screen.getByText('Dashboard')).toBeInTheDocument()
    await userEvent.click(screen.getByText('hi'))
    expect(screen.getByText('डैशबोर्ड')).toBeInTheDocument()
    expect(screen.getByText('fallback text')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('hi')
  })
})
