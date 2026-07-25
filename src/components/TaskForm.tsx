import { useState } from 'react'

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

const ERR_STYLE: React.CSSProperties = {
  minHeight: 18, margin: '4px 0 0', fontSize: 12,
  color: '#dc2626', lineHeight: 1.4,
}

export interface TaskFormValues {
  name: string
  category: string
  schedules: {
    day_of_week: number
    start_time: string
    reminder_minutes_before: number | null
  }[]
}

interface Props {
  initial?: TaskFormValues
  onSubmit: (values: TaskFormValues) => void
  loading: boolean
}

function validate(name: string, category: string) {
  const n = name && name.length > 100 ? 'max 100 characters' : ''
  const c = category && category.length > 50 ? 'max 50 characters' : ''
  return { n, c }
}

export default function TaskForm({ initial, onSubmit, loading }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [schedules, setSchedules] = useState(initial?.schedules ?? [])
  const [touched, setTouched] = useState({ name: false, category: false })

  const errs = validate(name, category)

  function touch(field: keyof typeof touched) {
    setTouched(t => ({ ...t, [field]: true }))
  }

  function addSlot() {
    setSchedules(prev => [
      ...prev,
      { day_of_week: new Date().getDay(), start_time: '09:00', reminder_minutes_before: null },
    ])
  }

  function removeSlot(i: number) {
    setSchedules(prev => prev.filter((_, idx) => idx !== i))
  }

  function updateSlot(i: number, patch: Partial<TaskFormValues['schedules'][number]>) {
    setSchedules(prev => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)))
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setTouched({ name: true, category: true })
    if (errs.n || errs.c) return
    onSubmit({ name, category, schedules })
  }

  return (
    <form onSubmit={handleSubmit} style={{ gap: 0 }}>
      <div style={{ marginBottom: 10 }}>
        <input
          placeholder="task name"
          value={name}
          onChange={e => { setName(e.target.value); touch('name') }}
          style={touched.name && errs.n ? { borderColor: '#dc2626' } : {}}
          required
        />
        <p style={ERR_STYLE}>{touched.name ? errs.n : ''}</p>
      </div>
      <div style={{ marginBottom: 10 }}>
        <input
          placeholder="category"
          value={category}
          onChange={e => { setCategory(e.target.value); touch('category') }}
          style={touched.category && errs.c ? { borderColor: '#dc2626' } : {}}
          required
        />
        <p style={ERR_STYLE}>{touched.category ? errs.c : ''}</p>
      </div>

      <div>
        <p>time slots</p>
        {schedules.map((s, i) => (
          <div key={i}>
            <select
              value={s.day_of_week}
              onChange={e => updateSlot(i, { day_of_week: Number(e.target.value) })}
            >
              {DAYS.map((d, idx) => (
                <option key={d} value={idx}>{d}</option>
              ))}
            </select>
            <input
              type="time"
              value={s.start_time}
              onChange={e => updateSlot(i, { start_time: e.target.value })}
            />
            <select
              value={s.reminder_minutes_before ?? ''}
              onChange={e =>
                updateSlot(i, {
                  reminder_minutes_before: e.target.value ? Number(e.target.value) : null,
                })
              }
            >
              <option value="">no reminder</option>
              <option value="5">5 min before</option>
              <option value="10">10 min before</option>
              <option value="15">15 min before</option>
              <option value="30">30 min before</option>
              <option value="60">1 hr before</option>
            </select>
            <button type="button" onClick={() => removeSlot(i)}>remove</button>
          </div>
        ))}
        <button type="button" onClick={addSlot}>+ add time slot</button>
      </div>

      <button className="btn-primary" type="submit" disabled={loading} style={{ width: '100%', marginTop: 4 }}>
        {loading ? '…' : 'save'}
      </button>
    </form>
  )
}
