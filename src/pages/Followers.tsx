// list of people who follow a given user

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import { PageLoading, PageError } from '../components/Loading'
import type { Profile } from '../types'

export default function Followers() {
  const { username } = useParams<{ username: string }>()
  const qc = useQueryClient()
  const navigate = useNavigate()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['followers', username],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')
      const { data: target } = await supabase.from('profiles').select('id').eq('username', username).single()
      if (!target) throw new Error('user not found')
      const [followersRes, myFollowingRes] = await Promise.all([
        supabase.from('follows').select('profiles!follower_id(*)').eq('following_id', target.id),
        supabase.from('follows').select('following_id').eq('follower_id', user.id),
      ])
      const myFollowingIds = new Set(myFollowingRes.data?.map(f => f.following_id) ?? [])
      const followers = (followersRes.data ?? []).map((r: any) => r.profiles as Profile).filter(Boolean)
      return { currentUserId: user.id, followers, myFollowingIds }
    },
    enabled: !!username,
  })

  const toggleFollow = useMutation({
    mutationFn: async ({ targetId, isFollowing }: { targetId: string; isFollowing: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      if (isFollowing) {
        await supabase.from('follows').delete().eq('follower_id', user.id).eq('following_id', targetId)
      } else {
        await supabase.from('follows').insert({ follower_id: user.id, following_id: targetId })
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['followers', username] }),
  })

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError />

  return (
    <div>
      <Header title="followers" />
      <ul>
        {data.followers.map(profile => {
          const isFollowing = data.myFollowingIds.has(profile.id)
          const isMe = profile.id === data.currentUserId
          return (
            <li key={profile.id}>
              <span onClick={() => navigate(`/u/${profile.username}`)} style={{ cursor: 'pointer' }}>
                @{profile.username}{profile.display_name && ` · ${profile.display_name}`}
              </span>
              {!isMe && (
                <button onClick={() => toggleFollow.mutate({ targetId: profile.id, isFollowing })} disabled={toggleFollow.isPending}>
                  {isFollowing ? 'Unfollow' : 'Follow'}
                </button>
              )}
            </li>
          )
        })}
        {data.followers.length === 0 && <p>No followers yet</p>}
      </ul>
    </div>
  )
}
