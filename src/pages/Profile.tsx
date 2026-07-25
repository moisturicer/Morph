// own profile: stats, shared goals, edit display name, sign out

import { useState, useEffect } from 'react'
import { Bell } from 'lucide-react'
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

      const [profileRes, streakRes, sharedGoalsRes, activeDaysRes, followingRes, followersRes] = await Promise.all([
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
        supabase.from('follows').select('following_id').eq('follower_id', user.id),
        supabase.from('follows').select('follower_id').eq('following_id', user.id),
      ])

      const activeDays = new Set(activeDaysRes.data?.map(r => r.completed_on) ?? []).size
      const followingIds = new Set(followingRes.data?.map(f => f.following_id) ?? [])
      const followerIds = followersRes.data?.map(f => f.follower_id) ?? []
      const friendCount = followerIds.filter(id => followingIds.has(id)).length
      const notifCount  = followerIds.filter(id => !followingIds.has(id)).length

      if (!profileRes.data) throw new Error('profile not found')

      return {
        profile: profileRes.data as ProfileType,
        email: user.email ?? '',
        streak: (streakRes.data as number) ?? 0,
        sharedGoals: (sharedGoalsRes.data ?? []) as GoalWithMilestones[],
        activeDays,
        friendCount,
        notifCount,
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

  const { profile, streak, sharedGoals, activeDays, friendCount, notifCount } = data

  return (
    <div>
      {/* notification bell */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 12 }}>
        <button
          onClick={() => navigate('/notifications')}
          style={{ position: 'relative', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 6, display: 'flex' }}
          aria-label="Notifications"
        >
          <Bell size={22} />
          {notifCount > 0 && (
            <span style={{
              position: 'absolute', top: 2, right: 2,
              width: 16, height: 16, borderRadius: '50%',
              background: '#dc2626', color: '#fff',
              fontSize: 10, fontWeight: 700,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              lineHeight: 1,
            }}>
              {notifCount > 9 ? '9+' : notifCount}
            </span>
          )}
        </button>
      </div>

      {/* hero */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '12px 0 8px' }}>
        <div className="avatar-placeholder" style={{ width: 84, height: 84, fontSize: 34, flexShrink: 0 }}>
          {profile.username.charAt(0).toUpperCase()}
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: 24 }}>@{profile.username}</h1>
          <button
            onClick={() => navigate(`/u/${profile.username}/friends`)}
            style={{ background: 'none', border: 'none', padding: '6px 0 0', color: 'var(--accent)', fontSize: 15, cursor: 'pointer', fontWeight: 700, display: 'block' }}
          >
            {friendCount} {friendCount === 1 ? 'friend' : 'friends'}
          </button>
        </div>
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
            <button onClick={() => navigate('/search')}>Add friend</button>
            <button onClick={() => navigate('/settings')}>Settings</button>
            <button className="btn-danger" onClick={signOut}>Sign out</button>
          </div>
        )}
      </section>
    </div>
  )
}
