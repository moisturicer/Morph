// a single challenge with member progress and leaderboard

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import { useToast } from '../components/Toast'
import { PageLoading, PageError } from '../components/Loading'
import type { Challenge, Profile } from '../types'

export default function ChallengeDetail() {
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { toast } = useToast()
  const today = new Date().toISOString().split('T')[0]
  const [editing, setEditing] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editStart, setEditStart] = useState('')
  const [editEnd, setEditEnd] = useState('')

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
      const isCreator = challenge.created_by === user.id

      return { userId: user.id, challenge, leaderboard, totalDays, checkedInToday, isActive, isCreator }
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['challenge', id] })
      toast('Checked in for today ✓')
    },
  })

  const updateChallenge = useMutation({
    mutationFn: async () => {
      await supabase.from('challenges').update({
        title: editTitle.trim(),
        start_date: editStart,
        end_date: editEnd,
      }).eq('id', id)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['challenge', id] })
      qc.invalidateQueries({ queryKey: ['challenges'] })
      setEditing(false)
      toast('Challenge updated')
    },
  })

  const deleteChallenge = useMutation({
    mutationFn: async () => {
      await supabase.from('challenges').delete().eq('id', id)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['challenges'] })
      navigate('/challenges')
    },
  })

  // real-time: refresh leaderboard when any member checks in
  useEffect(() => {
    if (!id) return
    const channel = supabase
      .channel(`challenge-progress-${id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'challenge_progress',
        filter: `challenge_id=eq.${id}`,
      }, () => {
        qc.invalidateQueries({ queryKey: ['challenge', id] })
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [id, qc])

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError />

  const { challenge, leaderboard, totalDays, checkedInToday, isActive, isCreator } = data

  return (
    <div>
      <Header title={editing ? 'Edit challenge' : challenge.title} />

      {editing ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          <input
            placeholder="Challenge title"
            value={editTitle}
            onChange={e => setEditTitle(e.target.value)}
            required
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <label style={{ flex: 1 }}>
              Start
              <input type="date" value={editStart} onChange={e => setEditStart(e.target.value)} required />
            </label>
            <label style={{ flex: 1 }}>
              End
              <input type="date" value={editEnd} min={editStart} onChange={e => setEditEnd(e.target.value)} required />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn-primary"
              onClick={() => updateChallenge.mutate()}
              disabled={updateChallenge.isPending || !editTitle.trim()}
              style={{ flex: 1 }}
            >
              {updateChallenge.isPending ? '…' : 'Save'}
            </button>
            <button onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>
            {challenge.start_date} → {challenge.end_date}
          </p>
          {isCreator && (
            <button
              onClick={() => { setEditTitle(challenge.title); setEditStart(challenge.start_date); setEditEnd(challenge.end_date); setEditing(true) }}
              style={{ marginLeft: 'auto', fontSize: 13 }}
            >
              Edit
            </button>
          )}
        </div>
      )}

      {isActive && (
        <button
          className={checkedInToday ? '' : 'btn-primary'}
          onClick={() => checkIn.mutate()}
          disabled={checkedInToday || checkIn.isPending}
          style={{ width: '100%', marginBottom: 8 }}
        >
          {checkedInToday ? 'Checked in today ✓' : 'Check in for today'}
        </button>
      )}

      <h2>Leaderboard</h2>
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

      {isCreator && (
        <div style={{ marginTop: 24 }}>
          <button
            className="btn-danger"
            style={{ width: '100%' }}
            disabled={deleteChallenge.isPending}
            onClick={() => {
              if (!confirm('Delete this challenge? This cannot be undone.')) return
              deleteChallenge.mutate()
            }}
          >
            {deleteChallenge.isPending ? '…' : 'Delete challenge'}
          </button>
        </div>
      )}
    </div>
  )
}
