import { LogOut, Package, ShoppingBag, UserRound, MapPin, Plus, Edit2, Trash2 } from 'lucide-react'
import { useState } from 'react'

/**
 * ProfilePage - Flipkart Style
 * Props: user, orders, ordersLoading, onLogout, onNavigate, cartCount
 */
export default function ProfilePage({ user, orders = [], ordersLoading, onLogout, onNavigate, cartCount }) {
  const [activeTab, setActiveTab] = useState('orders')
  const [addresses, setAddresses] = useState([])
  const [isAddingAddress, setIsAddingAddress] = useState(false)
  const [newAddress, setNewAddress] = useState({ label: '', address: '' })
  const [editingProfile, setEditingProfile] = useState(false)
  const [profileData, setProfileData] = useState({ name: user?.name || '', email: user?.email || '' })

  const statusColor = {
    pending: '#f5a623',
    processing: '#7c6af5',
    shipped: '#3ecf8e',
    delivered: '#3ecf8e',
    cancelled: '#f25c5c',
  }

  const handleAddAddress = () => {
    if (!newAddress.address.trim()) return
    const newAddr = {
      id: Date.now(),
      label: newAddress.label || 'Address',
      address: newAddress.address,
      isDefault: addresses.length === 0
    }
    setAddresses([...addresses, newAddr])
    setNewAddress({ label: '', address: '' })
    setIsAddingAddress(false)
  }

  const handleDeleteAddress = (id) => {
    setAddresses(addresses.filter(a => a.id !== id))
  }

  const handleSetDefault = (id) => {
    setAddresses(addresses.map(a => ({ ...a, isDefault: a.id === id })))
  }

  return (
    <div className="profile-page-flipkart">
      {/* Breadcrumb */}
      <div className="breadcrumb-bar">
        <div className="container">
          <button className="breadcrumb-link" onClick={() => onNavigate('home')}>
            Home
          </button>
          <span>/</span>
          <span className="breadcrumb-current">My Account</span>
        </div>
      </div>

      <div className="container">
        <div className="profile-layout">
          {/* Sidebar */}
          <aside className="profile-sidebar">
            <div className="profile-user-card">
              <div className="profile-avatar">{user?.name?.charAt(0).toUpperCase()}</div>
              <h3>{user?.name}</h3>
              <p>{user?.email}</p>
            </div>

            <nav className="profile-nav">
              <button 
                className={`profile-nav-link ${activeTab === 'orders' ? 'active' : ''}`}
                onClick={() => setActiveTab('orders')}
              >
                <Package size={18} /> Orders
              </button>
              <button 
                className={`profile-nav-link ${activeTab === 'addresses' ? 'active' : ''}`}
                onClick={() => setActiveTab('addresses')}
              >
                <MapPin size={18} /> Addresses
              </button>
              <button 
                className={`profile-nav-link ${activeTab === 'details' ? 'active' : ''}`}
                onClick={() => setActiveTab('details')}
              >
                <UserRound size={18} /> Profile
              </button>
              <button className="profile-nav-link logout" onClick={onLogout}>
                <LogOut size={18} /> Logout
              </button>
            </nav>
          </aside>

          {/* Main Content */}
          <main className="profile-content">
            {/* Orders Tab */}
            {activeTab === 'orders' && (
              <div className="profile-section">
                <h2>My Orders</h2>

                {ordersLoading ? (
                  <div className="loading-state">Loading your orders…</div>
                ) : orders.length === 0 ? (
                  <div className="empty-state">
                    <Package size={64} />
                    <h3>No orders yet</h3>
                    <p>Start shopping to see your orders here</p>
                    <button className="btn-primary" onClick={() => onNavigate('home')}>
                      Start Shopping <ShoppingBag size={16} />
                    </button>
                  </div>
                ) : (
                  <div className="orders-list">
                    {orders.map(order => {
                      // Define tracking stages
                      const orderStatus = order.status?.toLowerCase()
                      const trackingStages = [
                        { stage: 'Order placed', status: ['pending', 'approved', 'order placed'].includes(orderStatus) },
                        { stage: 'Processing', status: ['order placed', 'processing'].includes(orderStatus) },
                        { stage: 'Shipped', status: ['processing', 'shipped', 'out for delivery', 'delivered'].includes(orderStatus) },
                        { stage: 'Out for Delivery', status: ['shipped', 'out for delivery', 'delivered'].includes(orderStatus) },
                        { stage: 'Delivered', status: orderStatus === 'delivered' }
                      ]
                      
                      return (
                        <div className="order-card" key={order.order_number}>
                          <div className="order-header">
                            <div>
                              <h3>Order #{order.order_number}</h3>
                              <p className="order-date">{new Date(order.created_at).toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' })}</p>
                            </div>
                            <span className="order-status" style={{ backgroundColor: statusColor[order.status?.toLowerCase()] || '#3ecf8e', color: 'white', padding: '6px 12px', borderRadius: '4px' }}>
                              {order.status?.charAt(0).toUpperCase() + order.status?.slice(1)}
                            </span>
                          </div>
                          
                          {/* Tracking Progress Bar */}
                          <div className="order-tracking">
                            <div className="tracking-timeline">
                              {trackingStages.map((item, idx) => (
                                <div key={idx} className={`tracking-step ${item.status ? 'active' : ''}`}>
                                  <div className={`tracking-dot ${item.status ? 'completed' : ''}`}></div>
                                  <div className="tracking-label">{item.stage}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                          
                          <div className="order-meta">
                            <span>📦 {order.items?.length || 0} Items</span>
                            <span>💰 ₹{Number(order.total_amount || order.total || 0).toLocaleString('en-IN')}</span>
                            <span>📍 {order.payment_method?.toUpperCase() || 'COD'}</span>
                          </div>
                          
                          {/* Order Items Preview */}
                          {order.items && order.items.length > 0 && (
                            <div className="order-items-preview">
                              {order.items.slice(0, 2).map((item, idx) => (
                                <div key={idx} className="item-preview">
                                  <span className="item-name">{item.name}</span>
                                  <span className="item-qty">x{item.quantity}</span>
                                </div>
                              ))}
                              {order.items.length > 2 && (
                                <div className="item-preview">
                                  <span className="item-name">+{order.items.length - 2} more items</span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Addresses Tab */}
            {activeTab === 'addresses' && (
              <div className="profile-section">
                <div className="section-header">
                  <h2>Saved Addresses</h2>
                  <button className="btn-primary" onClick={() => setIsAddingAddress(true)}>
                    <Plus size={16} /> Add Address
                  </button>
                </div>

                {isAddingAddress && (
                  <div className="address-form">
                    <h3>Add New Address</h3>
                    <input
                      type="text"
                      placeholder="Label (e.g., Home, Office)"
                      value={newAddress.label}
                      onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                      className="form-input"
                    />
                    <textarea
                      placeholder="Full address (Street, City, State, PIN)"
                      value={newAddress.address}
                      onChange={(e) => setNewAddress({ ...newAddress, address: e.target.value })}
                      rows={4}
                      className="form-textarea"
                    />
                    <div className="form-actions">
                      <button className="btn-primary" onClick={handleAddAddress}>Save Address</button>
                      <button className="btn-secondary" onClick={() => { setIsAddingAddress(false); setNewAddress({ label: '', address: '' }); }}>Cancel</button>
                    </div>
                  </div>
                )}

                {addresses.length === 0 && !isAddingAddress ? (
                  <div className="empty-state">
                    <MapPin size={64} />
                    <h3>No saved addresses</h3>
                    <p>Add delivery addresses for faster checkout</p>
                    <button className="btn-primary" onClick={() => setIsAddingAddress(true)}>
                      <Plus size={16} /> Add Address
                    </button>
                  </div>
                ) : (
                  <div className="addresses-list">
                    {addresses.map(addr => (
                      <div className="address-card" key={addr.id}>
                        <div className="address-header">
                          <h4>{addr.label}</h4>
                          {addr.isDefault && <span className="default-badge">Default</span>}
                        </div>
                        <p>{addr.address}</p>
                        <div className="address-actions">
                          {!addr.isDefault && (
                            <button className="btn-link" onClick={() => handleSetDefault(addr.id)}>
                              Set as Default
                            </button>
                          )}
                          <button className="btn-link danger" onClick={() => handleDeleteAddress(addr.id)}>
                            <Trash2 size={14} /> Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Profile Details Tab */}
            {activeTab === 'details' && (
              <div className="profile-section">
                <div className="section-header">
                  <h2>Account Details</h2>
                  <button className="btn-secondary" onClick={() => setEditingProfile(!editingProfile)}>
                    <Edit2 size={14} /> {editingProfile ? 'Cancel' : 'Edit'}
                  </button>
                </div>

                <div className="profile-details-card">
                  {editingProfile ? (
                    <div className="edit-form">
                      <div className="form-group">
                        <label>Full Name</label>
                        <input
                          type="text"
                          value={profileData.name}
                          onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                          className="form-input"
                        />
                      </div>
                      <div className="form-group">
                        <label>Email Address</label>
                        <input
                          type="email"
                          value={profileData.email}
                          onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                          className="form-input"
                        />
                      </div>
                      <div className="form-actions">
                        <button className="btn-primary" onClick={() => setEditingProfile(false)}>
                          Save Changes
                        </button>
                        <button className="btn-secondary" onClick={() => { setEditingProfile(false); setProfileData({ name: user?.name || '', email: user?.email || '' }); }}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="details-list">
                      <div className="detail-item">
                        <span className="detail-label"><UserRound size={16} /> Full Name</span>
                        <span className="detail-value">{user?.name}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">Email Address</span>
                        <span className="detail-value">{user?.email}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">Language</span>
                        <span className="detail-value">{user?.language || 'English'}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">Member Since</span>
                        <span className="detail-value">{new Date(user?.created_at || Date.now()).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
