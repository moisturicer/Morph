// create a goal with type picker (milestone, count, habit)

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import type { GoalType } from '../types'

const TYPES: { value: GoalType; label: string; description: string }[] = [
  { value: 'milestone', label: 'Milestone',    description: 'A list of steps to complete in order' },
  { value: 'count',     label: 'Count',        description: 'Reach a specific number (books, workouts…)' },
  { value: 'habit',     label: 'Habit',        description: 'Track an ongoing daily practice' },
]

const ERR_STYLE: React.CSSProperties = {
  minHeight: 18, margin: '4px 0 0', fontSize: 12,
  color: '#dc2626', lineHeight: 1.4,
}

function validate(name: string, type: GoalType, targetCount: string) {
  const n = name && name.length > 100 ? 'max 100 characters' : ''
  const t = type === 'count' && targetCount && (isNaN(Number(targetCount)) || Number(targetCount) < 1)
    ? 'Must be a positive number' : ''
  return { n, t }
}

export default function GoalNew() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [type, setType] = useState<GoalType>('milestone')
  const [targetCount, setTargetCount] = useState('')
  const [isShared, setIsShared] = useState(false)
  const [touched, setTouched] = useState({ name: false, targetCount: false })

  const errs = validate(name, type, targetCount)

  function touch(field: keyof typeof touched) {
    setTouched(t => ({ ...t, [field]: true }))
  }

  const create = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')
      const { data, error } = await supabase
        .from('goals')
        .insert({
          user_id: user.id,
          name,
          type,
          is_shared: isShared,
          target_count: type === 'count' && targetCount ? Number(targetCount) : null,
        })
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['goals'] })
      navigate(`/goals/${data.id}`)
    },
  })

  return (
    <div>
      <Header title="New goal" />
      {create.isError && <p>Something went wrong — try again</p>}
      <form onSubmit={e => { e.preventDefault(); setTouched({ name: true, targetCount: true }); if (!errs.n && !errs.t) create.mutate() }} style={{ gap: 0 }}>
        <div style={{ marginBottom: 10 }}>
          <input
            placeholder="Goal name"
            value={name}
            onChange={e => { setName(e.target.value); touch('name') }}
            style={touched.name && errs.n ? { borderColor: '#dc2626' } : {}}
            required
          />
          <p style={ERR_STYLE}>{touched.name ? errs.n : ''}</p>
        </div>
        <div style={{ marginBottom: 10 }}>
          {TYPES.map(t => (
            <label key={t.value} style={{ display: 'block' }}>
              <input
                type="radio"
                name="type"
                value={t.value}
                checked={type === t.value}
                onChange={() => setType(t.value)}
              />
              <strong>{t.label}</strong> — {t.description}
            </label>
          ))}
        </div>
        {type === 'count' && (
          <div style={{ marginBottom: 10 }}>
            <input
              type="number"
              placeholder="Target number"
              value={targetCount}
              onChange={e => { setTargetCount(e.target.value); touch('targetCount') }}
              style={touched.targetCount && errs.t ? { borderColor: '#dc2626' } : {}}
              min="1"
            />
            <p style={ERR_STYLE}>{touched.targetCount ? errs.t : ''}</p>
          </div>
        )}
        <label>
          <input
            type="checkbox"
            checked={isShared}
            onChange={e => setIsShared(e.target.checked)}
          />
          Share on my public profile
        </label>
        <button className="btn-primary" type="submit" disabled={create.isPending} style={{ width: '100%' }}>
          {create.isPending ? '…' : 'Create goal'}
        </button>
      </form>
    </div>
  )
}
