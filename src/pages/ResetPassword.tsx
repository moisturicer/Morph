// set a new password after clicking the reset link in email

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import PasswordInput from '../components/PasswordInput'

const ERR_STYLE: React.CSSProperties = {
  minHeight: 18, margin: '4px 0 0', fontSize: 12,
  color: '#dc2626', lineHeight: 1.4,
}

function validate(password: string, confirm: string) {
  const p = password && password.length < 8 ? 'at least 8 characters' : ''
  const c = confirm && password && confirm !== password ? 'passwords do not match' : ''
  return { p, c }
}

export default function ResetPassword() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [touched, setTouched] = useState({ password: false, confirm: false })
  const [serverError, setServerError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const errs = validate(password, confirm)

  function touch(field: keyof typeof touched) {
    setTouched(t => ({ ...t, [field]: true }))
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setServerError(null)
    setTouched({ password: true, confirm: true })
    if (errs.p || errs.c) return
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setServerError(error.message)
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

      <form onSubmit={handleSubmit} style={{ gap: 0 }}>
        <div style={{ marginBottom: 10 }}>
          <PasswordInput
            placeholder="new password"
            value={password}
            onChange={v => { setPassword(v); touch('password') }}
            invalid={touched.password && !!errs.p}
            required
            autoFocus
          />
          <p style={ERR_STYLE}>{touched.password ? errs.p : ''}</p>
        </div>
        <div style={{ marginBottom: 10 }}>
          <PasswordInput
            placeholder="confirm new password"
            value={confirm}
            onChange={v => { setConfirm(v); touch('confirm') }}
            invalid={touched.confirm && !!errs.c}
            required
          />
          <p style={ERR_STYLE}>{touched.confirm ? errs.c : ''}</p>
        </div>
        {serverError && <p style={{ color: '#dc2626', fontSize: 13, margin: '4px 0' }}>{serverError}</p>}
        <button className="btn-primary" type="submit" disabled={loading}
          style={{ width: '100%', padding: '13px 18px', fontSize: 15 }}>
          {loading ? '…' : 'update password'}
        </button>
      </form>
    </div>
  )
}
