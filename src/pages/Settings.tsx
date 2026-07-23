// theme preference, account details, export data

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import type { ThemePref } from '../types'

const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'system', label: 'system default' },
  { value: 'light',  label: 'light' },
  { value: 'dark',   label: 'dark' },
]

export default function Settings() {
  const qc = useQueryClient()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')
      const [settingsRes, profileRes] = await Promise.all([
        supabase.from('user_settings').select('*').eq('user_id', user.id).single(),
        supabase.from('profiles').select('username').eq('id', user.id).single(),
      ])
      return {
        email: user.email ?? '',
        username: profileRes.data?.username ?? '',
        theme: (settingsRes.data?.theme ?? 'system') as ThemePref,
      }
    },
  })

  const setTheme = useMutation({
    mutationFn: async (theme: ThemePref) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await supabase.from('user_settings')
        .update({ theme, updated_at: new Date().toISOString() })
        .eq('user_id', user.id)
      // apply immediately
      if (theme === 'system') document.documentElement.removeAttribute('data-theme')
      else document.documentElement.setAttribute('data-theme', theme)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }),
  })

  async function exportData() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const [tasks, goals, completions, challengeProgress] = await Promise.all([
      supabase.from('tasks').select('*, task_schedules(*)').eq('user_id', user.id),
      supabase.from('goals').select('*, milestones(*), goal_tasks(*), habit_logs(*)').eq('user_id', user.id),
      supabase.from('task_completions').select('*').eq('user_id', user.id),
      supabase.from('challenge_progress').select('*').eq('user_id', user.id),
    ])
    const blob = new Blob([JSON.stringify({
      exported_at: new Date().toISOString(),
      tasks: tasks.data,
      goals: goals.data,
      task_completions: completions.data,
      challenge_progress: challengeProgress.data,
    }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `morph-export-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (isLoading || !data) return <div>loading...</div>
  if (isError) return <div>something went wrong</div>

  return (
    <div>
      <Header title="settings" />

      <section>
        <h2>account</h2>
        <p>email: {data.email}</p>
        <p>username: @{data.username}</p>
      </section>

      <section>
        <h2>theme</h2>
        {THEMES.map(t => (
          <label key={t.value} style={{ display: 'block' }}>
            <input
              type="radio"
              name="theme"
              value={t.value}
              checked={data.theme === t.value}
              onChange={() => setTheme.mutate(t.value)}
              disabled={setTheme.isPending}
            />
            {t.label}
          </label>
        ))}
      </section>

      <section>
        <h2>export data</h2>
        <p>download all your tasks, goals, and completions as JSON</p>
        <button onClick={exportData}>export</button>
      </section>
    </div>
  )
}
