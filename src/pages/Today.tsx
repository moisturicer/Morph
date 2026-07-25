// the home screen, growth ring, today's tasks and check-off

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import GrowthRing from '../components/GrowthRing'
import { useToast } from '../components/Toast'
import { PageLoading, PageError } from '../components/Loading'
import type { Task, TaskSchedule } from '../types'

type ScheduleWithTask = TaskSchedule & { tasks: Task }

function formatTime(time: string) {
  const [h, m] = time.split(':').map(Number)
  const ampm = h >= 12 ? 'pm' : 'am'
  const hour = h % 12 || 12
  return `${hour}:${m.toString().padStart(2, '0')} ${ampm}`
}

export default function Today() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { toast } = useToast()
  const todayDow = new Date().getDay()
  const today = new Date().toISOString().split('T')[0]

  const { data, isLoading, isError } = useQuery({
    queryKey: ['today'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')

      // two-step: RLS scopes tasks to current user, avoid unreliable nested filter
      const { data: taskRows } = await supabase
        .from('tasks')
        .select('id')
        .eq('is_paused', false)

      const taskIds = taskRows?.map(t => t.id) ?? []

      const [streakRes, schedulesRes, completionsRes] = await Promise.all([
        supabase.rpc('get_streak', { p_user_id: user.id }),
        taskIds.length > 0
          ? supabase
              .from('task_schedules')
              .select('*, tasks(*)')
              .in('task_id', taskIds)
              .eq('day_of_week', todayDow)
              .order('start_time')
          : Promise.resolve({ data: [] }),
        supabase
          .from('task_completions')
          .select('task_id')
          .eq('user_id', user.id)
          .eq('completed_on', today),
      ])

      return {
        userId: user.id,
        streak: (streakRes.data as number) ?? 0,
        schedules: (schedulesRes.data as ScheduleWithTask[]) ?? [],
        completedIds: new Set(completionsRes.data?.map(c => c.task_id) ?? []),
      }
    },
  })

  const toggle = useMutation({
    mutationFn: async ({ taskId, done }: { taskId: string; done: boolean }) => {
      if (!data) return
      if (done) {
        await supabase.from('task_completions')
          .delete()
          .eq('task_id', taskId)
          .eq('user_id', data.userId)
          .eq('completed_on', today)
      } else {
        await supabase.from('task_completions')
          .insert({ task_id: taskId, user_id: data.userId, completed_on: today })
      }
    },
    onSuccess: (_data, { done }) => {
      qc.invalidateQueries({ queryKey: ['today'] })
      toast(done ? 'Task unchecked' : 'Task done ✓')
    },
  })

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError />

  const { streak, schedules, completedIds } = data
  const doneCount = schedules.filter(s => completedIds.has(s.task_id)).length

  return (
    <div>
      <div className="today-header">
        <GrowthRing streak={streak} />
        <p className="today-count">{doneCount} / {schedules.length} done today</p>
      </div>

      <ul>
        {schedules.map(s => {
          const done = completedIds.has(s.task_id)
          return (
            <li key={s.id} style={{ opacity: done ? 0.55 : 1 }}>
              <button
                onClick={() => toggle.mutate({ taskId: s.task_id, done })}
                disabled={toggle.isPending}
                style={{
                  width: 30, height: 30, padding: 0, flexShrink: 0,
                  background: done ? 'var(--grad-accent)' : 'var(--bg-raised)',
                  borderColor: done ? 'transparent' : 'var(--border)',
                  color: done ? '#fff' : 'var(--text-muted)',
                  fontWeight: 700, fontSize: 14,
                }}
              >
                {done ? '✓' : '○'}
              </button>
              <span style={{ flex: 1, textDecoration: done ? 'line-through' : 'none' }}>
                {s.tasks.name}
              </span>
              <span>{formatTime(s.start_time)}</span>
            </li>
          )
        })}
        {schedules.length === 0 && <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '32px 0' }}>No tasks scheduled for today</p>}
      </ul>

      <div style={{ padding: '16px 0' }}>
        <button onClick={() => navigate('/tasks')} style={{ width: '100%' }}>Manage tasks</button>
      </div>
    </div>
  )
}
