import { useState } from 'react'

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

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

export default function TaskForm({ initial, onSubmit, loading }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [schedules, setSchedules] = useState(initial?.schedules ?? [])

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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    onSubmit({ name, category, schedules })
  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        placeholder="task name"
        value={name}
        onChange={e => setName(e.target.value)}
        required
      />
      <input
        placeholder="category"
        value={category}
        onChange={e => setCategory(e.target.value)}
        required
      />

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
