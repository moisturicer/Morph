// any user's public profile: streak, stage, completion rate, shared goals, follow button, follower and following counts

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import GrowthRing from '../components/GrowthRing'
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

      const [streakRes, goalsRes, followerRes, followingRes, isFollowingRes, activeDaysRes] =
        await Promise.all([
          supabase.rpc('get_streak', { p_user_id: profile.id }),
          supabase.from('goals').select('*, milestones(id, is_completed)')
            .eq('user_id', profile.id).eq('is_shared', true),
          supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', profile.id),
          supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', profile.id),
          supabase.from('follows').select('follower_id')
            .eq('follower_id', user.id).eq('following_id', profile.id).maybeSingle(),
          supabase.from('task_completions').select('completed_on')
            .eq('user_id', profile.id).gte('completed_on', thirtyDaysAgo),
        ])

      const activeDays = new Set(activeDaysRes.data?.map(r => r.completed_on) ?? []).size

      return {
        currentUserId: user.id,
        isOwnProfile: user.id === profile.id,
        profile: profile as Profile,
        streak: (streakRes.data as number) ?? 0,
        sharedGoals: (goalsRes.data ?? []) as GoalWithMilestones[],
        followerCount: followerRes.count ?? 0,
        followingCount: followingRes.count ?? 0,
        isFollowing: !!isFollowingRes.data,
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

  if (isLoading || !data) return <div>loading...</div>
  if (isError) return <div>user not found</div>

  const { profile, streak, sharedGoals, followerCount, followingCount, isFollowing, isOwnProfile, completionRate } = data

  return (
    <div>
      <Header title={`@${profile.username}`} />

      {profile.avatar_url
        ? <img src={profile.avatar_url} alt={profile.username} width={64} height={64} style={{ borderRadius: '50%' }} />
        : <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--accent-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>
            {(profile.display_name ?? profile.username).charAt(0).toUpperCase()}
          </div>
      }

      <h1>{profile.display_name ?? profile.username}</h1>
      <p>@{profile.username}</p>

      <div>
        <button onClick={() => navigate(`/u/${username}/followers`)}>{followerCount} followers</button>
        <button onClick={() => navigate(`/u/${username}/following`)}>{followingCount} following</button>
      </div>

      {!isOwnProfile && (
        <button onClick={() => toggleFollow.mutate()} disabled={toggleFollow.isPending}>
          {isFollowing ? 'unfollow' : 'follow'}
        </button>
      )}

      <GrowthRing streak={streak} size={160} />
      <p>completion rate (30d): {completionRate}%</p>

      {sharedGoals.length > 0 && (
        <div>
          <h2>shared goals</h2>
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
