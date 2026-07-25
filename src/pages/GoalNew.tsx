// create a goal with type picker (milestone, count, habit)

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import type { GoalType } from '../types'

const TYPES: { value: GoalType; label: string; description: string }[] = [
  { value: 'milestone', label: 'milestone',    description: 'a list of steps to complete in order' },
  { value: 'count',     label: 'count',        description: 'reach a specific number (books, workouts…)' },
  { value: 'habit',     label: 'habit',        description: 'track an ongoing daily practice' },
]

export default function GoalNew() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [type, setType] = useState<GoalType>('milestone')
  const [targetCount, setTargetCount] = useState('')
  const [isShared, setIsShared] = useState(false)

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
      <Header title="new goal" />
      {create.isError && <p>something went wrong — try again</p>}
      <form onSubmit={e => { e.preventDefault(); create.mutate() }}>
        <input
          placeholder="goal name"
          value={name}
          onChange={e => setName(e.target.value)}
          required
        />
        <div>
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
          <input
            type="number"
            placeholder="target number"
            value={targetCount}
            onChange={e => setTargetCount(e.target.value)}
            min="1"
          />
        )}
        <label>
          <input
            type="checkbox"
            checked={isShared}
            onChange={e => setIsShared(e.target.checked)}
          />
          share on my public profile
        </label>
        <button className="btn-primary" type="submit" disabled={create.isPending} style={{ width: '100%' }}>
          {create.isPending ? '…' : 'create goal'}
        </button>
      </form>
    </div>
  )
}
