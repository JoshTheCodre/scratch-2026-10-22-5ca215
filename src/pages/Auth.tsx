import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { KeyRound, Lock, Mail, Phone, User } from 'lucide-react'
import { useStore } from '../lib/store'
import { authClient, authConfigured, authErrorMessage } from '../lib/auth'
import { Logo } from '../components/ui'

type Mode = 'login' | 'register' | 'reset'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD = 8

/** Only same-site paths after sign-in, never another site. */
function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/'
}

export default function Auth({ mode }: { mode: Mode }) {
  const { user, authReady, signIn, signUp, toast } = useStore()
  const navigate = useNavigate()
  const [sp] = useSearchParams()
  const next = safeNext(sp.get('next'))
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState(sp.get('email') ?? '')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isRegister = mode === 'register'

  useEffect(() => {
    setError('')
    setPassword('')
    setCode('')
    setCodeSent(false)
  }, [mode])

  // Already signed in: go where they were heading (reset is for signed-out people only).
  if (authReady && user && !busy && mode !== 'reset') return <Navigate to={next} replace />

  const validate = () => {
    if (isRegister && name.trim().length < 2) return 'Enter your full name'
    if (!EMAIL.test(email.trim())) return 'Enter a valid email address'
    if (isRegister && phone.trim() && phone.replace(/\D/g, '').length < 10) return 'Enter a valid phone number, or leave it empty'
    if (mode !== 'reset' || codeSent) {
      if (password.length < (isRegister || mode === 'reset' ? MIN_PASSWORD : 1)) return isRegister || mode === 'reset' ? `Use at least ${MIN_PASSWORD} characters for your password` : 'Enter your password'
    }
    if (mode === 'reset' && codeSent && !/^\d{6}$/.test(code.trim())) return 'Enter the 6-digit code from the email'
    return ''
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const problem = validate()
    if (problem) return setError(problem)
    setError('')
    setBusy(true)
    try {
      if (mode === 'login') {
        const err = await signIn(email, password)
        if (err) return setError(err)
        toast('Signed in')
        navigate(next, { replace: true })
      } else if (isRegister) {
        const { error: err, notice } = await signUp({ name, email, password, phone })
        if (err) return setError(err)
        toast(notice ?? 'Welcome to House4Rent.ng!', notice ? 'warn' : 'ok')
        navigate(next, { replace: true })
      } else if (!codeSent) {
        const { error: err } = await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: 'forget-password' })
        if (err) return setError(authErrorMessage(err))
        setCodeSent(true)
        toast('If that email has an account, a 6-digit code is on its way')
      } else {
        const { error: err } = await authClient.emailOtp.resetPassword({ email: email.trim(), otp: code.trim(), password })
        if (err) return setError(authErrorMessage(err))
        toast('Password changed. Sign in with your new password.')
        navigate(`/login?email=${encodeURIComponent(email.trim())}`, { replace: true })
      }
    } catch {
      setError(authErrorMessage(null))
    } finally {
      setBusy(false)
    }
  }

  const title = isRegister ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Sign in'
  const blurb = isRegister
    ? 'Post properties, save adverts and chat with sellers.'
    : mode === 'reset'
      ? codeSent
        ? `Enter the code we emailed to ${email.trim()} and choose a new password.`
        : 'Enter your account email and we’ll send you a 6-digit code.'
      : 'Welcome back. Sign in to manage your adverts and messages.'
  const action = isRegister ? 'Create account' : mode === 'reset' ? (codeSent ? 'Set new password' : 'Send code') : 'Sign in'
  const pending = isRegister ? 'Creating account…' : mode === 'reset' ? (codeSent ? 'Saving…' : 'Sending…') : 'Signing in…'

  return (
    <div className="auth-page">
      <div className="auth-card card">
        <div className="auth-logo">
          <Logo />
        </div>
        <h1>{title}</h1>
        <p className="muted">{blurb}</p>
        {!authConfigured ? (
          <p className="field-error">Sign-in isn’t available on this version of the site. Please try again later.</p>
        ) : (
          <form className="form" onSubmit={submit} noValidate>
            {isRegister && (
              <label className="input-icon">
                <User size={17} />
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" autoComplete="name" aria-label="Full name" />
              </label>
            )}
            {!(mode === 'reset' && codeSent) && (
              <label className="input-icon">
                <Mail size={17} />
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" inputMode="email" autoComplete="email" aria-label="Email" />
              </label>
            )}
            {isRegister && (
              <label className="input-icon">
                <Phone size={17} />
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number (optional)" inputMode="tel" autoComplete="tel" aria-label="Phone number (optional)" />
              </label>
            )}
            {mode === 'reset' && codeSent && (
              <label className="input-icon">
                <KeyRound size={17} />
                <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code" aria-label="6-digit code" />
              </label>
            )}
            {(mode !== 'reset' || codeSent) && (
              <label className="input-icon">
                <Lock size={17} />
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? 'Password' : `New password (${MIN_PASSWORD}+ characters)`}
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  aria-label={mode === 'login' ? 'Password' : 'New password'}
                />
              </label>
            )}
            {error && (
              <span className="field-error" role="alert">
                {error}
              </span>
            )}
            <button className="btn btn-primary block lg" disabled={busy || !authReady}>
              {busy ? pending : action}
            </button>
            {mode === 'login' && (
              <Link to={`/forgot-password${email.trim() ? `?email=${encodeURIComponent(email.trim())}` : ''}`} className="auth-forgot small">
                Forgot password?
              </Link>
            )}
            {mode === 'reset' && codeSent && (
              <button type="button" className="btn btn-ghost block" disabled={busy} onClick={() => { setCodeSent(false); setCode(''); setPassword('') }}>
                Use a different email or resend
              </button>
            )}
          </form>
        )}
        <p className="auth-switch">
          {isRegister ? (
            <>
              Already have an account? <Link to={`/login${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link>
            </>
          ) : mode === 'reset' ? (
            <>
              Remembered it? <Link to="/login">Sign in</Link>
            </>
          ) : (
            <>
              New to House4Rent.ng? <Link to={`/register${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link>
            </>
          )}
        </p>
      </div>
    </div>
  )
}
