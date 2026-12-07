import { useRef, useState } from 'react'
import { ArrowRight, CheckCircle, MapPin, Mic, Minus, Package, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import '../CartPage.css'

/**
 * CartPage — Flipkart Style Cart + Checkout
 * Props: cart, user, onUpdateQty, onRemove, onPlaceOrder, onNavigate, voiceStatus, echoMessage, voiceAddress
 */
export default function CartPage({ cart, user, onUpdateQty, onRemove, onPlaceOrder, onNavigate, voiceStatus, echoMessage, voiceAddress }) {
  const [address,  setAddress]  = useState(voiceAddress || '')
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)
  const [ordered,  setOrdered]  = useState(null)
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [reviewing, setReviewing] = useState(false)
  const [checkoutStep, setCheckoutStep] = useState('form')  // 'form', 'gps_permission', 'payment', 'review'
  const addrRef = useRef(null)

  // Auto-fill address from voice
  if (voiceAddress && voiceAddress !== address) setAddress(voiceAddress)

  const total = cart.reduce((s, i) => s + ((i.product?.price) || 0) * i.quantity, 0)
  const count = cart.reduce((s, i) => s + i.quantity, 0)
  const subtotal = cart.reduce((s, i) => s + ((i.product?.original_price || i.product?.price) || 0) * i.quantity, 0)
  const discount = subtotal - total

  async function handleOrder(e) {
    e.preventDefault()
    setError('')
    if (!address.trim() || address.trim().length < 10) {
      setError('Please enter a complete delivery address.')
      addrRef.current?.focus()
      return
    }
    setLoading(true)
    try {
      setReviewing(true)
      return
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function confirmOrder() {
    setError('')
    setLoading(true)
    try {
      const result = await onPlaceOrder(address.trim(), paymentMethod)
      setOrdered(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  /* ── Order success screen ── */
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

            {/* Price Details */}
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

              {/* Checkout Form */}
              {!user ? (
                <div className="checkout-login-card">
                  <p>Please sign in to place your order.</p>
                  <button className="btn-primary full" onClick={() => onNavigate('login')}>
                    Sign in to Checkout <ArrowRight size={16} />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleOrder} className="checkout-form">
                  <h2>Delivery Details</h2>
                  
                  {/* GPS Permission Step */}
                  <div className="form-group">
                    <label>
                      <MapPin size={14} /> Location Permission
                    </label>
                    <p style={{fontSize: '12px', color: 'var(--text-secondary)', margin: '0 0 8px 0'}}>
                      We can use your GPS location as delivery address for faster checkout.
                    </p>
                    <div style={{display: 'flex', gap: '8px'}}>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={async () => {
                          if (!navigator.geolocation) {
                            setError('GPS not supported on this device')
                            return
                          }
                          setLoading(true)
                          navigator.geolocation.getCurrentPosition(
                            async (position) => {
                              const { latitude, longitude } = position.coords
                              try {
                                // Convert coordinates to readable address
                                const response = await fetch('/api/checkout/geocode', {
                                  method: 'POST',
                                  headers: {
                                    'Content-Type': 'application/json',
                                    'Accept-Language': 'en-IN,en;q=0.9'
                                  },
                                  body: JSON.stringify({latitude, longitude})
                                })
                                
                                if (!response.ok) {
                                  const errorData = await response.json()
                                  throw new Error(errorData.detail || 'Failed to convert location')
                                }
                                
                                const geocoded = await response.json()
                                // Format: "Address, City, State Postal"
                                const readableAddress = geocoded.address || `${geocoded.city}, ${geocoded.state} ${geocoded.postal_code}`.trim()
                                setAddress(readableAddress)
                                setCheckoutStep('payment')
                              } catch (err) {
                                setError(`Location error: ${err.message || 'Could not convert GPS coordinates'}`)
                              } finally {
                                setLoading(false)
                              }
                            },
                            () => {
                              setLoading(false)
                              setError('Could not access your location. Please enter address manually.')
                            }
                          )
                        }}
                        disabled={loading}
                        style={{flex: 1}}
                      >
                        {loading ? 'Getting location...' : 'Use GPS'}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setCheckoutStep('form')}
                        style={{flex: 1}}
                      >
                        Enter Manually
                      </button>
                    </div>
                  </div>

                  {/* Address Input */}
                  <div className="form-group">
                    <label htmlFor="delivery-addr">
                      <MapPin size={14} /> Full Address
                    </label>
                    <textarea
                      id="delivery-addr"
                      ref={addrRef}
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      placeholder="House number, street, city, state, postal code"
                      rows={4}
                      required
                      className={voiceAddress ? 'voice-filled' : ''}
                    />
                    {voiceAddress && <span className="voice-badge"><Mic size={11} /> Filled by voice</span>}
                  </div>

                  {error && <p className="form-error" role="alert">{error}</p>}

                  {!reviewing ? (
                    <>
                      <div className="payment-options">
                        <h3>Payment Method</h3>
                        <label className={paymentMethod === 'cod' ? 'payment-option selected' : 'payment-option'}>
                          <input type="radio" name="payment" value="cod" checked={paymentMethod === 'cod'} onChange={e => setPaymentMethod(e.target.value)} />
                          <span><strong>Cash on Delivery</strong><small>Pay when your order arrives</small></span>
                        </label>
                        <label className={paymentMethod === 'upi' ? 'payment-option selected' : 'payment-option'}>
                          <input type="radio" name="payment" value="upi" checked={paymentMethod === 'upi'} onChange={e => setPaymentMethod(e.target.value)} />
                          <span><strong>UPI</strong><small>Pay instantly via UPI</small></span>
                        </label>
                        <label className={paymentMethod === 'card' ? 'payment-option selected' : 'payment-option'}>
                          <input type="radio" name="payment" value="card" checked={paymentMethod === 'card'} onChange={e => setPaymentMethod(e.target.value)} />
                          <span><strong>Credit/Debit Card</strong><small>Secure payment</small></span>
                        </label>
                      </div>
                      <button type="submit" className="btn-primary full" disabled={loading}>
                        {loading ? 'Processing…' : 'Review Order'}
                      </button>
                    </>
                  ) : (
                    <div className="order-review">
                      <h3><CheckCircle size={17} /> Review Your Order</h3>
                      <div className="review-item">
                        <strong>Deliver to:</strong>
                        <span>{address}</span>
                      </div>
                      <div className="review-item">
                        <strong>Payment:</strong>
                        <span>{paymentMethod === 'cod' ? 'Cash on Delivery' : paymentMethod === 'upi' ? 'UPI' : 'Card'}</span>
                      </div>
                      <div className="review-item">
                        <strong>Total:</strong>
                        <span>₹{total.toLocaleString('en-IN')}</span>
                      </div>
                      <button type="button" className="btn-primary full" onClick={confirmOrder} disabled={loading}>
                        {loading ? 'Placing Order…' : `Place Order — ₹${total.toLocaleString('en-IN')}`}
                      </button>
                      <button type="button" className="btn-secondary full" onClick={() => setReviewing(false)} disabled={loading}>
                        Edit Details
                      </button>
                    </div>
                  )}
                </form>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
