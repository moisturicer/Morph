// own profile: stats, shared goals, edit display name, sign out

import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import GrowthRing from '../components/GrowthRing'
import { useToast } from '../components/Toast'
import { PageLoading, PageError } from '../components/Loading'
import type { Goal, Milestone, Profile as ProfileType } from '../types'

type GoalWithMilestones = Goal & { milestones: Pick<Milestone, 'id' | 'is_completed'>[] }

function activeDaysRate(activeDays: number): string {
  return `${Math.round((activeDays / 30) * 100)}%`
}

export default function Profile() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [editing, setEditing] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [dnTouched, setDnTouched] = useState(false)

  const dnErr = displayName.length > 60 ? 'Max 60 characters' : ''

  const ERR_STYLE: React.CSSProperties = {
    minHeight: 18, margin: '4px 0 0', fontSize: 12,
    color: '#dc2626', lineHeight: 1.4,
  }

  const { data, isLoading, isError } = useQuery({
    queryKey: ['profile-own'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
        .toISOString().split('T')[0]

      const [profileRes, streakRes, sharedGoalsRes, activeDaysRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        supabase.rpc('get_streak', { p_user_id: user.id }),
        supabase
          .from('goals')
          .select('*, milestones(id, is_completed)')
          .eq('user_id', user.id)
          .eq('is_shared', true),
        supabase
          .from('task_completions')
          .select('completed_on')
          .eq('user_id', user.id)
          .gte('completed_on', thirtyDaysAgo),
      ])

      const activeDays = new Set(activeDaysRes.data?.map(r => r.completed_on) ?? []).size

      if (!profileRes.data) throw new Error('profile not found')

      return {
        profile: profileRes.data as ProfileType,
        email: user.email ?? '',
        streak: (streakRes.data as number) ?? 0,
        sharedGoals: (sharedGoalsRes.data ?? []) as GoalWithMilestones[],
        activeDays,
      }
    },
  })

  useEffect(() => {
    if (data) setDisplayName(data.profile.display_name ?? '')
  }, [data?.profile?.id])

  const saveProfile = useMutation({
    mutationFn: async () => {
      setDnTouched(true)
      if (dnErr) throw new Error(dnErr)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await supabase.from('profiles').update({ display_name: displayName }).eq('id', user.id)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile-own'] })
      setEditing(false)
      toast('Profile saved')
    },
  })

  async function signOut() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError />

  const { profile, streak, sharedGoals, activeDays } = data

  return (
    <div>
      {/* hero */}
      <div style={{ textAlign: 'center', padding: '24px 0 8px' }}>
        <div className="avatar-placeholder" style={{ width: 80, height: 80, fontSize: 30, margin: '0 auto' }}>
          {(profile.display_name ?? profile.username).charAt(0).toUpperCase()}
        </div>
        <h1 style={{ margin: '12px 0 2px', fontSize: 22 }}>{profile.display_name ?? profile.username}</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>@{profile.username}</p>
      </div>

      {/* stats */}
      <GrowthRing streak={streak} size={160} />
      <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 13, marginBottom: 8 }}>
        {activeDaysRate(activeDays)} active last 30 days
      </p>

      {/* shared goals */}
      {sharedGoals.length > 0 && (
        <section>
          <h2>Shared goals</h2>
          <ul>
            {sharedGoals.map(goal => {
              const total = goal.milestones.length
              const done = goal.milestones.filter(m => m.is_completed).length
              return (
                <li key={goal.id} onClick={() => navigate(`/goals/${goal.id}`)} style={{ cursor: 'pointer' }}>
                  <span>{goal.name}</span>
                  {goal.type === 'milestone' && total > 0 && <span>{done}/{total}</span>}
                  {goal.type === 'count' && <span>{goal.current_count}{goal.target_count ? `/${goal.target_count}` : ''}</span>}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {/* edit */}
      <section>
        {editing ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            <div style={{ marginBottom: 10 }}>
              <input
                placeholder="Display name"
                value={displayName}
                onChange={e => { setDisplayName(e.target.value); setDnTouched(true) }}
                style={dnTouched && dnErr ? { borderColor: '#dc2626' } : {}}
              />
              <p style={ERR_STYLE}>{dnTouched ? dnErr : ''}</p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-primary" onClick={() => saveProfile.mutate()} disabled={saveProfile.isPending || !!dnErr}>
                {saveProfile.isPending ? '…' : 'Save'}
              </button>
              <button onClick={() => { setEditing(false); setDnTouched(false) }}>Cancel</button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button onClick={() => { setDisplayName(profile.display_name ?? ''); setEditing(true) }}>
              Edit profile
            </button>
            <button onClick={() => navigate('/settings')}>Settings</button>
            <button className="btn-danger" onClick={signOut}>Sign out</button>
          </div>
        )}
      </section>
    </div>
  )
}
