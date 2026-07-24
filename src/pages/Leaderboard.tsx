// mutual follows ranked by streak or completion rate

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import { PageLoading, PageError } from '../components/Loading'
import type { Profile } from '../types'

type SortBy = 'streak' | 'completion'
type Row = { profile: Profile; streak: number; completionRate: number }

export default function Leaderboard() {
  const navigate = useNavigate()
  const [sortBy, setSortBy] = useState<SortBy>('streak')
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  const { data, isLoading, isError } = useQuery({
    queryKey: ['leaderboard'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')

      const [followingRes, followersRes] = await Promise.all([
        supabase.from('follows').select('following_id').eq('follower_id', user.id),
        supabase.from('follows').select('follower_id').eq('following_id', user.id),
      ])

      const following = new Set(followingRes.data?.map(f => f.following_id) ?? [])
      const mutualIds = (followersRes.data ?? [])
        .map(f => f.follower_id)
        .filter(id => following.has(id))

      const allIds = [user.id, ...mutualIds]

      const [profilesRes, streaksRes, completionsRes] = await Promise.all([
        supabase.from('profiles').select('*').in('id', allIds),
        // single RPC call for all streaks instead of N+1
        supabase.rpc('get_streaks_batch', { p_user_ids: allIds }),
        supabase
          .from('task_completions')
          .select('user_id, completed_on')
          .in('user_id', allIds)
          .gte('completed_on', thirtyDaysAgo),
      ])

      const streakRows = (streaksRes.data ?? []) as { user_id: string; streak: number }[]
      const streakMap = new Map<string, number>(streakRows.map(r => [r.user_id, r.streak]))
      const seenDays = new Map<string, Set<string>>()
      for (const row of completionsRes.data ?? []) {
        if (!seenDays.has(row.user_id)) seenDays.set(row.user_id, new Set())
        seenDays.get(row.user_id)!.add(row.completed_on)
      }

      return {
        currentUserId: user.id,
        rows: ((profilesRes.data ?? []) as Profile[]).map((p): Row => {
          const activeDays: number = seenDays.get(p.id)?.size ?? 0
          const streak: number = streakMap.get(p.id) ?? 0
          return {
            profile: p,
            streak,
            completionRate: Math.round((activeDays / 30) * 100),
          }
        }),
      }
    },
  })

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError />

  const sorted = [...data.rows].sort((a, b) =>
    sortBy === 'streak' ? b.streak - a.streak : b.completionRate - a.completionRate
  )

  return (
    <div>
      <Header title="leaderboard" />

      <div>
        <button onClick={() => setSortBy('streak')} disabled={sortBy === 'streak'}>streak</button>
        <button onClick={() => setSortBy('completion')} disabled={sortBy === 'completion'}>completion</button>
      </div>

      <ol>
        {sorted.map(({ profile, streak, completionRate }, i) => (
          <li
            key={profile.id}
            onClick={() => profile.id !== data.currentUserId && navigate(`/u/${profile.username}`)}
            style={{ cursor: profile.id !== data.currentUserId ? 'pointer' : 'default' }}
          >
            <span>#{i + 1}</span>
            <span>{profile.display_name ?? profile.username}{profile.id === data.currentUserId && ' (you)'}</span>
            <span>{sortBy === 'streak' ? `${streak} day streak` : `${completionRate}%`}</span>
          </li>
        ))}
        {sorted.length === 0 && <p>follow people to see them here</p>}
      </ol>
    </div>
  )
}
