// find friends by username

import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import type { Profile } from '../types'

export default function Search() {
  const [term, setTerm] = useState('')
  const [debouncedTerm, setDebouncedTerm] = useState('')
  const qc = useQueryClient()
  const navigate = useNavigate()

  useEffect(() => {
    const t = setTimeout(() => setDebouncedTerm(term), 300)
    return () => clearTimeout(t)
  }, [term])

  const { data, isLoading, isError } = useQuery({
    queryKey: ['search', debouncedTerm],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')

      const [resultsRes, followingRes, followersRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .ilike('username', `%${debouncedTerm}%`)
          .neq('id', user.id)
          .limit(20),
        supabase.from('follows').select('following_id').eq('follower_id', user.id),
        supabase.from('follows').select('follower_id').eq('following_id', user.id),
      ])

      const followingIds = new Set(followingRes.data?.map(f => f.following_id) ?? [])
      const followerIds  = new Set(followersRes.data?.map(f => f.follower_id)  ?? [])
      return {
        currentUserId: user.id,
        results: (resultsRes.data ?? []) as Profile[],
        followingIds,
        followerIds,
      }
    },
    enabled: debouncedTerm.length >= 2,
  })

  const follow = useMutation({
    mutationFn: async ({ targetId, isFollowing }: { targetId: string; isFollowing: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      if (isFollowing) {
        await supabase.from('follows').delete()
          .eq('follower_id', user.id).eq('following_id', targetId)
      } else {
        await supabase.from('follows').insert({ follower_id: user.id, following_id: targetId })
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['search', debouncedTerm] }),
  })

  return (
    <div>
      <Header title="Find friends" />
      <input
        placeholder="Search by username"
        value={term}
        onChange={e => setTerm(e.target.value)}
        autoFocus
      />

      {debouncedTerm.length >= 2 && isLoading && <p>Searching...</p>}
      {isError && <p>Search failed — try again</p>}

      {data && (
        <ul>
          {data.results.map(profile => {
            const isFollowing = data.followingIds.has(profile.id)
            const isFriend    = isFollowing && data.followerIds.has(profile.id)
            const isPending   = isFollowing && !data.followerIds.has(profile.id)
            return (
              <li key={profile.id}>
                <span
                  onClick={() => navigate(`/u/${profile.username}`)}
                  style={{ cursor: 'pointer' }}
                >
                  @{profile.username}
                  {profile.display_name && ` · ${profile.display_name}`}
                </span>
                <button
                  onClick={() => follow.mutate({ targetId: profile.id, isFollowing })}
                  disabled={follow.isPending || isPending}
                  className={!isFollowing ? 'btn-primary' : ''}
                  style={isPending ? { opacity: 0.6, fontSize: 13 } : { fontSize: 13 }}
                >
                  {isFriend ? 'Unfriend' : isPending ? 'Pending' : 'Add friend'}
                </button>
              </li>
            )
          })}
          {data.results.length === 0 && <p>No users found</p>}
        </ul>
      )}
    </div>
  )
}
