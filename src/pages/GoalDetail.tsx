// single goal with full milestone list and linked tasks

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import { useToast } from '../components/Toast'
import { PageLoading, PageError } from '../components/Loading'
import type { GoalWithDetails, Task } from '../types'

export default function GoalDetail() {
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [newMilestone, setNewMilestone] = useState('')
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState('')
  const [editTarget, setEditTarget] = useState('')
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
    onSuccess: (_data, { done }) => {
      qc.invalidateQueries({ queryKey: ['goal', id] })
      qc.invalidateQueries({ queryKey: ['goals'] })
      toast(done ? 'Milestone done ✓' : 'Milestone unchecked')
    },
  })

  const incrementCount = useMutation({
    mutationFn: async (delta: number) => {
      const next = Math.max(0, (data?.goal.current_count ?? 0) + delta)
      await supabase.from('goals').update({ current_count: next }).eq('id', id)
    },
    onSuccess: (_data, delta) => {
      qc.invalidateQueries({ queryKey: ['goal', id] })
      qc.invalidateQueries({ queryKey: ['goals'] })
      toast(delta > 0 ? 'Count increased' : 'Count decreased')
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
      toast('Habit logged for today ✓')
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
    onSuccess: (_data, { linked }) => {
      qc.invalidateQueries({ queryKey: ['goal', id] })
      toast(linked ? 'Task unlinked' : 'Task linked')
    },
  })

  const toggleShared = useMutation({
    mutationFn: async (is_shared: boolean) => {
      await supabase.from('goals').update({ is_shared }).eq('id', id)
    },
    onSuccess: (_data, is_shared) => {
      qc.invalidateQueries({ queryKey: ['goal', id] })
      toast(is_shared ? 'Goal is now public' : 'Goal is now private')
    },
  })

  const deleteGoal = useMutation({
    mutationFn: async () => {
      await supabase.from('goals').delete().eq('id', id)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['goals'] })
      navigate('/goals')
    },
  })

  const editGoal = useMutation({
    mutationFn: async () => {
      await supabase.from('goals').update({
        name: editName.trim(),
        target_count: editTarget ? Number(editTarget) : null,
      }).eq('id', id)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['goal', id] })
      qc.invalidateQueries({ queryKey: ['goals'] })
      setEditing(false)
      toast('Goal updated')
    },
  })

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError />

  const { goal, allTasks, loggedToday } = data
  const linkedIds = new Set(goal.goal_tasks.map(gt => gt.task_id))
  const sortedMilestones = [...goal.milestones].sort((a, b) => a.sort_order - b.sort_order)

  return (
    <div>
      <Header title={editing ? 'Edit goal' : goal.name} />

      {editing ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          <input
            placeholder="Goal name"
            value={editName}
            onChange={e => setEditName(e.target.value)}
            required
          />
          {goal.type === 'count' && (
            <input
              type="number"
              placeholder="Target number (optional)"
              value={editTarget}
              onChange={e => setEditTarget(e.target.value)}
              min="1"
            />
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn-primary"
              onClick={() => editGoal.mutate()}
              disabled={editGoal.isPending || !editName.trim()}
              style={{ flex: 1 }}
            >
              {editGoal.isPending ? '…' : 'Save'}
            </button>
            <button onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{goal.type}</span>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={goal.is_shared}
              onChange={e => toggleShared.mutate(e.target.checked)}
            />
            Shared
          </label>
          <button
            onClick={() => { setEditName(goal.name); setEditTarget(goal.target_count?.toString() ?? ''); setEditing(true) }}
            style={{ marginLeft: 'auto', fontSize: 13 }}
          >
            Edit
          </button>
        </div>
      )}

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
            {loggedToday ? 'Logged today ✓' : 'Log today'}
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
              placeholder="Add milestone"
              value={newMilestone}
              onChange={e => setNewMilestone(e.target.value)}
            />
            <button type="submit" disabled={addMilestone.isPending}>Add</button>
          </form>
        </div>
      )}

      {/* linked tasks */}
      <div>
        <h2>Linked tasks</h2>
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
          {allTasks.length === 0 && <p>No tasks yet</p>}
        </ul>
      </div>

      {/* danger zone */}
      <div style={{ marginTop: 24 }}>
        <button
          className="btn-danger"
          style={{ width: '100%' }}
          disabled={deleteGoal.isPending}
          onClick={() => {
            if (!confirm('Delete this goal and all its data? This cannot be undone.')) return
            deleteGoal.mutate()
          }}
        >
          {deleteGoal.isPending ? '…' : 'Delete goal'}
        </button>
      </div>
    </div>
  )
}
