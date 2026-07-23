// single goal with full milestone list and linked tasks

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import type { GoalWithDetails, Task } from '../types'

export default function GoalDetail() {
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()
  const [newMilestone, setNewMilestone] = useState('')
  const today = new Date().toISOString().split('T')[0]

  const { data, isLoading, isError } = useQuery({
    queryKey: ['goal', id],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')

      const [goalRes, tasksRes, todayLogRes] = await Promise.all([
        supabase
          .from('goals')
          .select('*, milestones(*), goal_tasks(task_id)')
          .eq('id', id)
          .single(),
        supabase
          .from('tasks')
          .select('id, name, category')
          .eq('user_id', user.id)
          .order('name'),
        supabase
          .from('habit_logs')
          .select('id')
          .eq('goal_id', id)
          .eq('user_id', user.id)
          .eq('logged_on', today)
          .maybeSingle(),
      ])

      return {
        userId: user.id,
        goal: goalRes.data as GoalWithDetails,
        allTasks: (tasksRes.data ?? []) as Pick<Task, 'id' | 'name' | 'category'>[],
        loggedToday: !!todayLogRes.data,
      }
    },
    enabled: !!id,
  })

  const addMilestone = useMutation({
    mutationFn: async (title: string) => {
      const maxOrder = data?.goal.milestones.length ?? 0
      await supabase.from('milestones').insert({ goal_id: id, title, sort_order: maxOrder })
    },
    onSuccess: () => {
      setNewMilestone('')
      qc.invalidateQueries({ queryKey: ['goal', id] })
    },
  })

  const toggleMilestone = useMutation({
    mutationFn: async ({ milestoneId, done }: { milestoneId: string; done: boolean }) => {
      await supabase.from('milestones').update({
        is_completed: done,
        completed_at: done ? new Date().toISOString() : null,
      }).eq('id', milestoneId)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['goal', id] })
      qc.invalidateQueries({ queryKey: ['goals'] })
    },
  })

  const incrementCount = useMutation({
    mutationFn: async (delta: number) => {
      const next = Math.max(0, (data?.goal.current_count ?? 0) + delta)
      await supabase.from('goals').update({ current_count: next }).eq('id', id)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['goal', id] })
      qc.invalidateQueries({ queryKey: ['goals'] })
    },
  })

  const logHabit = useMutation({
    mutationFn: async () => {
      if (!data) return
      const { error } = await supabase.from('habit_logs').insert({
        goal_id: id,
        user_id: data.userId,
        logged_on: today,
      })
      // only increment count if this is a new log (no unique constraint conflict)
      if (!error) {
        await supabase.from('goals')
          .update({ current_count: data.goal.current_count + 1 })
          .eq('id', id)
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['goal', id] })
      qc.invalidateQueries({ queryKey: ['goals'] })
    },
  })

  const toggleTask = useMutation({
    mutationFn: async ({ taskId, linked }: { taskId: string; linked: boolean }) => {
      if (linked) {
        await supabase.from('goal_tasks').delete().eq('goal_id', id).eq('task_id', taskId)
      } else {
        await supabase.from('goal_tasks').insert({ goal_id: id, task_id: taskId })
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goal', id] }),
  })

  const toggleShared = useMutation({
    mutationFn: async (is_shared: boolean) => {
      await supabase.from('goals').update({ is_shared }).eq('id', id)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goal', id] }),
  })

  if (isLoading || !data) return <div>loading...</div>
  if (isError) return <div>something went wrong</div>

  const { goal, allTasks, loggedToday } = data
  const linkedIds = new Set(goal.goal_tasks.map(gt => gt.task_id))
  const sortedMilestones = [...goal.milestones].sort((a, b) => a.sort_order - b.sort_order)

  return (
    <div>
      <Header title={goal.name} />

      <div>
        <span>{goal.type}</span>
        <label>
          <input
            type="checkbox"
            checked={goal.is_shared}
            onChange={e => toggleShared.mutate(e.target.checked)}
          />
          shared
        </label>
      </div>

      {/* count type */}
      {goal.type === 'count' && (
        <div>
          <button onClick={() => incrementCount.mutate(-1)} disabled={incrementCount.isPending}>−</button>
          <span>{goal.current_count}{goal.target_count ? ` / ${goal.target_count}` : ''}</span>
          <button onClick={() => incrementCount.mutate(1)} disabled={incrementCount.isPending}>+</button>
        </div>
      )}

      {/* habit type */}
      {goal.type === 'habit' && (
        <div>
          <span>{goal.current_count} days</span>
          <button
            onClick={() => logHabit.mutate()}
            disabled={loggedToday || logHabit.isPending}
          >
            {loggedToday ? 'logged today ✓' : 'log today'}
          </button>
        </div>
      )}

      {/* milestone type */}
      {goal.type === 'milestone' && (
        <div>
          <ul>
            {sortedMilestones.map(m => (
              <li key={m.id}>
                <button
                  onClick={() => toggleMilestone.mutate({ milestoneId: m.id, done: !m.is_completed })}
                  disabled={toggleMilestone.isPending}
                >
                  {m.is_completed ? '✓' : '○'}
                </button>
                <span style={{ opacity: m.is_completed ? 0.4 : 1 }}>{m.title}</span>
              </li>
            ))}
          </ul>
          <form onSubmit={e => { e.preventDefault(); if (newMilestone) addMilestone.mutate(newMilestone) }}>
            <input
              placeholder="add milestone"
              value={newMilestone}
              onChange={e => setNewMilestone(e.target.value)}
            />
            <button type="submit" disabled={addMilestone.isPending}>add</button>
          </form>
        </div>
      )}

      {/* linked tasks */}
      <div>
        <h2>linked tasks</h2>
        <ul>
          {allTasks.map(task => {
            const linked = linkedIds.has(task.id)
            return (
              <li key={task.id}>
                <button
                  onClick={() => toggleTask.mutate({ taskId: task.id, linked })}
                  disabled={toggleTask.isPending}
                >
                  {linked ? '✓' : '○'}
                </button>
                <span>{task.name}</span>
                <span>{task.category}</span>
              </li>
            )
          })}
          {allTasks.length === 0 && <p>no tasks yet</p>}
        </ul>
      </div>
    </div>
  )
}
