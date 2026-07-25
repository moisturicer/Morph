// add a task with name, category, schedule, and reminder

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import TaskForm, { type TaskFormValues } from '../components/TaskForm'

export default function TaskNew() {
  const qc = useQueryClient()
  const navigate = useNavigate()

  const create = useMutation({
    mutationFn: async (values: TaskFormValues) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')

      const { data: task, error } = await supabase
        .from('tasks')
        .insert({ user_id: user.id, name: values.name, category: values.category })
        .select()
        .single()

      if (error || !task) throw error

      if (values.schedules.length > 0) {
        await supabase.from('task_schedules').insert(
          values.schedules.map(s => ({ ...s, task_id: task.id }))
        )
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] })
      qc.invalidateQueries({ queryKey: ['today'] })
      navigate('/tasks')
    },
  })

  return (
    <div>
      <Header title="New task" />
      {create.isError && <p>Something went wrong — try again</p>}
      <TaskForm
        onSubmit={values => create.mutate(values)}
        loading={create.isPending}
      />
    </div>
  )
}
