import { ArrowLeft, Package, ShoppingBag, Volume2 } from 'lucide-react'
import { useEffect, useRef } from 'react'

export default function OrdersPage({ orders = [], loading, onNavigate }) {
  const announcedRef = useRef(false)

  // Issue 5: Voice announcement on page load
  useEffect(() => {
    if (!announcedRef.current && orders.length > 0 && typeof window !== 'undefined') {
      announcedRef.current = true
      
      // Announce orders using text-to-speech
      const ordersText = orders.length === 1
        ? `You have 1 order. ${orders[0].order_number} placed on ${formatDate(orders[0].created_at)}. Status: ${orders[0].status || 'Order placed'}.`
        : `You have ${orders.length} orders. ` + orders.map((o, i) => 
            `Order ${i + 1}: ${o.order_number} placed on ${formatDate(o.created_at)}. Status: ${o.status || 'Order placed'}.`
          ).join(' ')
      
      speakText(ordersText)
    }
  }, [orders])

  function formatDate(dateString) {
    if (!dateString) return 'recently'
    try {
      return new Date(dateString).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    } catch {
      return 'recently'
    }
  }

  function speakText(text) {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = 0.95
      utterance.pitch = 1
      utterance.volume = 1
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(utterance)
    }
  }

  function handleSpeak() {
    if (orders.length === 0) {
      speakText("You have no orders yet.")
      return
    }

    const ordersText = orders.length === 1
      ? `You have 1 order. ${orders[0].order_number} placed on ${formatDate(orders[0].created_at)}. Status: ${orders[0].status || 'Order placed'}.`
      : `You have ${orders.length} orders. ` + orders.map((o, i) => 
          `Order ${i + 1}: ${o.order_number} placed on ${formatDate(o.created_at)}. Status: ${o.status || 'Order placed'}.`
        ).join(' ')
    
    speakText(ordersText)
  }

  return (
    <main className="orders-page" id="top">
      {/* Header Section */}
      <div className="orders-header">
        <button className="orders-back-btn" onClick={() => onNavigate('home')} aria-label="Back to home">
          <ArrowLeft size={20} />
          <span>Back</span>
        </button>
        <div className="orders-title-section">
          <p className="orders-kicker">Your account</p>
          <h1 className="orders-title">Order history</h1>
          <p className="orders-subtitle">Review your purchases and track what happens next.</p>
        </div>
        <button 
          className="orders-speak-btn" 
          onClick={handleSpeak}
          aria-label="Listen to your orders"
          title="Listen to your orders"
        >
          <Volume2 size={20} />
          <span>Listen</span>
        </button>
      </div>

      {/* Content Section */}
      <div className="orders-content">
        {loading ? (
          <div className="orders-loading" aria-live="polite" aria-busy="true">
            <div className="spinner"></div>
            <p>Loading your orders...</p>
          </div>
        ) : orders.length > 0 ? (
          <div className="orders-list">
            {orders.map((order, index) => (
              <article 
                className="order-item" 
                key={order.order_number || order.id || index}
                role="article"
              >
                <div className="order-item-header">
                  <div className="order-item-icon">
                    <Package size={24} aria-hidden="true" />
                  </div>
                  <div className="order-item-info">
                    <h2 className="order-item-id">{order.order_number}</h2>
                    <p className="order-item-date">
                      {order.created_at ? formatDate(order.created_at) : 'Recent order'}
                    </p>
                  </div>
                </div>

                <div className="order-item-details">
                  <div className="order-item-status">
                    <span className="order-status-badge">
                      {order.status || 'Order placed'}
                    </span>
                  </div>
                  <div className="order-item-amount">
                    <span className="order-amount-label">Total:</span>
                    <span className="order-amount-value">
                      ₹{Number(order.total || order.total_amount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="orders-empty">
            <div className="empty-icon">
              <Package size={48} aria-hidden="true" />
            </div>
            <h2>No orders yet</h2>
            <p>Your completed purchases will appear here.</p>
            <button 
              className="orders-shop-btn" 
              onClick={() => onNavigate('home')}
            >
              <ShoppingBag size={18} />
              <span>Start shopping</span>
            </button>
          </div>
        )}
      </div>
    </main>
  )
}