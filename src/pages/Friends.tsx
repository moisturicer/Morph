// mutual follows (friends) for a given user

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Header from '../components/Header'
import { PageLoading, PageError } from '../components/Loading'
import type { Profile } from '../types'

export default function Friends() {
  const { username } = useParams<{ username: string }>()
  const qc = useQueryClient()
  const navigate = useNavigate()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['friends', username],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')
      const { data: target } = await supabase.from('profiles').select('id').eq('username', username).single()
      if (!target) throw new Error('user not found')

      const [followingRes, followersRes, myFollowingRes] = await Promise.all([
        supabase.from('follows').select('following_id').eq('follower_id', target.id),
        supabase.from('follows').select('follower_id').eq('following_id', target.id),
        supabase.from('follows').select('following_id').eq('follower_id', user.id),
      ])

      const followingIds = new Set(followingRes.data?.map(f => f.following_id) ?? [])
      const followerIds  = new Set(followersRes.data?.map(f => f.follower_id)  ?? [])
      const myFollowingIds = new Set(myFollowingRes.data?.map(f => f.following_id) ?? [])

      const friendIds = [...followingIds].filter(id => followerIds.has(id))
      if (friendIds.length === 0) return { currentUserId: user.id, friends: [], myFollowingIds, myFollowerIds: followerIds }

      const { data: profiles } = await supabase.from('profiles').select('*').in('id', friendIds)
      return {
        currentUserId: user.id,
        friends: (profiles ?? []) as Profile[],
        myFollowingIds,
        myFollowerIds: followerIds,
      }
    },
    enabled: !!username,
  })

  const toggleFriend = useMutation({
    mutationFn: async ({ targetId, isFollowing }: { targetId: string; isFollowing: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      if (isFollowing) {
        await supabase.from('follows').delete().eq('follower_id', user.id).eq('following_id', targetId)
      } else {
        await supabase.from('follows').insert({ follower_id: user.id, following_id: targetId })
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['friends', username] }),
  })

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError />

  return (
    <div>
      <Header title="Friends" />
      <ul>
        {data.friends.map(profile => {
          const isFollowing = data.myFollowingIds.has(profile.id)
          const isMe = profile.id === data.currentUserId
          return (
            <li key={profile.id}>
              <span onClick={() => navigate(`/u/${profile.username}`)} style={{ cursor: 'pointer' }}>
                @{profile.username}{profile.display_name && ` · ${profile.display_name}`}
              </span>
              {!isMe && (
                <button
                  onClick={() => toggleFriend.mutate({ targetId: profile.id, isFollowing })}
                  disabled={toggleFriend.isPending}
                >
                  {isFollowing ? 'Unfriend' : 'Add friend'}
                </button>
              )}
            </li>
          )
        })}
        {data.friends.length === 0 && <p>No friends yet</p>}
      </ul>
    </div>
  )
}
