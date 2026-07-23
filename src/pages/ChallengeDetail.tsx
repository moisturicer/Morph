// a single challenge with member progress and leaderboard

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import type { Challenge, Profile } from '../types'

export default function ChallengeDetail() {
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()
  const today = new Date().toISOString().split('T')[0]

  const { data, isLoading, isError } = useQuery({
    queryKey: ['challenge', id],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')

      const [challengeRes, membersRes, progressRes] = await Promise.all([
        supabase.from('challenges').select('*').eq('id', id).single(),
        supabase.from('challenge_members').select('profiles(*), joined_at').eq('challenge_id', id),
        supabase.from('challenge_progress').select('user_id, date').eq('challenge_id', id),
      ])

      const challenge = challengeRes.data as Challenge
      const members = (membersRes.data ?? []).map((r: any) => r.profiles as Profile).filter(Boolean)

      const checkinsByUser = new Map<string, Set<string>>()
      for (const row of progressRes.data ?? []) {
        if (!checkinsByUser.has(row.user_id)) checkinsByUser.set(row.user_id, new Set())
        checkinsByUser.get(row.user_id)!.add(row.date)
      }

      const totalDays = Math.max(1, Math.ceil(
        (new Date(challenge.end_date).getTime() - new Date(challenge.start_date).getTime()) /
        (1000 * 60 * 60 * 24)
      ) + 1)

      const leaderboard = members
        .map(p => ({ profile: p, checkins: checkinsByUser.get(p.id)?.size ?? 0 }))
        .sort((a, b) => b.checkins - a.checkins)

      const checkedInToday = checkinsByUser.get(user.id)?.has(today) ?? false
      const isActive = challenge.end_date >= today && challenge.start_date <= today

      return { userId: user.id, challenge, leaderboard, totalDays, checkedInToday, isActive }
    },
    enabled: !!id,
  })

  const checkIn = useMutation({
    mutationFn: async () => {
      if (!data) return
      await supabase.from('challenge_progress').insert({
        challenge_id: id, user_id: data.userId, date: today,
      })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['challenge', id] }),
  })

  if (isLoading || !data) return <div>loading...</div>
  if (isError) return <div>something went wrong</div>

  const { challenge, leaderboard, totalDays, checkedInToday, isActive } = data

  return (
    <div>
      <Header title={challenge.title} />
      <p>{challenge.start_date} → {challenge.end_date}</p>

      {isActive && (
        <button
          className={checkedInToday ? '' : 'btn-primary'}
          onClick={() => checkIn.mutate()}
          disabled={checkedInToday || checkIn.isPending}
          style={{ width: '100%', marginTop: 8 }}
        >
          {checkedInToday ? 'checked in today ✓' : 'check in for today'}
        </button>
      )}

      <h2>leaderboard</h2>
      <ol>
        {leaderboard.map(({ profile, checkins }, i) => (
          <li key={profile.id} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <span style={{ fontFamily: 'Georgia, serif', fontSize: 18, color: 'var(--text-muted)', width: 28 }}>
                {i + 1}
              </span>
              <span style={{ flex: 1 }}>@{profile.username}{profile.display_name ? ` · ${profile.display_name}` : ''}</span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{checkins}/{totalDays}</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${Math.round((checkins / totalDays) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
