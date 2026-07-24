// all goals with progress bars and milestone tracks

import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { PageLoading, PageError } from '../components/Loading'
import type { Goal, Milestone } from '../types'

type GoalWithMilestones = Goal & { milestones: Pick<Milestone, 'id' | 'is_completed'>[] }

function progress(goal: GoalWithMilestones): number {
  if (goal.type === 'milestone') {
    const total = goal.milestones.length
    if (total === 0) return 0
    return goal.milestones.filter(m => m.is_completed).length / total
  }
  if (goal.type === 'count' && goal.target_count) {
    return Math.min(goal.current_count / goal.target_count, 1)
  }
  return 0
}

function progressLabel(goal: GoalWithMilestones): string {
  if (goal.type === 'milestone') {
    const done = goal.milestones.filter(m => m.is_completed).length
    return `${done} / ${goal.milestones.length} milestones`
  }
  if (goal.type === 'count') {
    return `${goal.current_count}${goal.target_count ? ` / ${goal.target_count}` : ''}`
  }
  return `${goal.current_count} days`
}

export default function Goals() {
  const navigate = useNavigate()

  const { data: goals = [], isLoading, isError } = useQuery({
    queryKey: ['goals'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')
      const { data } = await supabase
        .from('goals')
        .select('*, milestones(id, is_completed)')
        .eq('user_id', user.id)
        .order('created_at')
        .limit(50)
      return (data ?? []) as GoalWithMilestones[]
    },
  })

  if (isLoading) return <PageLoading />
  if (isError) return <PageError />

  return (
    <div>
      <button className="btn-primary" onClick={() => navigate('/goals/new')}>+ new goal</button>

      <ul>
        {goals.map(goal => {
          const pct = progress(goal)
          return (
            <li key={goal.id}
              onClick={() => navigate(`/goals/${goal.id}`)}
              style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ flex: 1 }}>{goal.name}</span>
                <span style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)' }}>
                  {goal.type}
                </span>
                {goal.is_shared && <span className="chip">shared</span>}
              </div>
              {goal.type !== 'habit' && (
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct * 100}%` }} />
                </div>
              )}
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{progressLabel(goal)}</span>
            </li>
          )
        })}
        {goals.length === 0 && <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px 0' }}>no goals yet</p>}
      </ul>
    </div>
  )
}
