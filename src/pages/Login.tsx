// sign in or sign up with email and password

import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import HCaptcha from '@hcaptcha/react-hcaptcha'
import { supabase } from '../lib/supabase'
import PasswordInput from '../components/PasswordInput'

type Mode = 'login' | 'signup' | 'reset'

export default function Login() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const captchaRef = useRef<HCaptcha>(null)

  function switchMode(next: Mode) {
    setMode(next)
    setError(null)
    setInfo(null)
    setCaptchaToken(null)
    captchaRef.current?.resetCaptcha()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)

    if (!captchaToken) {
      setError('please complete the captcha')
      return
    }

    if (mode === 'signup') {
      if (!/^[a-z0-9_]{3,30}$/.test(username)) {
        setError('username must be 3–30 characters: lowercase letters, numbers, underscores only')
        return
      }
      if (password.length < 8) {
        setError('password must be at least 8 characters')
        return
      }
    }

    setLoading(true)

    if (mode === 'signup') {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { username, display_name: username },
          captchaToken,
        },
      })
      if (error) setError(error.message)
      else setInfo('check your email to confirm your account')
    } else if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
        options: { captchaToken },
      })
      if (error) setError(error.message)
      else navigate('/')
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
        captchaToken,
      })
      if (error) setError(error.message)
      else setInfo('password reset link sent — check your email')
    }

    captchaRef.current?.resetCaptcha()
    setCaptchaToken(null)
    setLoading(false)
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
          background: 'var(--grad-accent)',
          fontSize: 26, marginBottom: 16,
        }}>🦋</div>
        <h1 style={{ margin: 0, fontSize: 28 }}>
          {mode === 'login' ? 'welcome back' : mode === 'signup' ? 'start your journey' : 'reset password'}
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 6 }}>morph · build habits, become</p>
      </div>

      <form onSubmit={handleSubmit} style={{ gap: 14 }}>
        {mode === 'signup' && (
          <input
            placeholder="username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            required
          />
        )}
        <input
          type="email"
          placeholder="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
        />
        {mode !== 'reset' && (
          <>
            <PasswordInput
              placeholder="password"
              value={password}
              onChange={v => setPassword(v)}
              required
            />
            {mode === 'login' && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -6 }}>
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 13, padding: 0, cursor: 'pointer' }}
                >
                  Forgot Password?
                </button>
              </div>
            )}
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}>
          <HCaptcha
            sitekey={import.meta.env.VITE_HCAPTCHA_SITE_KEY}
            onVerify={token => setCaptchaToken(token)}
            onExpire={() => setCaptchaToken(null)}
            ref={captchaRef}
            theme="light"
          />
        </div>

        {error && <p style={{ color: '#dc2626', fontSize: 13 }}>{error}</p>}
        {info && <p style={{ color: 'var(--leaf)', fontSize: 13 }}>{info}</p>}
        <button className="btn-primary" type="submit" disabled={loading} style={{ width: '100%', padding: '13px 18px', fontSize: 15 }}>
          {loading ? '…' : mode === 'login' ? 'sign in' : mode === 'signup' ? 'create account' : 'send reset link'}
        </button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16, alignItems: 'center' }}>
        {mode !== 'login' && (
          <button
            type="button"
            onClick={() => switchMode('login')}
            style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 14, cursor: 'pointer' }}
          >
            ← back to sign in
          </button>
        )}
        {mode === 'login' && (
          <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: 0 }}>
            Don't have an account yet?{' '}
            <button
              type="button"
              onClick={() => switchMode('signup')}
              style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 14, padding: 0, cursor: 'pointer', fontWeight: 600 }}
            >
              Sign Up
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
