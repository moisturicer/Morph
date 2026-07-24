// all tasks grouped by category with toggles and pause

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { PageLoading, PageError } from '../components/Loading'
import type { TaskWithSchedules } from '../types'

export default function Tasks() {
  const qc = useQueryClient()
  const navigate = useNavigate()

  const { data: tasks = [], isLoading, isError } = useQuery({
    queryKey: ['tasks'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')
      const { data } = await supabase
        .from('tasks')
        .select('*, task_schedules(*)')
        .eq('user_id', user.id)
        .order('created_at')
        .limit(50)
      return (data ?? []) as TaskWithSchedules[]
    },
  })

  const togglePause = useMutation({
    mutationFn: async ({ id, is_paused }: { id: string; is_paused: boolean }) => {
      await supabase.from('tasks').update({ is_paused }).eq('id', id)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
  })

  if (isLoading) return <PageLoading />
  if (isError) return <PageError />

  const grouped = tasks.reduce<Record<string, TaskWithSchedules[]>>((acc, task) => {
    if (!acc[task.category]) acc[task.category] = []
    acc[task.category].push(task)
    return acc
  }, {})

  return (
    <div>
      <button className="btn-primary" onClick={() => navigate('/tasks/new')}>+ new task</button>

      {Object.entries(grouped).map(([category, items]) => (
        <div key={category}>
          <h2>{category}</h2>
          <ul>
            {items.map(task => (
              <li key={task.id}>
                <span style={{ opacity: task.is_paused ? 0.4 : 1 }}>{task.name}</span>
                <button
                  onClick={() => togglePause.mutate({ id: task.id, is_paused: !task.is_paused })}
                  disabled={togglePause.isPending}
                >
                  {task.is_paused ? 'resume' : 'pause'}
                </button>
                <button onClick={() => navigate(`/tasks/${task.id}/edit`)}>edit</button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {tasks.length === 0 && <p>no tasks yet</p>}
    </div>
  )
}
