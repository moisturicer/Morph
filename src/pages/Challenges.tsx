// your active and past challenges

import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { PageLoading, PageError } from '../components/Loading'
import type { Challenge } from '../types'

export default function Challenges() {
  const navigate = useNavigate()
  const today = new Date().toISOString().split('T')[0]

  const { data, isLoading, isError } = useQuery({
    queryKey: ['challenges'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('not authenticated')

      const { data } = await supabase
        .from('challenge_members')
        .select('challenges(*)')
        .eq('user_id', user.id)

      const challenges = (data ?? [])
        .map((r: any) => r.challenges as Challenge)
        .filter(Boolean)
        .sort((a, b) => b.start_date.localeCompare(a.start_date))

      return {
        active: challenges.filter(c => c.end_date >= today),
        past:   challenges.filter(c => c.end_date < today),
      }
    },
  })

  if (isLoading || !data) return <PageLoading />
  if (isError) return <PageError />

  return (
    <div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn-primary" onClick={() => navigate('/challenges/new')}>+ new challenge</button>
        <button onClick={() => navigate('/leaderboard')}>leaderboard</button>
      </div>

      <section>
        <h2>active</h2>
        {data.active.length === 0
          ? <p>no active challenges</p>
          : <ul>
              {data.active.map(c => (
                <li key={c.id} onClick={() => navigate(`/challenges/${c.id}`)} style={{ cursor: 'pointer' }}>
                  <span>{c.title}</span>
                  <span>{c.start_date} → {c.end_date}</span>
                </li>
              ))}
            </ul>
        }
      </section>

      <section>
        <h2>past</h2>
        {data.past.length === 0
          ? <p>no past challenges</p>
          : <ul>
              {data.past.map(c => (
                <li key={c.id} onClick={() => navigate(`/challenges/${c.id}`)} style={{ cursor: 'pointer' }}>
                  <span>{c.title}</span>
                  <span>{c.start_date} → {c.end_date}</span>
                </li>
              ))}
            </ul>
        }
      </section>
    </div>
  )
}
