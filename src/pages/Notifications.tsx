// friend requests and other notifications

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import { PageLoading, PageError } from '../components/Loading'
import type { Profile } from '../types'

export default function Notifications() {
  const qc = useQueryClient()
  const navigate = useNavigate()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')

      const [followersRes, followingRes] = await Promise.all([
        supabase.from('follows').select('follower_id').eq('following_id', user.id),
        supabase.from('follows').select('following_id').eq('follower_id', user.id),
      ])

      const followingIds = new Set(followingRes.data?.map(f => f.following_id) ?? [])
      const pendingIds = (followersRes.data ?? [])
        .map(f => f.follower_id)
        .filter(id => !followingIds.has(id))

      if (pendingIds.length === 0) return { pendingRequests: [] }

      const { data: profiles } = await supabase.from('profiles').select('*').in('id', pendingIds)
      return { pendingRequests: (profiles ?? []) as Profile[] }
    },
  })

  const accept = useMutation({
    mutationFn: async (targetId: string) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await supabase.from('follows').insert({ follower_id: user.id, following_id: targetId })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] })
      qc.invalidateQueries({ queryKey: ['profile-own'] })
    },
  })

  const decline = useMutation({
    mutationFn: async (targetId: string) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await supabase.from('follows').delete().eq('follower_id', targetId).eq('following_id', user.id)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] })
      qc.invalidateQueries({ queryKey: ['profile-own'] })
    },
  })

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError />

  return (
    <div>
      <Header title="Notifications" />

      {data.pendingRequests.length === 0 ? (
        <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '48px 0' }}>No new notifications</p>
      ) : (
        <section>
          <h2>Friend requests</h2>
          <ul>
            {data.pendingRequests.map(profile => (
              <li key={profile.id} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                <span
                  onClick={() => navigate(`/u/${profile.username}`)}
                  style={{ cursor: 'pointer', fontWeight: 500 }}
                >
                  @{profile.username}{profile.display_name && ` · ${profile.display_name}`}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="btn-primary"
                    onClick={() => accept.mutate(profile.id)}
                    disabled={accept.isPending}
                    style={{ flex: 1, fontSize: 13 }}
                  >
                    Accept
                  </button>
                  <button
                    onClick={() => decline.mutate(profile.id)}
                    disabled={decline.isPending}
                    style={{ flex: 1, fontSize: 13 }}
                  >
                    Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
