import { ArrowLeft, Package, ShoppingBag, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import './OrdersPage.css'

export default function OrdersPage({ orders = [], loading, onNavigate }) {
  const [expandedOrders, setExpandedOrders] = useState({})

  function formatDate(dateString) {
    if (!dateString) return 'recently'
    try {
      return new Date(dateString).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    } catch {
      return 'recently'
    }
  }

  function toggleOrderExpand(orderKey) {
    setExpandedOrders(prev => ({
      ...prev,
      [orderKey]: !prev[orderKey]
    }))
  }

  function isOrderExpanded(orderKey) {
    return expandedOrders[orderKey] || false
  }

  function getOrderItems(order) {
    if (order.items && Array.isArray(order.items)) {
      return order.items
    }
    return []
  }

  function getDeliveryAddress(order) {
    if (order.delivery_address) {
      return order.delivery_address
    }
    if (order.address) {
      return order.address
    }
    return 'Address not provided'
  }

  function getPaymentMethod(order) {
    if (order.payment_method) {
      return order.payment_method
    }
    if (order.payment_mode) {
      return order.payment_mode
    }
    return 'Payment method not specified'
  }

  function getTrackingInfo(order) {
    if (order.tracking_number) {
      return `Tracking Number: ${order.tracking_number}`
    }
    if (order.tracking_id) {
      return `Tracking ID: ${order.tracking_id}`
    }
    return 'Tracking information will be available soon'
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
            {orders.map((order, index) => {
              const orderKey = order.order_number || order.id || index
              const isExpanded = isOrderExpanded(orderKey)
              const items = getOrderItems(order)

              return (
                <article 
                  className="order-item" 
                  key={orderKey}
                  role="article"
                  onClick={() => toggleOrderExpand(orderKey)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      toggleOrderExpand(orderKey)
                    }
                  }}
                  tabIndex={0}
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

                  {isExpanded && (
                    <div className="order-expanded-content">
                      {/* Items Section */}
                      {items.length > 0 && (
                        <div className="expanded-section">
                          <h3 className="expanded-section-title">Order Items</h3>
                          <ul className="order-items-list">
                            {items.map((item, itemIndex) => (
                              <li key={itemIndex} className="order-item-row">
                                <span className="order-item-row-name">
                                  {item.product_name || item.name || 'Product'}
                                </span>
                                {item.quantity && (
                                  <span className="order-item-row-qty">
                                    Qty: {item.quantity}
                                  </span>
                                )}
                                {item.price && (
                                  <span className="order-item-row-price">
                                    ₹{Number(item.price).toLocaleString('en-IN')}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Delivery & Payment Info */}
                      <div className="info-grid">
                        <div className="info-box">
                          <span className="info-box-label">Delivery Address</span>
                          <span className="info-box-value">
                            {getDeliveryAddress(order)}
                          </span>
                        </div>
                        <div className="info-box">
                          <span className="info-box-label">Payment Method</span>
                          <span className="info-box-value">
                            {getPaymentMethod(order)}
                          </span>
                        </div>
                      </div>

                      {/* Tracking Info */}
                      <div className="tracking-info">
                        <strong>📍 Tracking</strong>
                        {getTrackingInfo(order)}
                      </div>
                    </div>
                  )}
                </article>
              )
            })}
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