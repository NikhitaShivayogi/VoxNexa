import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle, MapPin, Mic, Minus, Package, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import '../CartPage.css'

/**
 * CartPage — Cart + Full-Screen 5-Step Checkout (display only)
 *
 * ALL voice handling lives in App.jsx: FLOWS.checkout, speakWithBrowser()
 * and the MAIN mic. This component only renders the current step and offers
 * click/type fallbacks that call back into the App.jsx flow.
 *
 * Props (flow state — owned by App.jsx):
 *   checkoutOpen, checkoutStep, streetAddress, buildingDetails, fullAddress,
 *   paymentMethod, ordered, placing, checkoutError
 * Props (callbacks — run the same flow steps in App.jsx):
 *   onOpenCheckout, onGPSChoice, onManualChoice, onManualNext, onBuildingNext,
 *   onConfirmYes, onConfirmNo, onPaymentSelect, onPlaceOrder, onStepBack,
 *   onCheckoutCancel, onCheckoutClose
 */
export default function CartPage({
  cart, user, onUpdateQty, onRemove, onNavigate,
  voiceStatus, echoMessage, listening,
  // unified checkout state (App.jsx)
  checkoutOpen, checkoutStep, streetAddress, buildingDetails, fullAddress,
  paymentMethod, ordered, placing, checkoutError,
  // callbacks into the App.jsx checkout flow
  onOpenCheckout, onGPSChoice, onManualChoice, onManualNext, onBuildingNext,
  onConfirmYes, onConfirmNo, onPaymentSelect, onPlaceOrder, onStepBack,
  onCheckoutCancel, onCheckoutClose,
}) {
  // Local input state for the click/type fallback only — the flow itself is in App.jsx
  const [manualStreet, setManualStreet] = useState(streetAddress || '')
  const [buildingInput, setBuildingInput] = useState(buildingDetails || '')
  const [chosenPayment, setChosenPayment] = useState('cod')

  // Keep local inputs in sync when App.jsx updates the flow state (e.g. via voice)
  useEffect(() => { setManualStreet(streetAddress || '') }, [streetAddress, checkoutStep])
  useEffect(() => { setBuildingInput(buildingDetails || '') }, [buildingDetails, checkoutStep])
  useEffect(() => { if (checkoutStep === 'payment_method') setChosenPayment(paymentMethod) }, [checkoutStep, paymentMethod])

  // Totals
  const total    = cart.reduce((s, i) => s + ((i.product?.price) || 0) * i.quantity, 0)
  const count    = cart.reduce((s, i) => s + i.quantity, 0)
  const subtotal = cart.reduce((s, i) => s + ((i.product?.original_price || i.product?.price) || 0) * i.quantity, 0)
  const discount = subtotal - total
  const loading  = !!placing

  // ── Step index helper ──────────────────────────────────────────
  // manual_address is a sub-step of gps_or_manual (index 0)
  const STEPS = ['gps_or_manual', 'building_details', 'address_confirm', 'payment_method', 'place_order']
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
  //  FULL-SCREEN CHECKOUT — visual only, voice is in App.jsx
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

        {/* ── Main mic listening indicator (voice is handled by App.jsx) ── */}
        {listening && (
          <div className="checkout-listening-indicator">
            <Mic size={16} />
            <span>Listening…</span>
          </div>
        )}

        {/* ── Step content ── */}
        <div className="checkout-step-content">

          {/* Back button (not on first step) */}
          {checkoutStep !== 'gps_or_manual' && !loading && (
            <button className="checkout-back-btn" onClick={onStepBack}>
              <ArrowLeft size={16} /> Back
            </button>
          )}

          {checkoutError && <p className="form-error checkout-error" role="alert">{checkoutError}</p>}

          {/* ─────────────── Step 1: GPS or Manual ─────────────── */}
          {checkoutStep === 'gps_or_manual' && (
            <div className="checkout-step-panel">
              <h2 className="checkout-step-heading">Choose Your Location</h2>
              <p className="checkout-step-subtext">How would you like to set your delivery address?</p>
              <div className="location-choice-row">
                <button
                  className="location-choice-btn"
                  onClick={onGPSChoice}
                  disabled={loading}
                >
                  <span className="location-choice-icon">📍</span>
                  <strong>{loading ? 'Getting location…' : 'Use GPS'}</strong>
                  <small>Automatically detect your current location</small>
                </button>
                <button
                  className="location-choice-btn"
                  onClick={onManualChoice}
                  disabled={loading}
                >
                  <span className="location-choice-icon">✏️</span>
                  <strong>Enter Manually</strong>
                  <small>Type or speak your delivery address</small>
                </button>
              </div>

              <span className="checkout-mic-hint" style={{ justifyContent: 'center' }}>
                <Mic size={11} />
                {listening ? 'Listening… say "GPS" or "manual"' : voiceStatus === 'speaking' ? 'Echo is speaking…' : 'Say "GPS" or "manual"'}
              </span>

              <button
                className="checkout-cancel-btn"
                onClick={onCheckoutCancel}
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
                    value={manualStreet}
                    onChange={e => setManualStreet(e.target.value)}
                    placeholder="e.g. 123, MG Road, Bengaluru, Karnataka 560001"
                    rows={4}
                  />
                </div>
                <span className="checkout-mic-hint">
                  <Mic size={11} />
                  {listening ? 'Listening… or type it above and press Continue' : 'Speak your address, or type it above'}
                </span>
              </div>
              <button className="btn-primary full checkout-next-btn" onClick={() => onManualNext(manualStreet)}>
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
                    value={buildingInput}
                    onChange={e => setBuildingInput(e.target.value)}
                    placeholder="e.g. Sunshine Apartments, Flat 302, Near Big Bazaar"
                    rows={3}
                  />
                </div>
                <span className="checkout-mic-hint">
                  <Mic size={11} />
                  {listening ? 'Listening… speak your building details' : 'Speak your building details, or type them above'}
                </span>
              </div>
              <button className="btn-primary full checkout-next-btn" onClick={() => onBuildingNext(buildingInput)}>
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
                <button className="btn-primary checkout-next-btn" onClick={onConfirmYes}>
                  <CheckCircle size={16} /> Yes, this is correct
                </button>
                <button className="btn-secondary" onClick={onConfirmNo}>
                  ✏️ Edit Address
                </button>
                <span className="checkout-mic-hint" style={{ alignSelf: 'center', textAlign: 'center' }}>
                  {listening ? 'Listening… say "yes" or "no"' : 'Say "yes" or "no"'}
                </span>
              </div>
            </div>
          )}

          {/* ─────────────── Step 4: Payment ──────────────────────── */}
          {checkoutStep === 'payment_method' && (
            <div className="checkout-step-panel">
              <h2 className="checkout-step-heading">Payment Method</h2>
              <p className="checkout-step-subtext">Select how you would like to pay for your order.</p>
              <div className="payment-options checkout-payment-options">
                <label className={`payment-option ${chosenPayment === 'cod' ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="checkout-payment"
                    value="cod"
                    checked={chosenPayment === 'cod'}
                    onChange={() => setChosenPayment('cod')}
                  />
                  <span>
                    <strong>💵 Cash on Delivery</strong>
                    <small>Pay when your order arrives — no payment needed now</small>
                  </span>
                </label>
                <label className={`payment-option ${chosenPayment === 'upi' ? 'selected' : ''}`}>
                  <input
                    type="radio"
                    name="checkout-payment"
                    value="upi"
                    checked={chosenPayment === 'upi'}
                    onChange={() => setChosenPayment('upi')}
                  />
                  <span>
                    <strong>📲 UPI</strong>
                    <small>Pay instantly via any UPI app</small>
                  </span>
                </label>
              </div>
              <button className="btn-primary full checkout-next-btn" onClick={() => onPaymentSelect(chosenPayment)}>
                Continue <ArrowRight size={16} />
              </button>
              <span className="checkout-mic-hint" style={{ marginTop: '8px', justifyContent: 'center' }}>
                {listening ? 'Listening… say "cash", "UPI", or "continue"' : 'Say "cash", "UPI", or "continue"'}
              </span>
            </div>
          )}

          {/* ─────────────── Step 5: Order Confirm ────────────────── */}
          {checkoutStep === 'place_order' && (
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

              {checkoutError && <p className="form-error" role="alert">{checkoutError}</p>}

              <button
                className="btn-primary full checkout-place-btn"
                onClick={onPlaceOrder}
                disabled={loading}
              >
                {loading ? 'Placing Order…' : `Place Order — ₹${total.toLocaleString('en-IN')}`}
              </button>
              <span className="checkout-mic-hint" style={{ marginTop: '8px', justifyContent: 'center' }}>
                {listening ? 'Listening… say "confirm" to place your order' : 'Say "confirm" or "cancel"'}
              </span>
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
                  <span>{echoMessage || 'Say "checkout" — Echo will guide you through the steps.'}</span>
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
                <button className="btn-primary full checkout-open-btn" onClick={onOpenCheckout}>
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
