// theme preference, account details, password change, export data

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import { useToast } from '../components/Toast'
import { PageLoading, PageError } from '../components/Loading'
import PasswordInput from '../components/PasswordInput'
import type { ThemePref } from '../types'

const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'system', label: 'System default' },
  { value: 'light',  label: 'Light' },
  { value: 'dark',   label: 'Dark' },
]

const ERR_STYLE: React.CSSProperties = {
  minHeight: 18, margin: '4px 0 0', fontSize: 12,
  color: '#dc2626', lineHeight: 1.4,
}

function validatePw(newPassword: string, confirmPassword: string) {
  const p = newPassword && newPassword.length < 8 ? 'At least 8 characters' : ''
  const c = confirmPassword && newPassword && confirmPassword !== newPassword ? 'Passwords do not match' : ''
  return { p, c }
}

export default function Settings() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwTouched, setPwTouched] = useState({ newPassword: false, confirmPassword: false })
  const [pwServerError, setPwServerError] = useState<string | null>(null)
  const [pwLoading, setPwLoading] = useState(false)

  const pwErrs = validatePw(newPassword, confirmPassword)

  function touchPw(field: keyof typeof pwTouched) {
    setPwTouched(t => ({ ...t, [field]: true }))
  }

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
      toast('Theme updated')
    },
  })

  async function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPwServerError(null)
    setPwTouched({ newPassword: true, confirmPassword: true })
    if (pwErrs.p || pwErrs.c) return
    setPwLoading(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setPwLoading(false)
    if (error) { setPwServerError(error.message); return }
    setNewPassword('')
    setConfirmPassword('')
    setPwTouched({ newPassword: false, confirmPassword: false })
    toast('Password updated')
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
    toast('Data exported')
  }

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError />

  return (
    <div>
      <Header title="settings" />

      <section>
        <h2>Account</h2>
        <p>email: {data.email}</p>
        <p>username: @{data.username}</p>
      </section>

      <section>
        <h2>Change password</h2>
        <form onSubmit={changePassword} style={{ gap: 0 }}>
          <div style={{ marginBottom: 10 }}>
            <PasswordInput
              placeholder="New password"
              value={newPassword}
              onChange={v => { setNewPassword(v); touchPw('newPassword') }}
              invalid={pwTouched.newPassword && !!pwErrs.p}
              required
            />
            <p style={ERR_STYLE}>{pwTouched.newPassword ? pwErrs.p : ''}</p>
          </div>
          <div style={{ marginBottom: 10 }}>
            <PasswordInput
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={v => { setConfirmPassword(v); touchPw('confirmPassword') }}
              invalid={pwTouched.confirmPassword && !!pwErrs.c}
              required
            />
            <p style={ERR_STYLE}>{pwTouched.confirmPassword ? pwErrs.c : ''}</p>
          </div>
          {pwServerError && <p style={{ color: '#dc2626', fontSize: 13, margin: '4px 0' }}>{pwServerError}</p>}
          <button className="btn-primary" type="submit" disabled={pwLoading} style={{ width: '100%' }}>
            {pwLoading ? '…' : 'Update password'}
          </button>
        </form>
      </section>

      <section>
        <h2>Theme</h2>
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
        <h2>Export data</h2>
        <p>Download all your tasks, goals, and completions as JSON</p>
        <button onClick={exportData} style={{ marginTop: 8 }}>Export</button>
      </section>

      <section>
        <h2>Danger zone</h2>
        <p>Permanently delete your account and all your data. This cannot be undone.</p>
        <button
          className="btn-danger"
          style={{ marginTop: 10 }}
          onClick={async () => {
            if (!confirm('Delete your account? All your data will be permanently removed.')) return
            await supabase.rpc('delete_own_account')
            await supabase.auth.signOut()
          }}
        >
          Delete account
        </button>
      </section>
    </div>
  )
}
