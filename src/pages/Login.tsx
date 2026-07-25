// sign in or sign up with email and password

import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import HCaptcha from '@hcaptcha/react-hcaptcha'
import { supabase } from '../lib/supabase'
import PasswordInput from '../components/PasswordInput'

type Mode = 'login' | 'signup' | 'reset'

const ERR_STYLE: React.CSSProperties = {
  minHeight: 18, margin: '4px 0 0', fontSize: 12,
  color: '#dc2626', lineHeight: 1.4,
}

function validate(mode: Mode, username: string, email: string, password: string) {
  const u = mode === 'signup' && username && !/^[a-z0-9_]{3,30}$/.test(username)
    ? '3–30 characters: lowercase, numbers, underscores only'
    : ''
  const e = email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? 'enter a valid email address'
    : ''
  const p = mode === 'signup' && password && password.length < 8
    ? 'at least 8 characters'
    : ''
  return { u, e, p }
}

export default function Login() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [touched, setTouched] = useState({ username: false, email: false, password: false })
  const [serverError, setServerError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const captchaRef = useRef<HCaptcha>(null)

  const errs = validate(mode, username, email, password)

  function touch(field: keyof typeof touched) {
    setTouched(t => ({ ...t, [field]: true }))
  }

  function switchMode(next: Mode) {
    setMode(next)
    setServerError(null)
    setInfo(null)
    setCaptchaToken(null)
    setTouched({ username: false, email: false, password: false })
    captchaRef.current?.resetCaptcha()
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setServerError(null)
    setInfo(null)
    setTouched({ username: true, email: true, password: true })

    if (!captchaToken) { setServerError('please complete the captcha'); return }
    if (errs.u || errs.e || errs.p) return

    setLoading(true)

    if (mode === 'signup') {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: { data: { username, display_name: username }, captchaToken },
      })
      if (error) setServerError(error.message)
      else setInfo('check your email to confirm your account')
    } else if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({
        email, password, options: { captchaToken },
      })
      if (error) setServerError(error.message)
      else navigate('/')
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
        captchaToken,
      })
      if (error) setServerError(error.message)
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
          background: 'var(--grad-accent)', fontSize: 26, marginBottom: 16,
        }}>🦋</div>
        <h1 style={{ margin: 0, fontSize: 28 }}>
          {mode === 'login' ? 'welcome back' : mode === 'signup' ? 'start your journey' : 'reset password'}
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 6 }}>morph · build habits, become</p>
      </div>

      <form onSubmit={handleSubmit} style={{ gap: 0 }}>
        {mode === 'signup' && (
          <div style={{ marginBottom: 10 }}>
            <input
              placeholder="username"
              value={username}
              onChange={e => { setUsername(e.target.value); touch('username') }}
              style={touched.username && errs.u ? { borderColor: '#dc2626' } : {}}
              required
            />
            <p style={ERR_STYLE}>{touched.username ? errs.u : ''}</p>
          </div>
        )}

        <div style={{ marginBottom: 10 }}>
          <input
            type="email"
            placeholder="email"
            value={email}
            onChange={e => { setEmail(e.target.value); touch('email') }}
            style={touched.email && errs.e ? { borderColor: '#dc2626' } : {}}
            required
          />
          <p style={ERR_STYLE}>{touched.email ? errs.e : ''}</p>
        </div>

        {mode !== 'reset' && (
          <div style={{ marginBottom: 10 }}>
            <PasswordInput
              placeholder="password"
              value={password}
              onChange={v => { setPassword(v); touch('password') }}
              invalid={touched.password && !!errs.p}
              required
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <p style={{ ...ERR_STYLE, flex: 1 }}>{touched.password ? errs.p : ''}</p>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 12, padding: '4px 0 0', cursor: 'pointer', whiteSpace: 'nowrap' }}
                >
                  Forgot Password?
                </button>
              )}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', margin: '8px 0' }}>
          <HCaptcha
            sitekey={import.meta.env.VITE_HCAPTCHA_SITE_KEY}
            onVerify={token => setCaptchaToken(token)}
            onExpire={() => setCaptchaToken(null)}
            ref={captchaRef}
            theme="light"
          />
        </div>

        {serverError && <p style={{ color: '#dc2626', fontSize: 13, margin: '4px 0' }}>{serverError}</p>}
        {info && <p style={{ color: 'var(--leaf)', fontSize: 13, margin: '4px 0' }}>{info}</p>}

        <button className="btn-primary" type="submit" disabled={loading}
          style={{ width: '100%', padding: '13px 18px', fontSize: 15, marginTop: 8 }}>
          {loading ? '…' : mode === 'login' ? 'sign in' : mode === 'signup' ? 'create account' : 'send reset link'}
        </button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16, alignItems: 'center' }}>
        {mode !== 'login' && (
          <button type="button" onClick={() => switchMode('login')}
            style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 14, cursor: 'pointer' }}>
            ← back to sign in
          </button>
        )}
        {mode === 'login' && (
          <p style={{ color: 'var(--text-muted)', fontSize: 14, margin: 0 }}>
            Don't have an account yet?{' '}
            <button type="button" onClick={() => switchMode('signup')}
              style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 14, padding: 0, cursor: 'pointer', fontWeight: 600 }}>
              Sign Up
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
