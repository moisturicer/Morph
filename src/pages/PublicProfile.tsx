// any user's public profile: streak, stage, completion rate, shared goals, follow button, follower and following counts

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import GrowthRing from '../components/GrowthRing'
import { PageLoading, PageError } from '../components/Loading'
import type { Profile, Goal, Milestone } from '../types'

type GoalWithMilestones = Goal & { milestones: Pick<Milestone, 'id' | 'is_completed'>[] }

export default function PublicProfile() {
  const { username } = useParams<{ username: string }>()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-profile', username],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')

      const { data: profile } = await supabase
        .from('profiles').select('*').eq('username', username).single()
      if (!profile) throw new Error('user not found')

      const [streakRes, goalsRes, myFollowingRes, theirFollowingRes, activeDaysRes] =
        await Promise.all([
          supabase.rpc('get_streak', { p_user_id: profile.id }),
          supabase.from('goals').select('*, milestones(id, is_completed)')
            .eq('user_id', profile.id).eq('is_shared', true),
          // who the current user follows
          supabase.from('follows').select('following_id').eq('follower_id', user.id),
          // who the profile owner follows
          supabase.from('follows').select('following_id').eq('follower_id', profile.id),
          supabase.from('task_completions').select('completed_on')
            .eq('user_id', profile.id).gte('completed_on', thirtyDaysAgo),
        ])

      const activeDays = new Set(activeDaysRes.data?.map(r => r.completed_on) ?? []).size
      const myFollowingIds = new Set(myFollowingRes.data?.map(f => f.following_id) ?? [])
      const theirFollowingIds = new Set(theirFollowingRes.data?.map(f => f.following_id) ?? [])
      const isFollowing = myFollowingIds.has(profile.id)
      const isFollowedBack = theirFollowingIds.has(user.id)
      // mutual follows of the profile = friend count
      const friendCount = [...myFollowingIds].filter(id => theirFollowingIds.has(id) && id !== profile.id).length

      return {
        currentUserId: user.id,
        isOwnProfile: user.id === profile.id,
        profile: profile as Profile,
        streak: (streakRes.data as number) ?? 0,
        sharedGoals: (goalsRes.data ?? []) as GoalWithMilestones[],
        friendCount,
        isFollowing,
        isFollowedBack,
        completionRate: Math.round((activeDays / 30) * 100),
      }
    },
    enabled: !!username,
  })

  const toggleFollow = useMutation({
    mutationFn: async () => {
      if (!data) return
      if (data.isFollowing) {
        await supabase.from('follows').delete()
          .eq('follower_id', data.currentUserId).eq('following_id', data.profile.id)
      } else {
        await supabase.from('follows').insert({
          follower_id: data.currentUserId, following_id: data.profile.id,
        })
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['public-profile', username] }),
  })

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError message="User not found" />

  const { profile, streak, sharedGoals, friendCount, isFollowing, isFollowedBack, isOwnProfile, completionRate } = data
  const isFriends = isFollowing && isFollowedBack
  const isPending = isFollowing && !isFollowedBack

  return (
    <div>
      <Header title={`@${profile.username}`} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 0 8px' }}>
        <div className="avatar-placeholder" style={{ width: 64, height: 64, fontSize: 26, flexShrink: 0 }}>
          {(profile.display_name ?? profile.username).charAt(0).toUpperCase()}
        </div>
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0, fontSize: 20 }}>{profile.display_name ?? profile.username}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '2px 0 6px' }}>@{profile.username}</p>
          <button
            onClick={() => navigate(`/u/${username}/friends`)}
            style={{ background: 'none', border: 'none', padding: 0, color: 'var(--accent)', fontSize: 13, cursor: 'pointer', fontWeight: 600 }}
          >
            {friendCount} {friendCount === 1 ? 'friend' : 'friends'}
          </button>
        </div>
        {!isOwnProfile && (
          <button
            onClick={() => toggleFollow.mutate()}
            disabled={toggleFollow.isPending || isPending}
            className={!isFollowing ? 'btn-primary' : ''}
            style={{ flexShrink: 0, fontSize: 13 }}
          >
            {isFriends ? 'Unfriend' : isPending ? 'Pending' : 'Add friend'}
          </button>
        )}
      </div>

      <GrowthRing streak={streak} size={160} />
      <p>Completion rate (30d): {completionRate}%</p>

      {sharedGoals.length > 0 && (
        <div>
          <h2>Shared goals</h2>
          <ul>
            {sharedGoals.map(goal => {
              const done = goal.milestones.filter(m => m.is_completed).length
              const total = goal.milestones.length
              return (
                <li key={goal.id}>
                  <span>{goal.name}</span>
                  {goal.type === 'milestone' && total > 0 && <span>{done}/{total}</span>}
                  {goal.type === 'count' && <span>{goal.current_count}{goal.target_count ? `/${goal.target_count}` : ''}</span>}
                  {goal.type === 'habit' && <span>{goal.current_count} days</span>}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
