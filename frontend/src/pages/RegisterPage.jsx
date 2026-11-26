import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Mic, UserRound, Sparkles } from 'lucide-react'

/**
 * RegisterPage - Flipkart Style
 * Props:
 *   voiceFields  – { name, email } – values collected by Echo voice
 *   onSubmit(data) – called with { name, email }
 *   onNavigate(page) – navigate to another page
 *   voiceStatus  – 'idle' | 'connecting' | 'live' | 'error'
 *   echoMessage  – latest Echo spoken text (shown as hint)
 */
export default function RegisterPage({ voiceFields = {}, onSubmit, onNavigate, voiceStatus, echoMessage }) {
  const [name,     setName]     = useState(voiceFields.name     || '')
  const [email,    setEmail]    = useState(voiceFields.email    || '')
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)
  const nameRef = useRef(null)

  /* Auto-fill from voice whenever parent pushes new values */
  useEffect(() => { if (voiceFields.name)     setName(voiceFields.name)     }, [voiceFields.name])
  useEffect(() => { if (voiceFields.email)    setEmail(voiceFields.email)   }, [voiceFields.email])

  useEffect(() => { nameRef.current?.focus() }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!name.trim())     { setError('Please enter your name.');           return }
    if (!email.includes('@')) { setError('Please enter a valid email.');  return }
    setLoading(true)
    try {
      await onSubmit({ name: name.trim(), email: email.trim().toLowerCase() })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page-flipkart">
      <div className="auth-container">
        {/* Left Side - Branding */}
        <div className="auth-branding">
          <div className="brand-logo">
            <Sparkles size={32} fill="currentColor" />
            <h1>VoxNexa</h1>
          </div>
          <h2>Join India's Smartest Voice Shopping Platform</h2>
          <p>Create your account to start shopping hands-free with our AI-powered voice assistant.</p>
          <div className="auth-features">
            <div className="feature-item">
              <span className="feature-icon">🎤</span>
              <span>Voice Search</span>
            </div>
            <div className="feature-item">
              <span className="feature-icon">🛒</span>
              <span>Easy Checkout</span>
            </div>
            <div className="feature-item">
              <span className="feature-icon">🔒</span>
              <span>Secure Payments</span>
            </div>
          </div>
        </div>

        {/* Right Side - Register Form */}
        <div className="auth-form-wrapper">
          <div className="auth-card">
            <div className="auth-header">
              <h1>Create Account</h1>
              <p>Sign up to get access to your Orders, Wishlist and Recommendations</p>
            </div>

            {voiceStatus === 'live' && (
              <div className="voice-hint-bar" aria-live="polite">
                <Mic size={14} />
                <span>{echoMessage || 'Echo is listening. Say your details naturally.'}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form" noValidate>
              <div className="form-group">
                <label htmlFor="reg-name">Full Name</label>
                <input
                  id="reg-name"
                  ref={nameRef}
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  required
                  className={voiceFields.name ? 'voice-filled' : ''}
                />
                {voiceFields.name && <span className="voice-badge"><Mic size={11} /> Filled by voice</span>}
              </div>

              <div className="form-group">
                <label htmlFor="reg-email">Email Address</label>
                <input
                  id="reg-email"
                  type="text"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  autoComplete="email"
                  required
                  className={voiceFields.email ? 'voice-filled' : ''}
                />
                {voiceFields.email && <span className="voice-badge"><Mic size={11} /> Filled by voice</span>}
              </div>

              {error && <p className="form-error" role="alert">{error}</p>}

              <button type="submit" className="auth-submit-btn" disabled={loading}>
                {loading ? 'Creating account…' : 'Continue'}
              </button>

              <p className="auth-terms">
                By continuing, you agree to VoxNexa's <a href="#">Terms of Use</a> and <a href="#">Privacy Policy</a>.
              </p>
            </form>

            <div className="auth-divider">
              <span>OR</span>
            </div>

            <div className="auth-switch">
              <p>Already have an account?</p>
              <button className="link-btn" onClick={() => onNavigate('login')}>
                Login <ArrowRight size={14} />
              </button>
            </div>

            <button className="back-home-btn" onClick={() => onNavigate('home')}>
              ← Back to Home
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
