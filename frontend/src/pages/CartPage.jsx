import { useRef, useState, useEffect, useCallback } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle, MapPin, Mic, MicOff, Minus, Package, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import '../CartPage.css'

/**
 * CartPage — Cart + Full-Screen 5-Step Checkout
 * Props: cart, user, onUpdateQty, onRemove, onPlaceOrder, onNavigate, voiceStatus, echoMessage, voiceAddress, triggerCheckout
 */
export default function CartPage({ cart, user, onUpdateQty, onRemove, onPlaceOrder, onNavigate, voiceStatus, echoMessage, voiceAddress, triggerCheckout, onCheckoutClose }) {
  // Checkout open/close
  const [checkoutOpen, setCheckoutOpen] = useState(false)

  // Checkout step: 'location_choice' | 'building_details' | 'address_confirm' | 'payment' | 'order_confirm'
  const [checkoutStep, setCheckoutStep] = useState('location_choice')

  // Address state
  const [streetAddress, setStreetAddress] = useState(voiceAddress || '')
  const [manualStreet, setManualStreet] = useState(voiceAddress || '')
  const [buildingDetails, setBuildingDetails] = useState('')
  const [fullAddress, setFullAddress] = useState('')

  // Payment
  const [paymentMethod, setPaymentMethod] = useState('cod')

  // Order result
  const [ordered, setOrdered] = useState(null)

  // Error / loading
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Refs
  const manualAddrRef = useRef(null)
  const buildingRef = useRef(null)

  // Checkout mic state
  const [checkoutListening, setCheckoutListening] = useState(false)
  const [checkoutMicTarget, setCheckoutMicTarget] = useState(null) // 'building' | 'manual' | 'confirm'
  const checkoutRecognitionRef = useRef(null)

  // Open checkout when App.jsx signals via triggerCheckout prop
  useEffect(() => {
    if (triggerCheckout && triggerCheckout > 0) {
      openCheckout()
    }
  }, [triggerCheckout])

  // Auto-fill address from voice prop
  if (voiceAddress && voiceAddress !== manualStreet) setManualStreet(voiceAddress)

  // Totals
  const total    = cart.reduce((s, i) => s + ((i.product?.price) || 0) * i.quantity, 0)
  const count    = cart.reduce((s, i) => s + i.quantity, 0)
  const subtotal = cart.reduce((s, i) => s + ((i.product?.original_price || i.product?.price) || 0) * i.quantity, 0)
  const discount = subtotal - total

  // ── Voice helper ───────────────────────────────────────────────
  function speak(text, onEnd) {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel()
      const utt = new SpeechSynthesisUtterance(text)
      if (onEnd) {
        utt.onend = onEnd
        utt.onerror = onEnd
      }
      window.speechSynthesis.speak(utt)
    } else if (onEnd) {
      onEnd()
    }
  }

  // ── Checkout mic ───────────────────────────────────────────────
  function stopCheckoutMic() {
    if (checkoutRecognitionRef.current) {
      checkoutRecognitionRef.current.stop()
      checkoutRecognitionRef.current = null
    }
    setCheckoutListening(false)
    setCheckoutMicTarget(null)
  }

  function startCheckoutMic(target) {
    // If already listening for this target, stop it (toggle off)
    if (checkoutListening && checkoutMicTarget === target) {
      stopCheckoutMic()
      return
    }
    // Stop any existing session
    stopCheckoutMic()

    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      setError('Voice recognition is not supported in your browser. Please use Chrome or Edge.')
      return
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-IN'
    recognition.continuous = false
    recognition.interimResults = false

    recognition.onstart = () => {
      setCheckoutListening(true)
      setCheckoutMicTarget(target)
    }

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript.trim()
      if (!transcript) return

      if (target === 'location_choice') {
        const lower = transcript.toLowerCase()
        if (/\b(gps|location|current|detect|automatic)\b/.test(lower)) {
          handleGPS()
        } else if (/\b(manual|manually|type|enter|address)\b/.test(lower)) {
          setError('')
          setStreetAddress('')
          setCheckoutStep('manual_address')
          speak(
            'Please type or say your street address.',
            () => { setTimeout(() => startCheckoutMic('manual'), 300) }
          )
        }
      } else if (target === 'building') {
        setBuildingDetails(prev => prev ? prev + ' ' + transcript : transcript)
      } else if (target === 'manual') {
        setManualStreet(prev => prev ? prev + ' ' + transcript : transcript)
      } else if (target === 'confirm') {
        const lower = transcript.toLowerCase()
        if (/\b(yes|correct|right|ok|okay|confirm|yep|yeah)\b/.test(lower)) {
          handleAddressConfirm()
        } else if (/\b(no|nope|wrong|change|edit|back)\b/.test(lower)) {
          setError('')
          setCheckoutStep('building_details')
          speak(
            'Please edit your building details.',
            () => { setTimeout(() => startCheckoutMic('building'), 300) }
          )
        }
      }

      setCheckoutListening(false)
      setCheckoutMicTarget(null)
      checkoutRecognitionRef.current = null
    }

    recognition.onerror = () => {
      setCheckoutListening(false)
      setCheckoutMicTarget(null)
      checkoutRecognitionRef.current = null
    }

    recognition.onend = () => {
      setCheckoutListening(false)
      setCheckoutMicTarget(null)
      checkoutRecognitionRef.current = null
    }

    checkoutRecognitionRef.current = recognition
    recognition.start()
  }

  // Clean up mic on unmount or checkout close
  useEffect(() => {
    return () => stopCheckoutMic()
  }, [])

  // ── Open checkout ──────────────────────────────────────────────
  function openCheckout() {
    stopCheckoutMic()
    setCheckoutStep('location_choice')
    setStreetAddress('')
    setManualStreet(voiceAddress || '')
    setBuildingDetails('')
    setFullAddress('')
    setPaymentMethod('cod')
    setOrdered(null)
    setError('')
    setCheckoutOpen(true)
    speak(
      'Would you like to use your current GPS location or enter your address manually?',
      () => { setTimeout(() => startCheckoutMic('location_choice'), 300) }
    )
  }

  // ── GPS flow ───────────────────────────────────────────────────
  async function handleGPS() {
    if (!navigator.geolocation) {
      setError('GPS not supported on this device.')
      return
    }
    setError('')
    setLoading(true)
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords
        try {
          const response = await fetch('/api/checkout/geocode', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept-Language': 'en-IN,en;q=0.9' },
            body: JSON.stringify({ latitude, longitude })
          })
          if (!response.ok) {
            const err = await response.json()
            throw new Error(err.detail || 'Failed to convert location')
          }
          const geocoded = await response.json()
          const addr = geocoded.address || `${geocoded.city}, ${geocoded.state} ${geocoded.postal_code}`.trim()
          setStreetAddress(addr)
          setCheckoutStep('building_details')
          speak(
            `Your GPS location is ${addr}. Please tell your building name, flat number, and any nearby landmark.`,
            () => { setTimeout(() => startCheckoutMic('building'), 300) }
          )
        } catch (err) {
          setError(`Location error: ${err.message || 'Could not convert GPS coordinates'}`)
        } finally {
          setLoading(false)
        }
      },
      () => {
        setLoading(false)
        setError('Could not access your location. Please enter your address manually.')
      }
    )
  }

  // ── Manual address → building details ─────────────────────────
  function handleManualNext() {
    const addr = manualStreet.trim()
    if (!addr || addr.length < 5) {
      setError('Please enter your street address.')
      manualAddrRef.current?.focus()
      return
    }
    setError('')
    setStreetAddress(addr)
    setCheckoutStep('building_details')
    speak(
      `Got it. Please tell your building name, flat number, and any nearby landmark.`,
      () => { setTimeout(() => startCheckoutMic('building'), 300) }
    )
  }

  // ── Building details → address confirm ────────────────────────
  function handleBuildingNext() {
    const bld = buildingDetails.trim()
    if (!bld || bld.length < 3) {
      setError('Please enter your building name, flat number, or landmark.')
      buildingRef.current?.focus()
      return
    }
    setError('')
    const combined = `${streetAddress} — ${bld}`
    setFullAddress(combined)
    setCheckoutStep('address_confirm')
    speak(
      `Your delivery address is: ${combined}. Is this correct?`,
      () => { setTimeout(() => startCheckoutMic('confirm'), 300) }
    )
  }

  // ── Address confirmed → payment ────────────────────────────────
  function handleAddressConfirm() {
    setError('')
    setCheckoutStep('payment')
    speak('Please choose your payment method. Cash on delivery is selected by default.')
  }

  // ── Payment → order confirm ────────────────────────────────────
  function handlePaymentNext() {
    setCheckoutStep('order_confirm')
    const label = paymentMethod === 'cod' ? 'Cash on Delivery' : 'UPI'
    speak(`You have selected ${label}. Please review your order and tap Place Order.`)
  }

  // ── Place order ────────────────────────────────────────────────
  async function handlePlaceOrder() {
    setError('')
    setLoading(true)
    try {
      const result = await onPlaceOrder(fullAddress, paymentMethod)
      setOrdered(result)
      speak(`Order placed successfully! Your order number is ${result.order_number}.`)
      onCheckoutClose && onCheckoutClose()
    } catch (err) {
      setError(err.message || 'Failed to place order. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ── Back navigation ────────────────────────────────────────────
  function handleBack() {
    setError('')
    switch (checkoutStep) {
      case 'manual_address':   setCheckoutStep('location_choice'); speak('Would you like to use your current GPS location or enter your address manually?', () => { setTimeout(() => startCheckoutMic('location_choice'), 300) }); break
      case 'building_details': setCheckoutStep('location_choice'); speak('Would you like to use your current GPS location or enter your address manually?', () => { setTimeout(() => startCheckoutMic('location_choice'), 300) }); break
      case 'address_confirm':  setCheckoutStep('building_details'); speak('Please tell your building name, flat number, and any nearby landmark.', () => { setTimeout(() => startCheckoutMic('building'), 300) }); break
      case 'payment':          setCheckoutStep('address_confirm'); speak('Is this your delivery address?', () => { setTimeout(() => startCheckoutMic('confirm'), 300) }); break
      case 'order_confirm':    setCheckoutStep('payment'); speak('Please choose your payment method.', () => { setTimeout(() => startCheckoutMic('confirm'), 300) }); break
      default: break
    }
  }

  // ── Step index helper ──────────────────────────────────────────
  // manual_address is a sub-step of location_choice (index 0)
  const STEPS = ['location_choice', 'building_details', 'address_confirm', 'payment', 'order_confirm']
  const STEP_LABELS = ['Location', 'Building', 'Confirm', 'Payment', 'Order']
  const stepIndex = checkoutStep === 'manual_address' ? 0 : STEPS.indexOf(checkoutStep)

  // ══════════════════════════════════════════════════════════════
  //  ORDER SUCCESS SCREEN (after order placed)
  // ══════════════════════════════════════════════════════════════
  if (ordered) {
    return (
      <div className="cart-page-flipkart">
        <div className="container">
          <div className="order-success-card">
            <div className="success-icon-wrapper">
              <CheckCircle size={64} fill="currentColor" />
            </div>
            <h1>Order Placed Successfully!</h1>
            <p className="order-number">Order ID: {ordered.order_number}</p>
            <p>Your order has been confirmed and will be delivered soon.</p>
            <div className="success-actions">
              <button className="btn-primary" onClick={() => onNavigate('profile')}>
                <Package size={16} /> View Orders
              </button>
              <button className="btn-secondary" onClick={() => onNavigate('home')}>
                <ShoppingBag size={16} /> Continue Shopping
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ══════════════════════════════════════════════════════════════
  //  FULL-SCREEN CHECKOUT
  // ══════════════════════════════════════════════════════════════
  if (checkoutOpen) {
    return (
      <div className="checkout-fullpage">
        {/* ── Progress bar ── */}
        <div className="checkout-progress-bar">
          <div className="checkout-progress-inner">
            {STEPS.map((s, i) => (
              <div
                key={s}
                className={
                  'checkout-progress-step ' +
                  (i < stepIndex ? 'checkout-step-done' : i === stepIndex ? 'checkout-step-active' : '')
                }
              >
                <div className="checkout-progress-bubble">{i < stepIndex ? <CheckCircle size={14} /> : i + 1}</div>
                <span className="checkout-progress-label">{STEP_LABELS[i]}</span>
                {i < STEPS.length - 1 && <div className={`checkout-progress-line ${i < stepIndex ? 'done' : ''}`} />}
              </div>
            ))}
          </div>
          <div className="checkout-progress-text">Step {stepIndex + 1} of {STEPS.length}</div>
        </div>

        {/* ── Step content ── */}
        <div className="checkout-step-content">

          {/* Back button (not on location_choice step) */}
          {checkoutStep !== 'location_choice' && !loading && (
            <button className="checkout-back-btn" onClick={handleBack}>
              <ArrowLeft size={16} /> Back
            </button>
          )}

          {error && <p className="form-error checkout-error" role="alert">{error}</p>}

          {/* ─────────────── Step 1: Location Choice ─────────────── */}
          {checkoutStep === 'location_choice' && (
            <div className="checkout-step-panel">
              <h2 className="checkout-step-heading">Choose Your Location</h2>
              <p className="checkout-step-subtext">How would you like to set your delivery address?</p>
              <div className="location-choice-row">
                <button
                  className="location-choice-btn"
                  onClick={handleGPS}
                  disabled={loading}
                >
                  <span className="location-choice-icon">📍</span>
                  <strong>{loading ? 'Getting location…' : 'Use GPS'}</strong>
                  <small>Automatically detect your current location</small>
                </button>
                <button
                  className="location-choice-btn"
                  onClick={() => {
                    setError('')
                    setStreetAddress('')
                    setCheckoutStep('manual_address')
                    speak(
                      'Please type or say your street address.',
                      () => { setTimeout(() => startCheckoutMic('manual'), 300) }
                    )
                  }}
                  disabled={loading}
                >
                  <span className="location-choice-icon">✏️</span>
                  <strong>Enter Manually</strong>
                  <small>Type or speak your delivery address</small>
                </button>
              </div>

              {/* Mic for Step 1 — listens for "GPS" or "manual" */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '16px', gap: '8px' }}>
                <button
                  className={`checkout-mic-btn${checkoutListening && checkoutMicTarget === 'location_choice' ? ' listening' : ''}`}
                  onClick={() => startCheckoutMic('location_choice')}
                  title="Say 'GPS' or 'manual'"
                >
                  {checkoutListening && checkoutMicTarget === 'location_choice' ? <MicOff size={20} /> : <Mic size={20} />}
                </button>
                <small style={{ color: '#64748b', fontSize: '12px' }}>
                  {checkoutListening && checkoutMicTarget === 'location_choice' ? 'Listening… say "GPS" or "manual"' : 'Tap mic and say "GPS" or "manual"'}
                </small>
              </div>

              <button
                className="checkout-cancel-btn"
                onClick={() => { stopCheckoutMic(); setCheckoutOpen(false); onCheckoutClose && onCheckoutClose() }}
              >
                ← Back to Cart
              </button>
            </div>
          )}

          {/* ─────────────── Step 1b: Manual Address Entry ────────── */}
          {checkoutStep === 'manual_address' && (
            <div className="checkout-step-panel">
              <h2 className="checkout-step-heading">Enter Your Street Address</h2>
              <p className="checkout-step-subtext">Type your house number, street, city, state, and postal code.</p>
              <div className="form-group">
                <label htmlFor="manual-street">
                  <MapPin size={14} /> Street Address
                </label>
                <div className="checkout-input-row">
                  <textarea
                    id="manual-street"
                    ref={manualAddrRef}
                    value={manualStreet}
                    onChange={e => setManualStreet(e.target.value)}
                    placeholder="e.g. 123, MG Road, Bengaluru, Karnataka 560001"
                    rows={4}
                    className={voiceAddress ? 'voice-filled' : ''}
                  />
                  <button
                    type="button"
                    className={`checkout-mic-btn${checkoutListening && checkoutMicTarget === 'manual' ? ' listening' : ''}`}
                    onClick={() => startCheckoutMic('manual')}
                    aria-label={checkoutListening && checkoutMicTarget === 'manual' ? 'Stop listening' : 'Speak your address'}
                    title={checkoutListening && checkoutMicTarget === 'manual' ? 'Tap to stop' : 'Tap to speak'}
                  >
                    {checkoutListening && checkoutMicTarget === 'manual' ? <MicOff size={18} /> : <Mic size={18} />}
                  </button>
                </div>
                {voiceAddress && <span className="voice-badge"><Mic size={11} /> Filled by voice</span>}
                <span className={`checkout-mic-hint${checkoutListening && checkoutMicTarget === 'manual' ? ' active' : ''}`}>
                  <Mic size={11} />
                  {checkoutListening && checkoutMicTarget === 'manual' ? 'Listening… speak your address' : 'Tap mic to speak your address'}
                </span>
              </div>
              <button className="btn-primary full checkout-next-btn" onClick={handleManualNext}>
                Continue <ArrowRight size={16} />
              </button>
            </div>
          )}

          {/* ─────────────── Step 2: Building Details ─────────────── */}
          {checkoutStep === 'building_details' && (
            <div className="checkout-step-panel">
              <h2 className="checkout-step-heading">Building &amp; Flat Details</h2>
              {streetAddress && (
                <div className="checkout-detected-address">
                  <MapPin size={14} />
                  <span>{streetAddress}</span>
                </div>
              )}
              <p className="checkout-step-subtext">
                Please add your building name, flat number, and a nearby landmark so the delivery person can find you.
              </p>
              <div className="form-group">
                <label htmlFor="building-details">
                  Building / Flat / Landmark
                </label>
                <div className="checkout-input-row">
                  <textarea
                    id="building-details"
                    ref={buildingRef}
                    value={buildingDetails}
                    onChange={e => setBuildingDetails(e.target.value)}
                    placeholder="e.g. Sunshine Apartments, Flat 302, Near Big Bazaar"
                    rows={3}
                  />
                  <button
                    type="button"
                    className={`checkout-mic-btn${checkoutListening && checkoutMicTarget === 'building' ? ' listening' : ''}`}
                    onClick={() => startCheckoutMic('building')}
                    aria-label={checkoutListening && checkoutMicTarget === 'building' ? 'Stop listening' : 'Speak building details'}
                    title={checkoutListening && checkoutMicTarget === 'building' ? 'Tap to stop' : 'Tap to speak'}
                  >
                    {checkoutListening && checkoutMicTarget === 'building' ? <MicOff size={18} /> : <Mic size={18} />}
                  </button>
                </div>
                <span className={`checkout-mic-hint${checkoutListening && checkoutMicTarget === 'building' ? ' active' : ''}`}>
                  <Mic size={11} />
                  {checkoutListening && checkoutMicTarget === 'building' ? 'Listening… speak your building details' : 'Tap mic to speak'}
                </span>
              </div>
              <button className="btn-primary full checkout-next-btn" onClick={handleBuildingNext}>
                Continue <ArrowRight size={16} />
              </button>
            </div>
          )}

          {/* ─────────────── Step 3: Address Confirm ──────────────── */}
          {checkoutStep === 'address_confirm' && (
            <div className="checkout-step-panel">
              <h2 className="checkout-step-heading">Confirm Delivery Address</h2>
              <p className="checkout-step-subtext">Is this where you want your order delivered?</p>
              <div className="checkout-address-box">
                <MapPin size={18} />
                <p>{fullAddress}</p>
              </div>
              <div className="checkout-confirm-actions">
                <button className="btn-primary checkout-next-btn" onClick={handleAddressConfirm}>
                  <CheckCircle size={16} /> Yes, this is correct
                </button>
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setError('')
                    setCheckoutStep('building_details')
                    speak(
                      'Please edit your building details.',
                      () => { setTimeout(() => startCheckoutMic('building'), 300) }
                    )
                  }}
                >
                  ✏️ Edit Address
                </button>
                <button
                  type="button"
                  className={`checkout-mic-btn${checkoutListening && checkoutMicTarget === 'confirm' ? ' listening' : ''}`}
                  onClick={() => startCheckoutMic('confirm')}
                  aria-label={checkoutListening && checkoutMicTarget === 'confirm' ? 'Stop listening' : 'Say yes or no'}
                  title={checkoutListening && checkoutMicTarget === 'confirm' ? 'Tap to stop' : 'Say "yes" to confirm or "no" to edit'}
                  style={{ alignSelf: 'center' }}
                >
                  {checkoutListening && checkoutMicTarget === 'confirm' ? <MicOff size={18} /> : <Mic size={18} />}
                </button>
                <span className={`checkout-mic-hint${checkoutListening && checkoutMicTarget === 'confirm' ? ' active' : ''}`} style={{ alignSelf: 'center', textAlign: 'center' }}>
                  {checkoutListening && checkoutMicTarget === 'confirm' ? 'Listening… say "yes" to confirm or "no" to edit' : 'Or tap mic and say "yes" / "no"'}
                </span>
              </div>
            </div>
          )}

          {/* ─────────────── Step 4: Payment ──────────────────────── */}
          {checkoutStep === 'payment' && (
            <div className="checkout-step-panel">
              <h2 className="checkout-step-heading">Payment Method</h2>
              <p className="checkout-step-subtext">Select how you would like to pay for your order.</p>
              <div className="payment-options checkout-payment-options">
                <label className={`payment-option ${paymentMethod === 'cod' ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="checkout-payment"
                    value="cod"
                    checked={paymentMethod === 'cod'}
                    onChange={e => setPaymentMethod(e.target.value)}
                  />
                  <span>
                    <strong>💵 Cash on Delivery</strong>
                    <small>Pay when your order arrives — no payment needed now</small>
                  </span>
                </label>
                <label className={`payment-option ${paymentMethod === 'upi' ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="checkout-payment"
                    value="upi"
                    checked={paymentMethod === 'upi'}
                    onChange={e => setPaymentMethod(e.target.value)}
                  />
                  <span>
                    <strong>📲 UPI</strong>
                    <small>Pay instantly via any UPI app</small>
                  </span>
                </label>
              </div>
              <button className="btn-primary full checkout-next-btn" onClick={handlePaymentNext}>
                Continue <ArrowRight size={16} />
              </button>
            </div>
          )}

          {/* ─────────────── Step 5: Order Confirm ────────────────── */}
          {checkoutStep === 'order_confirm' && (
            <div className="checkout-step-panel">
              <h2 className="checkout-step-heading">Review &amp; Place Order</h2>
              <p className="checkout-step-subtext">Check your order details before placing.</p>

              <div className="checkout-order-summary">
                <div className="checkout-summary-row">
                  <span className="checkout-summary-label">Deliver to</span>
                  <span className="checkout-summary-value">{fullAddress}</span>
                </div>
                <div className="checkout-summary-row">
                  <span className="checkout-summary-label">Payment</span>
                  <span className="checkout-summary-value">
                    {paymentMethod === 'cod' ? '💵 Cash on Delivery' : '📲 UPI'}
                  </span>
                </div>
                <div className="checkout-summary-row">
                  <span className="checkout-summary-label">Items</span>
                  <span className="checkout-summary-value">{count} {count === 1 ? 'item' : 'items'}</span>
                </div>
                <div className="checkout-summary-row checkout-summary-total">
                  <span className="checkout-summary-label">Total</span>
                  <span className="checkout-summary-value">₹{total.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {error && <p className="form-error" role="alert">{error}</p>}

              <button
                className="btn-primary full checkout-place-btn"
                onClick={handlePlaceOrder}
                disabled={loading}
              >
                {loading ? 'Placing Order…' : `Place Order — ₹${total.toLocaleString('en-IN')}`}
              </button>
            </div>
          )}

        </div>
      </div>
    )
  }

  // ══════════════════════════════════════════════════════════════
  //  NORMAL CART PAGE
  // ══════════════════════════════════════════════════════════════
  return (
    <div className="cart-page-flipkart">
      {/* Breadcrumb */}
      <div className="breadcrumb-bar">
        <div className="container">
          <button className="breadcrumb-link" onClick={() => onNavigate('home')}>
            Home
          </button>
          <span>/</span>
          <span className="breadcrumb-current">Cart</span>
        </div>
      </div>

      <div className="container">
        <div className="cart-page-header">
          <h1>Shopping Cart</h1>
          <p>{count} {count === 1 ? 'item' : 'items'} in your cart</p>
        </div>

        {cart.length === 0 ? (
          <div className="empty-cart-state">
            <ShoppingBag size={80} />
            <h2>Your cart is empty</h2>
            <p>Add items to your cart to proceed with checkout</p>
            <button className="btn-primary" onClick={() => onNavigate('home')}>
              Continue Shopping <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          <div className="cart-layout">
            {/* Cart Items */}
            <section className="cart-items-section">
              <div className="section-title">Cart Items ({count})</div>
              {cart.map(({ product, quantity }) => (
                product ? (
                <div className="cart-item-flipkart" key={product.id}>
                  <div className="cart-item-image">
                    <img src={product.image} alt={product.name} />
                  </div>
                  <div className="cart-item-details">
                    <p className="cart-item-brand">{product.brand}</p>
                    <h3 className="cart-item-name">{product.name}</h3>
                    <div className="cart-item-price">
                      <span className="current-price">₹{product.price?.toLocaleString('en-IN')}</span>
                      {product.original_price && product.original_price > product.price && (
                        <>
                          <span className="original-price">₹{product.original_price?.toLocaleString('en-IN')}</span>
                          <span className="discount">
                            {Math.round(((product.original_price - product.price) / product.original_price) * 100)}% off
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="cart-item-actions">
                    <div className="qty-control">
                      <button className="qty-btn" onClick={() => onUpdateQty(product.id, -1)} disabled={quantity <= 1}>
                        <Minus size={14} />
                      </button>
                      <span className="qty-value">{quantity}</span>
                      <button className="qty-btn" onClick={() => onUpdateQty(product.id, 1)}>
                        <Plus size={14} />
                      </button>
                    </div>
                    <div className="item-subtotal">₹{(product.price * quantity).toLocaleString('en-IN')}</div>
                    <button className="remove-btn" onClick={() => onRemove(product.id)}>
                      <Trash2 size={16} /> Remove
                    </button>
                  </div>
                </div>
                ) : (
                  <div className="cart-item-flipkart" key={`empty-${Math.random()}`}>
                    <p>Loading product details...</p>
                  </div>
                )
              ))}
            </section>

            {/* Price Details Sidebar */}
            <aside className="price-details-sidebar">
              <div className="price-details-card">
                <h2>Price Details</h2>
                <div className="price-row">
                  <span>Price ({count} {count === 1 ? 'item' : 'items'})</span>
                  <span>₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
                <div className="price-row">
                  <span>Discount</span>
                  <span className="discount-text">− ₹{discount.toLocaleString('en-IN')}</span>
                </div>
                <div className="price-row">
                  <span>Delivery Charges</span>
                  <span className="free-text">FREE</span>
                </div>
                <div className="price-divider" />
                <div className="price-total">
                  <strong>Total Amount</strong>
                  <strong>₹{total.toLocaleString('en-IN')}</strong>
                </div>
                <p className="savings-text">You will save ₹{discount.toLocaleString('en-IN')} on this order</p>
              </div>

              {/* Voice hint */}
              {voiceStatus === 'live' && (
                <div className="voice-hint-bar" aria-live="polite">
                  <Mic size={14} />
                  <span>{echoMessage || 'Say your delivery address — Echo will fill it in.'}</span>
                </div>
              )}

              {!user ? (
                <div className="checkout-login-card">
                  <p>Please sign in to place your order.</p>
                  <button className="btn-primary full" onClick={() => onNavigate('login')}>
                    Sign in to Checkout <ArrowRight size={16} />
                  </button>
                </div>
              ) : (
                <button className="btn-primary full checkout-open-btn" onClick={openCheckout}>
                  Proceed to Checkout <ArrowRight size={16} />
                </button>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
