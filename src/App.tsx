import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'

import BottomNav from './components/BottomNav'
import Login from './pages/Login'
import ResetPassword from './pages/ResetPassword'
import Today from './pages/Today'
import Tasks from './pages/Tasks'
import TaskNew from './pages/TaskNew'
import TaskEdit from './pages/TaskEdit'
import Goals from './pages/Goals'
import GoalNew from './pages/GoalNew'
import GoalDetail from './pages/GoalDetail'
import Search from './pages/Search'
import PublicProfile from './pages/PublicProfile'
import Followers from './pages/Followers'
import Following from './pages/Following'
import Friends from './pages/Friends'
import Challenges from './pages/Challenges'
import ChallengeNew from './pages/ChallengeNew'
import ChallengeDetail from './pages/ChallengeDetail'
import Leaderboard from './pages/Leaderboard'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import Add from './pages/Add'
import Notifications from './pages/Notifications'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const navigate = useNavigate()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      if (event === 'PASSWORD_RECOVERY') navigate('/reset-password')
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) return
    supabase.from('user_settings').select('theme').eq('user_id', session.user.id).single()
      .then(({ data }) => {
        const theme = data?.theme ?? 'system'
        if (theme === 'system') document.documentElement.removeAttribute('data-theme')
        else document.documentElement.setAttribute('data-theme', theme)
      })
  }, [session?.user.id])

  if (session === undefined) return null

  if (!session) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  return (
    <>
      <div className="page-wrap">
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/tasks/new" element={<TaskNew />} />
          <Route path="/tasks/:id/edit" element={<TaskEdit />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/goals/new" element={<GoalNew />} />
          <Route path="/goals/:id" element={<GoalDetail />} />
          <Route path="/search" element={<Search />} />
          <Route path="/u/:username" element={<PublicProfile />} />
          <Route path="/u/:username/followers" element={<Followers />} />
          <Route path="/u/:username/following" element={<Following />} />
          <Route path="/u/:username/friends" element={<Friends />} />
          <Route path="/challenges" element={<Challenges />} />
          <Route path="/challenges/new" element={<ChallengeNew />} />
          <Route path="/challenges/:id" element={<ChallengeDetail />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/add" element={<Add />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <BottomNav />
    </>
  )
}
