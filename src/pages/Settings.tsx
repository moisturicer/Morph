// theme preference, account details, password change, export data

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import { useToast } from '../components/Toast'
import { PageLoading, PageError } from '../components/Loading'
import type { ThemePref } from '../types'

const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'system', label: 'system default' },
  { value: 'light',  label: 'light' },
  { value: 'dark',   label: 'dark' },
]

export default function Settings() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwLoading, setPwLoading] = useState(false)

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
      if (theme === 'system') document.documentElement.removeAttribute('data-theme')
      else document.documentElement.setAttribute('data-theme', theme)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] })
      toast('theme updated')
    },
  })

  async function changePassword(e: React.FormEvent) {
    e.preventDefault()
    setPwError(null)
    if (newPassword.length < 8) { setPwError('password must be at least 8 characters'); return }
    if (newPassword !== confirmPassword) { setPwError('passwords do not match'); return }
    setPwLoading(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setPwLoading(false)
    if (error) { setPwError(error.message); return }
    setNewPassword('')
    setConfirmPassword('')
    toast('password updated')
  }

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
    toast('data exported')
  }

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError />

  return (
    <div>
      <Header title="settings" />

      <section>
        <h2>account</h2>
        <p>email: {data.email}</p>
        <p>username: @{data.username}</p>
      </section>

      <section>
        <h2>change password</h2>
        <form onSubmit={changePassword}>
          <input
            type="password"
            placeholder="new password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="confirm new password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            required
          />
          {pwError && <p style={{ color: '#dc2626', fontSize: 13 }}>{pwError}</p>}
          <button className="btn-primary" type="submit" disabled={pwLoading} style={{ width: '100%' }}>
            {pwLoading ? '…' : 'update password'}
          </button>
        </form>
      </section>

      <section>
        <h2>theme</h2>
        {THEMES.map(t => (
          <label key={t.value}>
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
        <button onClick={exportData} style={{ marginTop: 8 }}>export</button>
      </section>

      <section>
        <h2>danger zone</h2>
        <p>permanently delete your account and all your data. this cannot be undone.</p>
        <button
          className="btn-danger"
          style={{ marginTop: 10 }}
          onClick={async () => {
            if (!confirm('delete your account? all your data will be permanently removed.')) return
            await supabase.rpc('delete_own_account')
            await supabase.auth.signOut()
          }}
        >
          delete account
        </button>
      </section>
    </div>
  )
}
