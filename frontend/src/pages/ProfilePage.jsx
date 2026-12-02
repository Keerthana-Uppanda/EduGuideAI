
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Info, Plus, X } from 'lucide-react'
import { fetchProfile, updateProfile } from '../api/auth'
import { errMsg, fieldErrors } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n'
import useFetch from '../hooks/useFetch'
import {
  Alert,
  Button,
  Card,
  DataState,
  PageHeader,
  SelectField,
  TextArea,
  TextField,
  useToast,
} from '../components/ui'

const STAGES = [
  'Class 10',
  'Class 11-12',
  'Diploma',
  'Undergraduate',
  'Postgraduate',
  'Working / career change',
]

const STYLES = [
  { value: 'visual', label: 'Visual (videos, diagrams)' },
  { value: 'reading', label: 'Reading and notes' },
  { value: 'practice', label: 'Learning by doing' },
  { value: 'discussion', label: 'Discussion with others' },
]

const LANGUAGES = [
  { value: 'en', label: '🇬🇧 English' },
  { value: 'hi', label: '🇮🇳 हिन्दी (Hindi)' },
  { value: 'kn', label: '🇮🇳 ಕನ್ನಡ (Kannada)' },
  { value: 'te', label: '🇮🇳 తెలుగు (Telugu)' },
  { value: 'ta', label: '🇮🇳 தமிழ் (Tamil)' },
  { value: 'ml', label: '🇮🇳 മലയാളം (Malayalam)' },
]

const csv = (a) => (a || []).join(', ')
const unCsv = (s) =>
  (s || '').split(',').map((x) => x.trim()).filter(Boolean)

export default function ProfilePage() {
  const { user, role, refresh } = useAuth()
  const { setLang } = useT()
  const toast = useToast()
  const [params] = useSearchParams()
  const { data, loading, error, reload } = useFetch(fetchProfile)

  const [f, setF] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [skill, setSkill] = useState('')

  const isStudent = role === 'student'

  useEffect(() => {
    if (data) {
      setF({
        ...data,
        language: data.language || 'en',
        career_interests: csv(data.career_interests),
        preferred_locations: csv(data.preferred_locations),
        current_percentage: data.current_percentage ?? '',
        skills: data.skills || [],
      })
    }
  }, [data])

  const set = (key) => (e) => {
    setF((previous) => ({
      ...previous,
      [key]: e.target.value,
    }))
  }

  const save = async (e) => {
    e.preventDefault()

    if (!f || busy) return

    setBusy(true)
    setErrors({})

    const body = isStudent
      ? {
          ...f,
          career_interests: unCsv(f.career_interests),
          preferred_locations: unCsv(f.preferred_locations),
          current_percentage:
            f.current_percentage === '' ? null : f.current_percentage,
          onboarding_complete: true,
        }
      : {
          first_name: f.first_name,
          last_name: f.last_name,
          language: f.language,
        }

    delete body.username
    delete body.email
    delete body.role

    try {
      await updateProfile(body)
      await refresh()
      setLang(f.language)
      toast.push('Profile saved')
      await reload()
    } catch (err) {
      const fe = fieldErrors(err) || {}

      console.error('Profile save failed:', err)
      console.error('Profile field errors:', fe)

      setErrors(fe)

      toast.push(
        Object.keys(fe).length
          ? 'Please fix the highlighted fields'
          : errMsg(err),
        'error',
      )
    } finally {
      setBusy(false)
    }
  }

  const addSkill = () => {
    const name = skill.trim()

    if (
      name &&
      !(f.skills || []).some(
        (item) => item.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      setF((previous) => ({
        ...previous,
        skills: [...(previous.skills || []), { name, level: 2 }],
      }))
    }

    setSkill('')
  }

  const removeSkill = (name) => {
    setF((previous) => ({
      ...previous,
      skills: previous.skills.filter((item) => item.name !== name),
    }))
  }

  const updateSkillLevel = (name, level) => {
    setF((previous) => ({
      ...previous,
      skills: previous.skills.map((item) =>
        item.name === name ? { ...item, level } : item,
      ),
    }))
  }

  return (
    <>
      <PageHeader
        title="Your profile"
        subtitle={
          isStudent
            ? 'Everything here is optional and you can change it any time.'
            : 'Your account details.'
        }
      />

      {params.get('welcome') && isStudent && (
        <Alert
          type="success"
          className="mb-4"
          title="Welcome to EDUguide AI!"
        >
          Tell us a little about yourself below. It helps personalise
          eligibility checks and skill gaps. Skip anything you prefer not
          to share.
        </Alert>
      )}

      <DataState loading={loading && !f} error={error} onRetry={reload}>
        {f && (
          <form onSubmit={save} className="space-y-5">
            <Card>
              <h2 className="mb-3 font-semibold">Account</h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="First name"
                  value={f.first_name || ''}
                  onChange={set('first_name')}
                  error={errors.first_name}
                />

                <TextField
                  label="Last name"
                  value={f.last_name || ''}
                  onChange={set('last_name')}
                  error={errors.last_name}
                />

                <TextField
                  label="Username"
                  value={user?.username || ''}
                  disabled
                />

                <TextField
                  label="Email"
                  value={user?.email || ''}
                  disabled
                />

                <SelectField
                  label="Preferred language"
                  value={f.language || 'en'}
                  onChange={(e) => {
                    const language = e.target.value

                    setF((previous) => ({
                      ...previous,
                      language,
                    }))

                    setLang(language)
                  }}
                  options={LANGUAGES}
                  help="Also used when asking the AI to reply."
                  error={errors.language}
                />
              </div>
            </Card>

            {isStudent && (
              <>
                <Alert type="info">
                  <Info
                    className="mr-1 inline h-3.5 w-3.5"
                    aria-hidden
                  />
                  We ask for this only to personalise suggestions (for
                  example whether you meet a program's listed minimum
                  percentage). We never ask for caste, religion, income
                  or ID numbers. Parents see nothing unless you choose
                  to share it.
                </Alert>

                <Card>
                  <h2 className="mb-3 font-semibold">Academic profile</h2>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <SelectField
                      label="Current stage"
                      placeholder="Choose…"
                      value={f.academic_stage || ''}
                      onChange={set('academic_stage')}
                      options={STAGES}
                      error={errors.academic_stage}
                    />

                    <TextField
                      label="Field of study"
                      value={f.field_of_study || ''}
                      onChange={set('field_of_study')}
                      placeholder="e.g. Computer Science"
                      error={errors.field_of_study}
                    />

                    <TextField
                      label="Latest percentage (optional)"
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={f.current_percentage}
                      onChange={set('current_percentage')}
                      error={errors.current_percentage}
                      help="Used only for eligibility indicators."
                    />

                    <TextField
                      label="Target qualification"
                      value={f.target_qualification || ''}
                      onChange={set('target_qualification')}
                      placeholder="e.g. B.Tech, MBA"
                      error={errors.target_qualification}
                    />

                    <TextField
                      label="Career interests"
                      value={f.career_interests}
                      onChange={set('career_interests')}
                      help="Separate with commas"
                      error={errors.career_interests}
                    />

                    <TextField
                      label="Preferred locations"
                      value={f.preferred_locations}
                      onChange={set('preferred_locations')}
                      help="Separate with commas"
                      error={errors.preferred_locations}
                    />

                    <TextField
                      label="Budget range (optional)"
                      value={f.budget_range || ''}
                      onChange={set('budget_range')}
                      placeholder="e.g. up to ₹1,00,000 per year"
                      error={errors.budget_range}
                    />

                    <SelectField
                      label="How do you learn best?"
                      placeholder="Choose…"
                      value={f.learning_style || ''}
                      onChange={set('learning_style')}
                      options={STYLES}
                      error={errors.learning_style}
                    />

                    <div className="sm:col-span-2">
                      <TextArea
                        label="Learning goals"
                        value={f.learning_goals || ''}
                        onChange={set('learning_goals')}
                        help="What do you want to achieve in the next year?"
                        error={errors.learning_goals}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <TextField
                        label="Accessibility preferences (optional)"
                        value={f.accessibility_notes || ''}
                        onChange={set('accessibility_notes')}
                        help="Anything that would make this app or your learning easier for you."
                        error={errors.accessibility_notes}
                      />
                    </div>
                  </div>
                </Card>

                <Card>
                  <h2 className="mb-1 font-semibold">Skills</h2>

                  <p className="mb-3 text-xs text-primary-500">
                    Rate yourself honestly from 0 (none) to 5 (can teach
                    others). This powers your skill-gap charts.
                  </p>

                  <ul className="mb-3 space-y-2">
                    {(f.skills || []).map((item) => (
                      <li
                        key={item.name}
                        className="flex items-center gap-3"
                      >
                        <span className="w-32 truncate text-sm font-medium sm:w-44">
                          {item.name}
                        </span>

                        <input
                          type="range"
                          min="0"
                          max="5"
                          value={item.level}
                          aria-label={`${item.name} level`}
                          onChange={(e) =>
                            updateSkillLevel(
                              item.name,
                              Number(e.target.value),
                            )
                          }
                          className="flex-1 accent-accent-600"
                        />

                        <span className="w-6 text-sm tabular-nums">
                          {item.level}
                        </span>

                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => removeSkill(item.name)}
                          className="rounded p-2 text-primary-400 hover:text-red-600"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </li>
                    ))}

                    {(f.skills || []).length === 0 && (
                      <li className="text-sm text-primary-500">
                        No skills added yet.
                      </li>
                    )}
                  </ul>

                  <div className="flex gap-2">
                    <input
                      aria-label="Add a skill"
                      className="input"
                      placeholder="e.g. Python, Excel, SQL"
                      value={skill}
                      onChange={(e) => setSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          addSkill()
                        }
                      }}
                    />

                    <Button
                      type="button"
                      variant="secondary"
                      icon={Plus}
                      onClick={addSkill}
                    >
                      Add
                    </Button>
                  </div>
                </Card>
              </>
            )}

            <Button type="submit" loading={busy}>
              Save profile
            </Button>
          </form>
        )}
      </DataState>
    </>
  )
}
