import { useEffect, useRef, useState } from 'react'
import { ArrowRight, LogIn, Mic, Sparkles } from 'lucide-react'

/**
 * LoginPage - Flipkart Style
 * Props: voiceFields, onSubmit, onNavigate, voiceStatus, echoMessage
 */
export default function LoginPage({ voiceFields = {}, onSubmit, onNavigate, voiceStatus, echoMessage }) {
  const [email,    setEmail]    = useState(voiceFields.email    || '')
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)
  const emailRef = useRef(null)

  useEffect(() => { if (voiceFields.email)    setEmail(voiceFields.email)   }, [voiceFields.email])
  useEffect(() => { emailRef.current?.focus() }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!email.includes('@')) { setError('Please enter a valid email.'); return }
    setLoading(true)
    try {
      await onSubmit({ email: email.trim().toLowerCase() })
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
          <h2>India's Smartest Voice Shopping Platform</h2>
          <p>Shop hands-free with our AI-powered voice assistant. Browse products, add to cart, and checkout using just your voice.</p>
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

        {/* Right Side - Login Form */}
        <div className="auth-form-wrapper">
          <div className="auth-card">
            <div className="auth-header">
              <h1>Login</h1>
              <p>Get access to your Orders, Wishlist and Recommendations</p>
            </div>

            {voiceStatus === 'live' && (
              <div className="voice-hint-bar" aria-live="polite">
                <Mic size={14} />
                <span>{echoMessage || 'Echo is listening. Say your email address.'}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form" noValidate>
              <div className="form-group">
                <label htmlFor="login-email">Email Address</label>
                <input
                  id="login-email"
                  ref={emailRef}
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
                {loading ? 'Signing in…' : 'Login'}
              </button>

              <p className="auth-terms">
                By continuing, you agree to VoxNexa's <a href="#">Terms of Use</a> and <a href="#">Privacy Policy</a>.
              </p>
            </form>

            <div className="auth-divider">
              <span>OR</span>
            </div>

            <div className="auth-switch">
              <p>New to VoxNexa?</p>
              <button className="link-btn" onClick={() => onNavigate('register')}>
                Create an account <ArrowRight size={14} />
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
