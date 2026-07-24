// set a new password after clicking the reset link in email

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function ResetPassword() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('password must be at least 8 characters')
      return
    }
    if (password !== confirm) {
      setError('passwords do not match')
      return
    }
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      navigate('/')
    }
  }

  return (
    <div style={{
      minHeight: '100svh', display: 'flex', flexDirection: 'column',
      justifyContent: 'center', padding: '32px 24px',
    }}>
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          width: 56, height: 56, borderRadius: '50%',
          background: 'var(--grad-accent)', fontSize: 26, marginBottom: 16,
        }}>🦋</div>
        <h1 style={{ margin: 0, fontSize: 28 }}>set new password</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 6 }}>choose something strong</p>
      </div>

      <form onSubmit={handleSubmit} style={{ gap: 14 }}>
        <input
          type="password"
          placeholder="new password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
          autoFocus
        />
        <input
          type="password"
          placeholder="confirm new password"
          value={confirm}
          onChange={e => setConfirm(e.target.value)}
          required
        />
        {error && <p style={{ color: '#dc2626', fontSize: 13 }}>{error}</p>}
        <button className="btn-primary" type="submit" disabled={loading}
          style={{ width: '100%', padding: '13px 18px', fontSize: 15 }}>
          {loading ? '…' : 'update password'}
        </button>
      </form>
    </div>
  )
}
