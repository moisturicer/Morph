// create a challenge and invite mutual follows

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import type { Profile } from '../types'

const ERR_STYLE: React.CSSProperties = {
  minHeight: 18, margin: '4px 0 0', fontSize: 12,
  color: '#dc2626', lineHeight: 1.4,
}

function validate(title: string, startDate: string, endDate: string) {
  const ti = title && title.length > 100 ? 'max 100 characters' : ''
  const e = endDate && startDate && endDate <= startDate ? 'end date must be after start date' : ''
  return { ti, e }
}

export default function ChallengeNew() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [invited, setInvited] = useState<Set<string>>(new Set())
  const [touched, setTouched] = useState({ title: false, endDate: false })
  const today = new Date().toISOString().split('T')[0]

  const errs = validate(title, startDate, endDate)

  function touch(field: keyof typeof touched) {
    setTouched(t => ({ ...t, [field]: true }))
  }

  const { data: mutuals = [] } = useQuery({
    queryKey: ['mutual-follows'],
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
      if (mutualIds.length === 0) return []
      const { data: profiles } = await supabase.from('profiles').select('*').in('id', mutualIds)
      return (profiles ?? []) as Profile[]
    },
  })

  const create = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')
      const { data: challenge, error } = await supabase
        .from('challenges')
        .insert({ created_by: user.id, title, start_date: startDate, end_date: endDate })
        .select()
        .single()
      if (error || !challenge) throw error
      const members = [user.id, ...Array.from(invited)]
      await supabase.from('challenge_members').insert(
        members.map(uid => ({ challenge_id: challenge.id, user_id: uid }))
      )
      return challenge
    },
    onSuccess: (challenge) => {
      qc.invalidateQueries({ queryKey: ['challenges'] })
      navigate(`/challenges/${challenge.id}`)
    },
  })

  function toggleInvite(id: string) {
    setInvited(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  return (
    <div>
      <Header title="new challenge" />
      {create.isError && <p>something went wrong — try again</p>}
      <form onSubmit={e => { e.preventDefault(); setTouched({ title: true, endDate: true }); if (!errs.ti && !errs.e) create.mutate() }} style={{ gap: 0 }}>
        <div style={{ marginBottom: 10 }}>
          <input
            placeholder="challenge title"
            value={title}
            onChange={e => { setTitle(e.target.value); touch('title') }}
            style={touched.title && errs.ti ? { borderColor: '#dc2626' } : {}}
            required
          />
          <p style={ERR_STYLE}>{touched.title ? errs.ti : ''}</p>
        </div>
        <div style={{ marginBottom: 10 }}>
          <label>
            start
            <input type="date" value={startDate} min={today} onChange={e => setStartDate(e.target.value)} required />
          </label>
          <label>
            end
            <input
              type="date"
              value={endDate}
              min={startDate || today}
              onChange={e => { setEndDate(e.target.value); touch('endDate') }}
              style={touched.endDate && errs.e ? { borderColor: '#dc2626' } : {}}
              required
            />
          </label>
          <p style={ERR_STYLE}>{touched.endDate ? errs.e : ''}</p>
        </div>
        {mutuals.length > 0 && (
          <div>
            <p>invite mutual follows</p>
            {mutuals.map(profile => (
              <label key={profile.id} style={{ display: 'block' }}>
                <input type="checkbox" checked={invited.has(profile.id)} onChange={() => toggleInvite(profile.id)} />
                @{profile.username}{profile.display_name && ` · ${profile.display_name}`}
              </label>
            ))}
          </div>
        )}
        <button className="btn-primary" type="submit" disabled={create.isPending} style={{ width: '100%' }}>
          {create.isPending ? '…' : 'create challenge'}
        </button>
      </form>
    </div>
  )
}
