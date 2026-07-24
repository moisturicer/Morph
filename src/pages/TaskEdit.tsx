// same form pre-filled for an existing task

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import TaskForm, { type TaskFormValues } from '../components/TaskForm'
import { PageLoading, PageError } from '../components/Loading'
import type { TaskWithSchedules } from '../types'

export default function TaskEdit() {
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()
  const navigate = useNavigate()

  const { data: task, isLoading, isError } = useQuery({
    queryKey: ['task', id],
    queryFn: async () => {
      const { data } = await supabase
        .from('tasks')
        .select('*, task_schedules(*)')
        .eq('id', id)
        .single()
      return data as TaskWithSchedules
    },
    enabled: !!id,
  })

  const update = useMutation({
    mutationFn: async (values: TaskFormValues) => {
      await supabase.from('tasks')
        .update({ name: values.name, category: values.category })
        .eq('id', id)
      await supabase.from('task_schedules').delete().eq('task_id', id)
      if (values.schedules.length > 0) {
        await supabase.from('task_schedules').insert(
          values.schedules.map(s => ({ ...s, task_id: id }))
        )
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] })
      qc.invalidateQueries({ queryKey: ['task', id] })
      qc.invalidateQueries({ queryKey: ['today'] })
      navigate('/tasks')
    },
  })

  const remove = useMutation({
    mutationFn: async () => {
      await supabase.from('tasks').delete().eq('id', id)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] })
      qc.invalidateQueries({ queryKey: ['today'] })
      navigate('/tasks')
    },
  })

  if (isLoading || !task) return <PageLoading />
  if (isError) return <PageError />

  const initial: TaskFormValues = {
    name: task.name,
    category: task.category,
    schedules: task.task_schedules.map(s => ({
      day_of_week: s.day_of_week,
      start_time: s.start_time,
      reminder_minutes_before: s.reminder_minutes_before,
    })),
  }

  return (
    <div>
      <Header title="edit task" />
      {update.isError && <p>something went wrong — try again</p>}
      <TaskForm
        initial={initial}
        onSubmit={values => update.mutate(values)}
        loading={update.isPending}
      />
      <button className="btn-danger" onClick={() => remove.mutate()} disabled={remove.isPending} style={{ marginTop: 8, width: '100%' }}>
        {remove.isPending ? '…' : 'delete task'}
      </button>
    </div>
  )
}
