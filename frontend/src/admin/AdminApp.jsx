import { useEffect, useState, useMemo } from 'react'
import { createPortal } from 'react-dom'
import {
  LayoutDashboard, Package, ShoppingBag, Users, Plus, Trash2, Edit2, 
  ExternalLink, LogOut, Search, X, Eye, EyeOff, TrendingUp, RefreshCw,
  Zap, DollarSign, PackageCheck, AlertTriangle, Filter, Download,
  BarChart3, Calendar, ShoppingCart, Clock, CheckCircle2, XCircle,
  Truck, MapPin, Phone, Mail, ArrowUpRight, ArrowDownRight, Minus, Menu
} from 'lucide-react'
import './admin.css'

const API = import.meta.env.VITE_API_URL || ''

const emptyProduct = {
  name: '', brand: '', category: 'Electronics', price: '', original_price: '',
  description: '', specs: '', stock: 20, image: ''
}

const CATEGORIES = [
  'Electronics', 'Home & Kitchen', 'Personal Care', 'Education',
  'Clothing & Fashion', 'Groceries & Gourmet', 'Books & Stationery'
]

const ORDER_STATUSES = ['All', 'Pending', 'Order placed', 'Approved', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled']

function PasswordField({ name, show, onToggle, autoComplete, minLength, placeholder }) {
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
      <input name={name} type={show ? 'text' : 'password'} required minLength={minLength}
        autoComplete={autoComplete} placeholder={placeholder} style={{ width: '100%', paddingRight: '40px' }} />
      <button type="button" onClick={onToggle} style={{
        position: 'absolute', right: '12px', background: 'none', border: 'none',
        color: 'var(--admin-text-secondary)', cursor: 'pointer'
      }}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  )
}

function AdminApp({ onSwitchToStore }) {
  const [token, setToken] = useState(() => window.localStorage.getItem('voxnexa-admin-token') || '')
  const [adminUser, setAdminUser] = useState(() => {
    try { return JSON.parse(window.localStorage.getItem('voxnexa-admin-user') || '{}') }
    catch { return {} }
  })

  const [activeTab, setActiveTab] = useState('overview')
  const [overview, setOverview] = useState(null)
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(false)

  const [productModalOpen, setProductModalOpen] = useState(false)
  const [editingProductId, setEditingProductId] = useState(null)
  const [form, setForm] = useState(emptyProduct)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')

  const [selectedOrder, setSelectedOrder] = useState(null)
  const [orderStatusDraft, setOrderStatusDraft] = useState('')
  const [updatingOrderStatus, setUpdatingOrderStatus] = useState(false)
  const [deletingOrderNumber, setDeletingOrderNumber] = useState(null)
  const [selectedCustomer, setSelectedCustomer] = useState(null)

  const [productSearch, setProductSearch] = useState('')
  const [productCatFilter, setProductCatFilter] = useState('All')
  const [productStockFilter, setProductStockFilter] = useState('All')
  const [productSortBy, setProductSortBy] = useState('name')

  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('All')
  const [orderDateFilter, setOrderDateFilter] = useState('all')

  const [customerSearch, setCustomerSearch] = useState('')
  const [customerSortBy, setCustomerSortBy] = useState('name')

  const [toast, setToast] = useState(null)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loggingIn, setLoggingIn] = useState(false)
  const [setupMode, setSetupMode] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)
  const [showCPCurrent, setShowCPCurrent] = useState(false)
  const [showCPNew, setShowCPNew] = useState(false)
  const [showCPConfirm, setShowCPConfirm] = useState(false)
  const [cpError, setCpError] = useState('')
  const [cpSubmitting, setCpSubmitting] = useState(false)

  const showToastMsg = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3500)
  }

  useEffect(() => {
    if (token) return
    fetch(`${API}/api/admin/setup-status`)
      .then((r) => r.json())
      .then((d) => setSetupMode(Boolean(d.setup_required)))
      .catch(() => setError('Backend connecting...'))
  }, [token])

  const loadAllData = async () => {
    if (!token) return
    setLoading(true)
    const headers = { Authorization: `Bearer ${token}` }
    try {
      const [resOverview, resProducts, resOrders, resCustomers] = await Promise.all([
        fetch(`${API}/api/admin/overview`, { headers }).then((r) => (r.ok ? r.json() : null)),
        fetch(`${API}/api/products?limit=500`).then((r) => (r.ok ? r.json() : { items: [] })),
        fetch(`${API}/api/admin/orders?limit=500`, { headers }).then((r) => (r.ok ? r.json() : { items: [] })),
        fetch(`${API}/api/admin/customers?limit=500`, { headers }).then((r) => (r.ok ? r.json() : { items: [] }))
      ])

      if (resOverview) setOverview(resOverview)
      if (resProducts?.items) setProducts(resProducts.items)
      if (resOrders?.items) setOrders(resOrders.items)
      if (resCustomers?.items) setCustomers(resCustomers.items)
    } catch {
      showToastMsg('Could not refresh data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (token) loadAllData()
  }, [token])

  // Close modals on browser back button instead of leaving the page
  useEffect(() => {
    const handlePopState = () => {
      if (selectedOrder) { setSelectedOrder(null); return }
      if (selectedCustomer) { setSelectedCustomer(null); return }
      if (productModalOpen) { setProductModalOpen(false); return }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [selectedOrder, selectedCustomer, productModalOpen])

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoggingIn(true)
    try {
      const values = Object.fromEntries(new FormData(e.currentTarget))
      const res = await fetch(`${API}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values)
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Invalid credentials.')

      setToken(data.token)
      setAdminUser(data.user)
      window.localStorage.setItem('voxnexa-admin-token', data.token)
      window.localStorage.setItem('voxnexa-admin-user', JSON.stringify(data.user))
      showToastMsg(`Welcome back, ${data.user.name}!`)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoggingIn(false)
    }
  }

  async function handleSetup(e) {
    e.preventDefault()
    setError('')
    setLoggingIn(true)
    try {
      const values = Object.fromEntries(new FormData(e.currentTarget))
      const res = await fetch(`${API}/api/admin/setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values)
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Setup failed.')

      setToken(data.token)
      setAdminUser(data.user)
      window.localStorage.setItem('voxnexa-admin-token', data.token)
      window.localStorage.setItem('voxnexa-admin-user', JSON.stringify(data.user))
      setSetupMode(false)
      showToastMsg('Admin account created!')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoggingIn(false)
    }
  }

  function handleLogout() {
    setToken('')
    setAdminUser({})
    window.localStorage.removeItem('voxnexa-admin-token')
    window.localStorage.removeItem('voxnexa-admin-user')
  }

  function openAddProductModal() {
    setEditingProductId(null)
    setForm(emptyProduct)
    setImageFile(null)
    setImagePreview('')
    setProductModalOpen(true)
  }

  function openEditProductModal(product) {
    setEditingProductId(product.id)
    setForm({
      name: product.name,
      brand: product.brand,
      category: product.category,
      price: product.price,
      original_price: product.original_price || product.price,
      description: product.description,
      specs: Array.isArray(product.specs) ? product.specs.join('\n') : '',
      stock: product.stock,
      image: product.image
    })
    setImageFile(null)
    setImagePreview(product.image)
    setProductModalOpen(true)
  }

  async function handleSaveProduct(e) {
    e.preventDefault()
    setError('')

    let finalImageUrl = form.image

    if (imageFile) {
      const uploadData = new FormData()
      uploadData.append('file', imageFile)
      const uploadRes = await fetch(`${API}/api/admin/uploads`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: uploadData
      })
      const uploadJson = await uploadRes.json()
      if (!uploadRes.ok) {
        setError(uploadJson.detail || 'Image upload failed.')
        return
      }
      finalImageUrl = uploadJson.url
    }

    if (!finalImageUrl) {
      setError('Please upload a product image.')
      return
    }

    const payload = {
      name: form.name,
      brand: form.brand,
      category: form.category,
      price: Number(form.price),
      original_price: Number(form.original_price || form.price),
      stock: Number(form.stock),
      description: form.description,
      specs: form.specs.split('\n').map((s) => s.trim()).filter(Boolean),
      image: finalImageUrl
    }

    try {
      if (editingProductId) {
        const res = await fetch(`${API}/api/admin/products/${editingProductId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(payload)
        })
        const updated = await res.json()
        if (!res.ok) throw new Error(updated.detail || 'Update failed.')
        setProducts((list) => list.map((p) => (p.id === editingProductId ? updated : p)))
        showToastMsg(`Updated ${updated.name}!`)
      } else {
        const res = await fetch(`${API}/api/admin/products`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(payload)
        })
        const created = await res.json()
        if (!res.ok) throw new Error(created.detail || 'Creation failed.')
        setProducts((list) => [created, ...list])
        showToastMsg(`Added ${created.name}!`)
      }
      setProductModalOpen(false)
      loadAllData()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDeleteProduct(id, name) {
    if (!window.confirm(`Delete "${name}"?`)) return
    try {
      const res = await fetch(`${API}/api/admin/products/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      if (!res.ok) throw new Error('Delete failed.')
      setProducts((list) => list.filter((p) => p.id !== id))
      showToastMsg(`Removed "${name}".`)
      loadAllData()
    } catch (err) {
      showToastMsg(err.message)
    }
  }

  async function handleDeleteCustomer(customer) {
    const customerName = customer.name || customer.email
    const confirmed = window.confirm(
      `Remove ${customerName} (${customer.email})? Their account and cart will be deleted, but their order history will be retained.`
    )
    if (!confirmed) return

    try {
      const res = await fetch(`${API}/api/admin/customers/${encodeURIComponent(customer.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.detail || 'Could not remove customer.')
      setCustomers((list) => list.filter((item) => item.id !== customer.id))
      if (selectedCustomer?.id === customer.id) setSelectedCustomer(null)
      showToastMsg(`Removed "${customerName}". Order history was retained.`)
      loadAllData()
    } catch (err) {
      showToastMsg(err.message || 'Could not remove customer.')
    }
  }

  async function handleQuickStockChange(id, delta) {
    const target = products.find((p) => p.id === id)
    if (!target) return
    const newStock = Math.max(0, target.stock + delta)
    try {
      const res = await fetch(`${API}/api/admin/products/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...target, stock: newStock })
      })
      if (res.ok) {
        setProducts((list) => list.map((p) => (p.id === id ? { ...p, stock: newStock } : p)))
      }
    } catch {
      showToastMsg('Failed to adjust stock.')
    }
  }

  async function handleUpdateOrderStatus(orderNumber, newStatus) {
    setUpdatingOrderStatus(true)
    try {
      const res = await fetch(`${API}/api/admin/orders/${orderNumber}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: newStatus })
      })
      const updated = await res.json()
      if (!res.ok) throw new Error(updated.detail || 'Failed to update.')
      setOrders((list) => list.map((o) => (o.order_number === orderNumber ? updated : o)))
      if (selectedOrder?.order_number === orderNumber) {
        setSelectedOrder(updated)
        setOrderStatusDraft(updated.status || newStatus)
      }
      showToastMsg(`Order ${orderNumber} → ${newStatus}`)
      loadAllData()
    } catch (err) {
      showToastMsg(err.message)
    } finally {
      setUpdatingOrderStatus(false)
    }
  }

  function openOrderDetails(order) {
    setSelectedOrder(order)
    setOrderStatusDraft(order.status || 'Order placed')
  }

  async function handleDeleteOrder(orderNumber) {
    if (!window.confirm(`Permanently delete order ${orderNumber} and its history? This cannot be undone.`)) return

    setDeletingOrderNumber(orderNumber)
    try {
      const res = await fetch(`${API}/api/admin/orders/${encodeURIComponent(orderNumber)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.detail || 'Could not delete order.')

      setOrders((list) => list.filter((order) => order.order_number !== orderNumber))
      if (selectedOrder?.order_number === orderNumber) setSelectedOrder(null)
      showToastMsg(`Deleted order ${orderNumber}.`)
      loadAllData()
    } catch (err) {
      showToastMsg(err.message || 'Could not delete order.')
    } finally {
      setDeletingOrderNumber(null)
    }
  }

  // Filter & Sort Products
  const filteredProducts = useMemo(() => {
    let result = products.filter((p) => {
      const matchCat = productCatFilter === 'All' || p.category === productCatFilter
      let matchStock = true
      if (productStockFilter === 'In Stock') matchStock = p.stock > 10
      if (productStockFilter === 'Low Stock') matchStock = p.stock > 0 && p.stock <= 10
      if (productStockFilter === 'Out of Stock') matchStock = p.stock === 0
      const matchSearch = !productSearch.trim() ||
        `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(productSearch.toLowerCase())
      return matchCat && matchStock && matchSearch
    })

    if (productSortBy === 'name') result.sort((a, b) => a.name.localeCompare(b.name))
    if (productSortBy === 'price-high') result.sort((a, b) => b.price - a.price)
    if (productSortBy === 'price-low') result.sort((a, b) => a.price - b.price)
    if (productSortBy === 'stock-low') result.sort((a, b) => a.stock - b.stock)

    return result
  }, [products, productCatFilter, productStockFilter, productSearch, productSortBy])

  // Filter & Sort Orders
  const filteredOrders = useMemo(() => {
    let result = orders.filter((o) => {
      const matchStatus = orderStatusFilter === 'All' || o.status === orderStatusFilter
      const matchSearch = !orderSearch.trim() ||
        `${o.order_number} ${o.customer_name || ''} ${o.customer_email || ''} ${o.address || ''}`
          .toLowerCase().includes(orderSearch.toLowerCase())
      
      let matchDate = true
      if (orderDateFilter !== 'all' && o.created_at) {
        const orderDate = new Date(o.created_at)
        const now = new Date()
        const daysDiff = Math.floor((now - orderDate) / (1000 * 60 * 60 * 24))
        
        if (orderDateFilter === 'today') matchDate = daysDiff === 0
        if (orderDateFilter === 'week') matchDate = daysDiff <= 7
        if (orderDateFilter === 'month') matchDate = daysDiff <= 30
      }
      
      return matchStatus && matchSearch && matchDate
    })

    result.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    return result
  }, [orders, orderStatusFilter, orderSearch, orderDateFilter])

  // Filter & Sort Customers
  const filteredCustomers = useMemo(() => {
    let result = customers.filter((c) => {
      return !customerSearch.trim() ||
        `${c.name} ${c.email} ${c.id}`.toLowerCase().includes(customerSearch.toLowerCase())
    })

    if (customerSortBy === 'name') result.sort((a, b) => a.name.localeCompare(b.name))
    if (customerSortBy === 'orders') result.sort((a, b) => (b.total_orders || 0) - (a.total_orders || 0))
    if (customerSortBy === 'spent') result.sort((a, b) => (b.total_spent || 0) - (a.total_spent || 0))

    return result
  }, [customers, customerSearch, customerSortBy])

  // Analytics calculations
  const analytics = useMemo(() => {
    const today = new Date()
    const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate())
    
    const recentOrders = orders.filter(o => new Date(o.created_at) > lastMonth)
    const recentRevenue = recentOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0)
    
    const completedOrders = orders.filter(o => o.status === 'Delivered')
    const totalRevenue = completedOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0)
    
    const pendingOrders = orders.filter(o => 
      ['Pending', 'Order placed', 'Approved', 'Processing', 'Shipped', 'Out for Delivery'].includes(o.status)
    ).length
    
    const lowStockCount = products.filter(p => p.stock > 0 && p.stock <= 10).length
    const outOfStockCount = products.filter(p => p.stock === 0).length
    
    const topProducts = [...products]
      .sort((a, b) => (b.sold_count || 0) - (a.sold_count || 0))
      .slice(0, 5)
    
    return {
      totalRevenue,
      recentRevenue,
      pendingOrders,
      lowStockCount,
      outOfStockCount,
      topProducts,
      averageOrderValue: completedOrders.length ? totalRevenue / completedOrders.length : 0
    }
  }, [orders, products])

  if (!token) {
    return (
      <div className="admin-auth-container">
        <div className="admin-auth-card">
          <div className="admin-auth-brand">
            <div className="admin-auth-logo">
              <Zap size={22} fill="currentColor" />
            </div>
            <div>
              <h2 className="admin-auth-title">VoxNexa Admin</h2>
              <span style={{ fontSize: '12px', color: 'var(--admin-accent)', fontWeight: 600 }}>
                Professional Store Management
              </span>
            </div>
          </div>

          <h3 style={{ margin: '0 0 6px 0', fontSize: '18px', fontWeight: 600 }}>
            {setupMode ? 'Create Admin Account' : 'Administrator Sign In'}
          </h3>
          <p className="admin-auth-sub">
            {setupMode
              ? 'Initialize your admin credentials.'
              : 'Manage products, orders, and customers.'}
          </p>

          <form onSubmit={setupMode ? handleSetup : handleLogin} style={{ display: 'grid', gap: '16px' }}>
            {setupMode && (
              <div className="admin-form-group">
                <label>Full Name</label>
                <input name="name" required placeholder="Admin Name" minLength={2} />
              </div>
            )}
            <div className="admin-form-group">
              <label>Email</label>
              <input name="email" type="email" required placeholder="admin@voxnexa.com" autoComplete="username" />
            </div>
            <div className="admin-form-group">
              <label>Password</label>
              <PasswordField name="password" show={showPassword} onToggle={() => setShowPassword(!showPassword)}
                placeholder="••••••••" minLength={setupMode ? 8 : undefined}
                autoComplete={setupMode ? 'new-password' : 'current-password'} />
            </div>

            {error && (
              <div style={{
                padding: '10px 14px', background: 'var(--admin-danger-bg)',
                border: '1px solid var(--admin-danger)', borderRadius: '8px',
                color: 'var(--admin-danger)', fontSize: '13px'
              }}>
                {error}
              </div>
            )}

            <button className="admin-btn admin-btn-primary"
              style={{ width: '100%', padding: '12px', marginTop: '6px' }}
              type="submit" disabled={loggingIn}>
              {loggingIn ? (setupMode ? 'Creating...' : 'Signing in...') :
                (setupMode ? 'Create Admin' : 'Sign In')}
            </button>
          </form>

          <div style={{ marginTop: '20px', textAlign: 'center', borderTop: '1px solid var(--admin-border)', paddingTop: '16px' }}>
            {setupMode && (
              <button onClick={() => { setSetupMode(false); setError('') }}
                style={{ background: 'none', border: 'none', color: 'var(--admin-text-secondary)',
                  cursor: 'pointer', fontSize: '13px' }}>
                Back to Login
              </button>
            )}

            <div style={{ marginTop: '12px' }}>
              <button onClick={onSwitchToStore || (() => { window.location.href = '/' })}
                style={{ background: 'none', border: 'none', color: 'var(--admin-text-muted)',
                  cursor: 'pointer', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                ← Return to Store
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-portal">
      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="admin-mobile-overlay active" onClick={() => setMobileMenuOpen(false)} />
      )}
      
      <aside className={`admin-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-logo-badge">
            <div className="admin-logo-icon">
              <Zap size={18} fill="currentColor" />
            </div>
            <div className="admin-logo-text">
              Vox<span>Admin</span>
            </div>
          </div>
        </div>

        <nav className="admin-nav">
          <button className={`admin-nav-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => { setActiveTab('overview'); setMobileMenuOpen(false); }}>
            <LayoutDashboard size={18} />
            <span>Dashboard</span>
          </button>

          <button className={`admin-nav-item ${activeTab === 'products' ? 'active' : ''}`}
            onClick={() => { setActiveTab('products'); setMobileMenuOpen(false); }}>
            <Package size={18} />
            <span>Products</span>
            <span className="admin-nav-badge">{products.length}</span>
          </button>

          <button className={`admin-nav-item ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => { setActiveTab('orders'); setMobileMenuOpen(false); }}>
            <ShoppingBag size={18} />
            <span>Orders</span>
            {analytics.pendingOrders > 0 && (
              <span className="admin-nav-badge" style={{ background: 'var(--admin-warning)', color: '#000' }}>
                {analytics.pendingOrders}
              </span>
            )}
          </button>

          <button className={`admin-nav-item ${activeTab === 'customers' ? 'active' : ''}`}
            onClick={() => { setActiveTab('customers'); setMobileMenuOpen(false); }}>
            <Users size={18} />
            <span>Customers</span>
            <span className="admin-nav-badge">{customers.length}</span>
          </button>
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-user-profile">
            <div className="admin-avatar">{adminUser?.name ? adminUser.name[0].toUpperCase() : 'A'}</div>
            <div className="admin-user-info">
              <span className="admin-user-name">{adminUser?.name || 'Administrator'}</span>
              <span className="admin-user-role">Admin</span>
            </div>
          </div>

          <button className="admin-footer-btn"
            onClick={() => { setChangePasswordOpen(true); setCpError('') }}>
            <Eye size={14} />
            <span>Change Password</span>
          </button>

          <button className="admin-footer-btn store-link"
            onClick={onSwitchToStore || (() => { window.location.href = '/' })}>
            <ExternalLink size={14} />
            <span>View Store</span>
          </button>

          <button className="admin-footer-btn logout-btn" onClick={handleLogout}>
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button className="admin-mobile-menu-btn" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle menu">
              <Menu size={20} />
            </button>
            <h1 className="admin-page-title">
              {activeTab === 'overview' && '📊 Store Dashboard'}
              {activeTab === 'products' && '📦 Product Management'}
              {activeTab === 'orders' && '🛒 Order Fulfillment'}
              {activeTab === 'customers' && '👥 Customer Database'}
            </h1>
          </div>

          <div className="admin-topbar-right">
            <button className="admin-btn admin-btn-secondary" onClick={loadAllData} title="Refresh" disabled={loading}>
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
              <span>{loading ? 'Loading...' : 'Refresh'}</span>
            </button>

            {activeTab === 'products' && (
              <button className="admin-btn admin-btn-primary" onClick={openAddProductModal}>
                <Plus size={16} />
                <span>New Product</span>
              </button>
            )}
          </div>
        </header>

        <div className="admin-content">
          {/* ═══════════════════ DASHBOARD ═══════════════════ */}
          {activeTab === 'overview' && (
            <>
              {/* Key Metrics */}
              <div className="admin-stats-grid">
                <div className="admin-stat-card">
                  <div className="admin-stat-info">
                    <span className="admin-stat-label">Total Revenue</span>
                    <span className="admin-stat-value">₹{analytics.totalRevenue.toLocaleString('en-IN')}</span>
                    <span className="admin-stat-sub">
                      <ArrowUpRight size={12} style={{ display: 'inline', color: 'var(--admin-success)' }} />
                      ₹{analytics.recentRevenue.toLocaleString('en-IN')} this month
                    </span>
                  </div>
                  <div className="admin-stat-icon" style={{ background: 'var(--admin-success-bg)', color: 'var(--admin-success)' }}>
                    <DollarSign size={22} />
                  </div>
                </div>

                <div className="admin-stat-card">
                  <div className="admin-stat-info">
                    <span className="admin-stat-label">Total Orders</span>
                    <span className="admin-stat-value">{orders.length}</span>
                    <span className="admin-stat-sub">{analytics.pendingOrders} pending</span>
                  </div>
                  <div className="admin-stat-icon" style={{ background: 'var(--admin-info-bg)', color: 'var(--admin-info)' }}>
                    <ShoppingCart size={22} />
                  </div>
                </div>

                <div className="admin-stat-card">
                  <div className="admin-stat-info">
                    <span className="admin-stat-label">Products</span>
                    <span className="admin-stat-value">{products.length}</span>
                    <span className="admin-stat-sub">
                      {analytics.outOfStockCount > 0 ? (
                        <span style={{ color: 'var(--admin-danger)' }}>
                          {analytics.outOfStockCount} out of stock
                        </span>
                      ) : 'All stocked'}
                    </span>
                  </div>
                  <div className="admin-stat-icon" style={{ background: 'var(--admin-accent-glow)', color: '#818cf8' }}>
                    <PackageCheck size={22} />
                  </div>
                </div>

                <div className="admin-stat-card">
                  <div className="admin-stat-info">
                    <span className="admin-stat-label">Customers</span>
                    <span className="admin-stat-value">{overview?.customers || customers.length}</span>
                    <span className="admin-stat-sub">
                      Avg: ₹{Math.round(analytics.averageOrderValue).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="admin-stat-icon" style={{ background: 'rgba(236, 72, 153, 0.12)', color: '#ec4899' }}>
                    <Users size={22} />
                  </div>
                </div>
              </div>

              {/* Alerts */}
              {(analytics.lowStockCount > 0 || analytics.outOfStockCount > 0) && (
                <div style={{ 
                  background: 'var(--admin-warning-bg)', 
                  border: '1px solid var(--admin-warning)',
                  borderRadius: '12px',
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  <AlertTriangle size={20} style={{ color: 'var(--admin-warning)', flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <strong style={{ display: 'block', marginBottom: '4px' }}>⚠️ Inventory Alert</strong>
                    <span style={{ fontSize: '13px', color: 'var(--admin-text-secondary)' }}>
                      {analytics.lowStockCount} products low stock, {analytics.outOfStockCount} out of stock
                    </span>
                  </div>
                  <button className="admin-btn admin-btn-secondary"
                    onClick={() => {
                      setProductStockFilter('Low Stock')
                      setActiveTab('products')
                    }}>
                    Review Inventory →
                  </button>
                </div>
              )}

              {/* Recent Activity Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '20px' }}>
                {/* Recent Orders */}
                <div className="admin-table-card">
                  <div className="admin-table-header">
                    <div>
                      <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Recent Orders</h3>
                      <span style={{ fontSize: '12px', color: 'var(--admin-text-muted)' }}>
                        Latest {Math.min(10, orders.length)} transactions
                      </span>
                    </div>
                    <button className="admin-btn admin-btn-secondary" style={{ fontSize: '12px', padding: '6px 12px' }}
                      onClick={() => setActiveTab('orders')}>
                      View All →
                    </button>
                  </div>

                  <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {orders.slice(0, 10).map((order) => (
                      <div key={order.order_number} style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px',
                        background: 'var(--admin-bg)',
                        borderRadius: '8px',
                        border: '1px solid var(--admin-border-subtle)',
                        cursor: 'pointer',
                        transition: 'all 0.15s'
                      }}
                      onClick={() => openOrderDetails(order)}
                      onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--admin-accent)'}
                      onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--admin-border-subtle)'}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '8px',
                            background: 'var(--admin-accent-glow)',
                            color: 'var(--admin-accent)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '14px',
                            fontWeight: 700
                          }}>
                            {order.items?.length || 0}
                          </div>
                          <div>
                            <strong style={{ display: 'block', fontSize: '13px' }}>#{order.order_number}</strong>
                            <span style={{ fontSize: '12px', color: 'var(--admin-text-muted)' }}>
                              {order.customer_name || 'Customer'}
                            </span>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <strong style={{ display: 'block', fontSize: '14px' }}>
                            ₹{(order.total_amount || 0).toLocaleString('en-IN')}
                          </strong>
                          <span className={`admin-status-badge ${(order.status || '').toLowerCase().replace(/\s+/g, '')}`}
                            style={{ marginTop: '4px', fontSize: '10px' }}>
                            {order.status || 'Placed'}
                          </span>
                        </div>
                      </div>
                    ))}
                    {orders.length === 0 && (
                      <div style={{ textAlign: 'center', padding: '40px', color: 'var(--admin-text-muted)' }}>
                        No orders yet
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Stats */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div className="admin-table-card" style={{ padding: '20px' }}>
                    <h3 style={{ margin: '0 0 14px 0', fontSize: '15px', fontWeight: 700 }}>📦 Inventory Status</h3>
                    <div style={{ display: 'grid', gap: '10px' }}>
                      <div style={{
                        background: 'var(--admin-bg)',
                        borderRadius: '8px',
                        padding: '12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}>
                        <span style={{ fontSize: '13px' }}>In Stock</span>
                        <strong style={{ fontSize: '18px', color: 'var(--admin-success)' }}>
                          {products.filter(p => p.stock > 10).length}
                        </strong>
                      </div>
                      <div style={{
                        background: 'var(--admin-bg)',
                        borderRadius: '8px',
                        padding: '12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}>
                        <span style={{ fontSize: '13px' }}>Low Stock</span>
                        <strong style={{ fontSize: '18px', color: 'var(--admin-warning)' }}>
                          {analytics.lowStockCount}
                        </strong>
                      </div>
                      <div style={{
                        background: 'var(--admin-bg)',
                        borderRadius: '8px',
                        padding: '12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}>
                        <span style={{ fontSize: '13px' }}>Out of Stock</span>
                        <strong style={{ fontSize: '18px', color: 'var(--admin-danger)' }}>
                          {analytics.outOfStockCount}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="admin-table-card" style={{ padding: '20px' }}>
                    <h3 style={{ margin: '0 0 14px 0', fontSize: '15px', fontWeight: 700 }}>🏷️ Categories</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {CATEGORIES.map((cat) => {
                        const count = products.filter((p) => p.category === cat).length
                        if (!count) return null
                        return (
                          <div key={cat} style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '13px',
                            padding: '6px 0',
                            borderBottom: '1px solid var(--admin-border-subtle)'
                          }}>
                            <span>{cat}</span>
                            <span style={{ fontWeight: 600, color: 'var(--admin-accent)' }}>{count}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ═══════════════════ PRODUCTS ═══════════════════ */}
          {activeTab === 'products' && (
            <div className="admin-table-card">
              <div className="admin-table-header">
                <div className="admin-table-filters">
                  <div className="admin-search-input">
                    <Search size={15} style={{ color: 'var(--admin-text-muted)' }} />
                    <input placeholder="Search products..." value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)} />
                  </div>

                  <select className="admin-select" value={productCatFilter}
                    onChange={(e) => setProductCatFilter(e.target.value)}>
                    <option value="All">All Categories</option>
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>

                  <select className="admin-select" value={productStockFilter}
                    onChange={(e) => setProductStockFilter(e.target.value)}>
                    <option value="All">All Stock</option>
                    <option value="In Stock">In Stock</option>
                    <option value="Low Stock">Low Stock</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>

                  <select className="admin-select" value={productSortBy}
                    onChange={(e) => setProductSortBy(e.target.value)}>
                    <option value="name">Sort: Name</option>
                    <option value="price-high">Price: High-Low</option>
                    <option value="price-low">Price: Low-High</option>
                    <option value="stock-low">Stock: Low First</option>
                  </select>
                </div>

                <span style={{ fontSize: '13px', color: 'var(--admin-text-secondary)' }}>
                  <strong>{filteredProducts.length}</strong> of {products.length}
                </span>
              </div>

              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((p) => {
                      const isOutOfStock = p.stock === 0
                      const isLowStock = p.stock > 0 && p.stock <= 10
                      return (
                        <tr key={p.id}>
                          <td>
                            <div className="admin-product-cell">
                              <img src={p.image} alt={p.name} className="admin-product-thumb" />
                              <div>
                                <strong style={{ display: 'block', fontSize: '13px' }}>{p.name}</strong>
                                <small style={{ color: 'var(--admin-text-muted)' }}>{p.brand}</small>
                              </div>
                            </div>
                          </td>
                          <td>{p.category}</td>
                          <td>
                            <strong>₹{p.price.toLocaleString('en-IN')}</strong>
                            {p.original_price > p.price && (
                              <del style={{ display: 'block', fontSize: '11px', color: 'var(--admin-text-muted)' }}>
                                ₹{p.original_price.toLocaleString('en-IN')}
                              </del>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <button className="admin-btn-icon" style={{ width: '24px', height: '24px' }}
                                onClick={() => handleQuickStockChange(p.id, -1)}>
                                <Minus size={12} />
                              </button>
                              <span style={{ minWidth: '32px', textAlign: 'center', fontWeight: 600 }}>
                                {p.stock}
                              </span>
                              <button className="admin-btn-icon" style={{ width: '24px', height: '24px' }}
                                onClick={() => handleQuickStockChange(p.id, 1)}>
                                <Plus size={12} />
                              </button>
                            </div>
                          </td>
                          <td>
                            <span className={`admin-stock-badge ${isOutOfStock ? 'outofstock' : isLowStock ? 'lowstock' : 'instock'}`}>
                              {isOutOfStock ? 'Out' : isLowStock ? 'Low' : 'In Stock'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button className="admin-btn-icon" onClick={() => openEditProductModal(p)} title="Edit">
                                <Edit2 size={14} />
                              </button>
                              <button className="admin-btn-icon danger" title="Delete"
                                onClick={() => handleDeleteProduct(p.id, p.name)}>
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                    {!filteredProducts.length && (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: 'var(--admin-text-muted)' }}>
                          No products match your filters
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ═══════════════════ ORDERS ═══════════════════ */}
          {activeTab === 'orders' && (
            <div className="admin-table-card">
              <div className="admin-table-header">
                <div className="admin-table-filters">
                  <div className="admin-search-input">
                    <Search size={15} style={{ color: 'var(--admin-text-muted)' }} />
                    <input placeholder="Search orders..." value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)} />
                  </div>

                  <select className="admin-select" value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}>
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>{st === 'All' ? 'All Statuses' : st}</option>
                    ))}
                  </select>

                  <select className="admin-select" value={orderDateFilter}
                    onChange={(e) => setOrderDateFilter(e.target.value)}>
                    <option value="all">All Time</option>
                    <option value="today">Today</option>
                    <option value="week">This Week</option>
                    <option value="month">This Month</option>
                  </select>
                </div>

                <span style={{ fontSize: '13px', color: 'var(--admin-text-secondary)' }}>
                  <strong>{filteredOrders.length}</strong> orders
                </span>
              </div>

              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Amount</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((ord) => {
                      const statusClass = (ord.status || '').toLowerCase().replace(/\s+/g, '')
                      const formattedDate = ord.created_at
                        ? new Date(ord.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })
                        : '-'

                      return (
                        <tr key={ord.order_number}>
                          <td>
                            <strong style={{ color: 'var(--admin-accent)' }}>#{ord.order_number}</strong>
                          </td>
                          <td>
                            <div>
                              <strong style={{ display: 'block', fontSize: '13px' }}>
                                {ord.customer_name || 'Customer'}
                              </strong>
                              <small style={{ color: 'var(--admin-text-muted)' }}>
                                {ord.customer_email || '-'}
                              </small>
                            </div>
                          </td>
                          <td>{(ord.items || []).length} items</td>
                          <td>
                            <strong>₹{(ord.total_amount || 0).toLocaleString('en-IN')}</strong>
                          </td>
                          <td>{formattedDate}</td>
                          <td>
                            <span className={`admin-status-badge ${statusClass}`}>
                              {ord.status || 'Order placed'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }} onClick={() => openOrderDetails(ord)}>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                              <button
                                type="button"
                                className="admin-btn-icon"
                                title="View Details"
                                aria-label={`View order ${ord.order_number}`}
                              >
                                <Eye size={14} />
                              </button>
                              <button
                                type="button"
                                className="admin-btn-icon danger"
                                title="Delete Order"
                                aria-label={`Delete order ${ord.order_number}`}
                                disabled={deletingOrderNumber === ord.order_number}
                                onClick={(event) => {
                                  event.stopPropagation()
                                  handleDeleteOrder(ord.order_number)
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                    {!filteredOrders.length && (
                      <tr>
                        <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: 'var(--admin-text-muted)' }}>
                          No orders found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ═══════════════════ CUSTOMERS ═══════════════════ */}
          {activeTab === 'customers' && (
            <div className="admin-table-card">
              <div className="admin-table-header">
                <div className="admin-table-filters">
                  <div className="admin-search-input">
                    <Search size={15} style={{ color: 'var(--admin-text-muted)' }} />
                    <input placeholder="Search customers..." value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)} />
                  </div>

                  <select className="admin-select" value={customerSortBy}
                    onChange={(e) => setCustomerSortBy(e.target.value)}>
                    <option value="name">Sort: Name</option>
                    <option value="orders">Sort: Orders</option>
                    <option value="spent">Sort: Total Spent</option>
                  </select>
                </div>

                <span style={{ fontSize: '13px', color: 'var(--admin-text-secondary)' }}>
                  <strong>{filteredCustomers.length}</strong> customers
                </span>
              </div>

              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Email</th>
                      <th>Total Orders</th>
                      <th>Total Spent</th>
                      <th>Joined</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.map((cust) => {
                      const customerOrders = orders.filter(o => o.user_id === cust.id || o.customer_email === cust.email)
                      const totalOrders = customerOrders.length
                      const totalSpent = customerOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0)
                      const joinedDate = cust.created_at
                        ? new Date(cust.created_at).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
                        : '-'

                      return (
                        <tr key={cust.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <div style={{
                                width: '36px',
                                height: '36px',
                                borderRadius: '50%',
                                background: 'var(--admin-accent-glow)',
                                color: 'var(--admin-accent)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: '14px'
                              }}>
                                {cust.name[0].toUpperCase()}
                              </div>
                              <strong>{cust.name}</strong>
                            </div>
                          </td>
                          <td style={{ color: 'var(--admin-text-muted)' }}>{cust.email}</td>
                          <td>
                            <strong>{totalOrders}</strong> orders
                          </td>
                          <td>
                            <strong>₹{totalSpent.toLocaleString('en-IN')}</strong>
                          </td>
                          <td>{joinedDate}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button className="admin-btn-icon"
                              onClick={() => setSelectedCustomer({ ...cust, orders: customerOrders, totalSpent })}
                              title="View Details" aria-label={`View ${cust.name} details`}>
                              <Eye size={14} />
                            </button>
                            <button className="admin-btn-icon danger"
                              onClick={() => handleDeleteCustomer(cust)}
                              title="Remove Customer" aria-label={`Remove ${cust.name}`}>
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                    {!filteredCustomers.length && (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: 'var(--admin-text-muted)' }}>
                          No customers found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ═══════════════════ MODALS ═══════════════════ */}
      {/* Product Modal */}
      {productModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setProductModalOpen(false)}>
          <div className="admin-modal" style={{ maxWidth: '700px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>{editingProductId ? 'Edit Product' : 'Add New Product'}</h3>
              <button className="admin-btn-icon" onClick={() => setProductModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveProduct}>
              <div className="admin-modal-body">
                <div className="admin-form-row">
                  <div className="admin-form-group">
                    <label>Product Name *</label>
                    <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div className="admin-form-group">
                    <label>Brand *</label>
                    <input required value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
                  </div>
                </div>

                <div className="admin-form-group">
                  <label>Category *</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div className="admin-form-row">
                  <div className="admin-form-group">
                    <label>Price (₹) *</label>
                    <input type="number" required min="0" step="0.01" value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })} />
                  </div>
                  <div className="admin-form-group">
                    <label>Original Price (₹)</label>
                    <input type="number" min="0" step="0.01" value={form.original_price}
                      onChange={(e) => setForm({ ...form, original_price: e.target.value })} />
                  </div>
                </div>

                <div className="admin-form-group">
                  <label>Stock Quantity *</label>
                  <input type="number" required min="0" value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })} />
                </div>

                <div className="admin-form-group">
                  <label>Description *</label>
                  <textarea rows={3} required value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>

                <div className="admin-form-group">
                  <label>Specifications (one per line)</label>
                  <textarea rows={4} value={form.specs} placeholder="e.g. 8GB RAM&#10;256GB Storage&#10;Full HD Display"
                    onChange={(e) => setForm({ ...form, specs: e.target.value })} />
                </div>

                <div className="admin-form-group">
                  <label>Product Image *</label>
                  <label htmlFor="product-image-upload" style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    border: '2px dashed var(--admin-border)',
                    borderRadius: '12px',
                    padding: '24px',
                    cursor: 'pointer',
                    background: imagePreview ? 'transparent' : 'var(--admin-bg)',
                    transition: 'border-color 0.2s',
                    position: 'relative',
                    minHeight: '120px'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--admin-accent)'}
                  onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--admin-border)'}
                  >
                    {imagePreview ? (
                      <img src={imagePreview} alt="Preview" style={{
                        maxHeight: '160px',
                        maxWidth: '100%',
                        objectFit: 'contain',
                        borderRadius: '8px'
                      }} />
                    ) : (
                      <>
                        <div style={{
                          width: '48px', height: '48px',
                          borderRadius: '12px',
                          background: 'var(--admin-accent-glow)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                          <Package size={22} style={{ color: 'var(--admin-accent)' }} />
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <span style={{ fontWeight: 600, color: 'var(--admin-text-primary)', fontSize: '14px' }}>Click to upload image</span>
                          <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--admin-text-muted)' }}>JPG, PNG, WEBP or GIF · Any size</p>
                        </div>
                      </>
                    )}
                    <input
                      id="product-image-upload"
                      type="file"
                      accept="image/*"
                      style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%', height: '100%' }}
                      onChange={(e) => {
                        const file = e.target.files[0]
                        if (file) {
                          setImageFile(file)
                          setImagePreview(URL.createObjectURL(file))
                          setForm(prev => ({ ...prev, image: '' }))
                        }
                      }}
                    />
                  </label>
                  {imagePreview && (
                    <button
                      type="button"
                      onClick={() => { setImageFile(null); setImagePreview(''); setForm(prev => ({ ...prev, image: '' })) }}
                      style={{
                        marginTop: '8px',
                        background: 'none',
                        border: '1px solid var(--admin-danger)',
                        color: 'var(--admin-danger)',
                        borderRadius: '6px',
                        padding: '4px 12px',
                        fontSize: '12px',
                        cursor: 'pointer'
                      }}
                    >
                      Remove Image
                    </button>
                  )}
                </div>

                {error && (
                  <div style={{
                    padding: '10px 14px',
                    background: 'var(--admin-danger-bg)',
                    border: '1px solid var(--admin-danger)',
                    borderRadius: '8px',
                    color: 'var(--admin-danger)',
                    fontSize: '13px'
                  }}>
                    {error}
                  </div>
                )}
              </div>

              <div className="admin-modal-footer">
                <button type="button" className="admin-btn admin-btn-secondary"
                  onClick={() => setProductModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-primary">
                  <Package size={14} />
                  {editingProductId ? 'Update Product' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Detail Modal - rendered via portal to avoid z-index/overflow issues */}
      {selectedOrder && createPortal(
        <div className="admin-modal-backdrop" onClick={() => setSelectedOrder(null)}>
          <div className="admin-modal" style={{ maxWidth: '800px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div>
                <h3>Order #{selectedOrder.order_number}</h3>
                <span style={{ fontSize: '12px', color: 'var(--admin-text-muted)' }}>
                  Placed on {selectedOrder.created_at 
                    ? new Date(selectedOrder.created_at).toLocaleString('en-IN', { 
                        dateStyle: 'medium', timeStyle: 'short' 
                      })
                    : '-'}
                </span>
              </div>
              <button className="admin-btn-icon" onClick={() => setSelectedOrder(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="admin-modal-body">
              {/* Customer & Delivery Info */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
                <div style={{
                  background: 'var(--admin-bg)',
                  border: '1px solid var(--admin-border)',
                  borderRadius: '10px',
                  padding: '16px'
                }}>
                  <h4 style={{
                    margin: '0 0 10px 0',
                    fontSize: '12px',
                    textTransform: 'uppercase',
                    color: 'var(--admin-text-muted)',
                    letterSpacing: '0.5px'
                  }}>
                    <Users size={12} style={{ display: 'inline', marginRight: '6px' }} />
                    Customer
                  </h4>
                  <p style={{ margin: '0 0 6px 0', fontWeight: 600, fontSize: '14px' }}>
                    {selectedOrder.customer_name || 'N/A'}
                  </p>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--admin-text-muted)' }}>
                    <Mail size={12} style={{ display: 'inline', marginRight: '4px' }} />
                    {selectedOrder.customer_email || 'N/A'}
                  </p>
                </div>

                <div style={{
                  background: 'var(--admin-bg)',
                  border: '1px solid var(--admin-border)',
                  borderRadius: '10px',
                  padding: '16px'
                }}>
                  <h4 style={{
                    margin: '0 0 10px 0',
                    fontSize: '12px',
                    textTransform: 'uppercase',
                    color: 'var(--admin-text-muted)',
                    letterSpacing: '0.5px'
                  }}>
                    <MapPin size={12} style={{ display: 'inline', marginRight: '6px' }} />
                    Delivery Address
                  </h4>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--admin-text-primary)', lineHeight: '1.6' }}>
                    {selectedOrder.address || 'Not provided'}
                  </p>
                </div>
              </div>

              {/* Order Items */}
              <div style={{ marginBottom: '24px' }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 700 }}>
                  📦 Order Items ({Array.isArray(selectedOrder.items) ? selectedOrder.items.length : 0})
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {(Array.isArray(selectedOrder.items) ? selectedOrder.items : []).map((item, idx) => {
                    if (!item || typeof item !== 'object') return null
                    const catalogProduct = products.find((product) => product.id === item.product_id)
                    const specs = Array.isArray(item.specs) && item.specs.length
                      ? item.specs
                      : Array.isArray(item.specifications) && item.specifications.length
                        ? item.specifications
                        : Array.isArray(catalogProduct?.specs) ? catalogProduct.specs : []
                    const price = Number(item.price)
                    const quantity = Number(item.quantity)
                    const total = item.total != null
                      ? Number(item.total)
                      : Number.isFinite(price) && Number.isFinite(quantity) ? price * quantity : NaN

                    return (
                      <div key={idx} style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: '16px',
                        padding: '12px',
                        background: 'var(--admin-bg)',
                        borderRadius: '8px',
                        border: '1px solid var(--admin-border-subtle)'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: 1 }}>
                          {item.image && (
                            <img src={item.image} alt={item.name || 'Ordered product'} style={{
                              width: '48px',
                              height: '48px',
                              objectFit: 'cover',
                              borderRadius: '6px',
                              border: '1px solid var(--admin-border)'
                            }} />
                          )}
                          <div style={{ flex: 1 }}>
                            <strong style={{ display: 'block', fontSize: '13px' }}>{item.name || 'Product details unavailable'}</strong>
                            <span style={{ fontSize: '12px', color: 'var(--admin-text-muted)' }}>
                              Qty: {item.quantity ?? '-'} × {Number.isFinite(price) ? `₹${price.toLocaleString('en-IN')}` : 'Price unavailable'}
                            </span>
                            {specs.length > 0 && (
                              <ul style={{ margin: '8px 0 0', paddingLeft: '18px', fontSize: '12px', color: 'var(--admin-text-secondary)' }}>
                                {specs.map((spec, specIdx) => <li key={`${idx}-${specIdx}`}>{spec}</li>)}
                              </ul>
                            )}
                          </div>
                        </div>
                        <strong style={{ fontSize: '14px', whiteSpace: 'nowrap' }}>
                          {Number.isFinite(total) ? `₹${total.toLocaleString('en-IN')}` : '—'}
                        </strong>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Order Total */}
              <div style={{
                background: 'var(--admin-bg)',
                border: '1px solid var(--admin-border)',
                borderRadius: '10px',
                padding: '16px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '14px', fontWeight: 600 }}>Total Amount</span>
                  <strong style={{ fontSize: '20px', color: 'var(--admin-accent)' }}>
                    ₹{(selectedOrder.total_amount || 0).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              {/* Order Status Management */}
              <div style={{ marginTop: '24px' }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 700 }}>
                  📋 Order Status & Fulfillment
                </h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <select 
                    className="admin-select"
                    value={orderStatusDraft}
                    onChange={(e) => setOrderStatusDraft(e.target.value)}
                    disabled={updatingOrderStatus}
                    style={{ flex: 1 }}
                  >
                    {ORDER_STATUSES.filter(s => s !== 'All').map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="admin-btn admin-btn-primary"
                    onClick={() => handleUpdateOrderStatus(selectedOrder.order_number, orderStatusDraft)}
                    disabled={updatingOrderStatus || orderStatusDraft === (selectedOrder.status || 'Order placed')}
                  >
                    Update
                  </button>
                  {updatingOrderStatus && (
                    <RefreshCw size={16} className="spin" style={{ color: 'var(--admin-accent)' }} />
                  )}
                </div>
                {['Pending', 'Order placed'].includes(selectedOrder.status || 'Order placed') && (
                  <button
                    className="admin-btn admin-btn-primary"
                    onClick={() => handleUpdateOrderStatus(selectedOrder.order_number, 'Approved')}
                    disabled={updatingOrderStatus}
                    style={{ marginTop: '12px' }}
                  >
                    <CheckCircle2 size={16} />
                    Approve Order
                  </button>
                )}
                <span style={{ 
                  display: 'block', 
                  marginTop: '8px', 
                  fontSize: '12px', 
                  color: 'var(--admin-text-muted)' 
                }}>
                  Update order status to keep customer informed
                </span>
              </div>
            </div>

            <div className="admin-modal-footer">
              <button className="admin-btn admin-btn-secondary" onClick={() => setSelectedOrder(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      , document.body)}

      {/* Customer Detail Modal - rendered via portal */}
      {selectedCustomer && createPortal(
        <div className="admin-modal-backdrop" onClick={() => setSelectedCustomer(null)}>
          <div className="admin-modal" style={{ maxWidth: '700px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  background: 'var(--admin-accent-glow)',
                  color: 'var(--admin-accent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '20px'
                }}>
                  {selectedCustomer.name[0].toUpperCase()}
                </div>
                <div>
                  <h3>{selectedCustomer.name}</h3>
                  <span style={{ fontSize: '13px', color: 'var(--admin-text-muted)' }}>
                    {selectedCustomer.email}
                  </span>
                </div>
              </div>
              <button className="admin-btn-icon" onClick={() => setSelectedCustomer(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="admin-modal-body">
              {/* Customer Stats */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '24px' }}>
                <div style={{
                  background: 'var(--admin-bg)',
                  border: '1px solid var(--admin-border)',
                  borderRadius: '10px',
                  padding: '16px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--admin-accent)' }}>
                    {selectedCustomer.orders.length}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--admin-text-muted)', marginTop: '4px' }}>
                    Total Orders
                  </div>
                </div>
                <div style={{
                  background: 'var(--admin-bg)',
                  border: '1px solid var(--admin-border)',
                  borderRadius: '10px',
                  padding: '16px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--admin-success)' }}>
                    ₹{selectedCustomer.totalSpent.toLocaleString('en-IN')}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--admin-text-muted)', marginTop: '4px' }}>
                    Total Spent
                  </div>
                </div>
                <div style={{
                  background: 'var(--admin-bg)',
                  border: '1px solid var(--admin-border)',
                  borderRadius: '10px',
                  padding: '16px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--admin-info)' }}>
                    ₹{selectedCustomer.orders.length ? Math.round(selectedCustomer.totalSpent / selectedCustomer.orders.length).toLocaleString('en-IN') : 0}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--admin-text-muted)', marginTop: '4px' }}>
                    Avg Order
                  </div>
                </div>
              </div>

              {/* Order History */}
              <div>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 700 }}>
                  📜 Purchase History ({selectedCustomer.orders.length})
                </h4>
                {selectedCustomer.orders.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '300px', overflowY: 'auto' }}>
                    {selectedCustomer.orders.map((order) => (
                      <div key={order.order_number} style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '12px',
                        background: 'var(--admin-bg)',
                        borderRadius: '8px',
                        border: '1px solid var(--admin-border-subtle)',
                        cursor: 'pointer'
                      }}
                      onClick={() => {
                        setSelectedCustomer(null)
                        openOrderDetails(order)
                      }}>
                        <div>
                          <strong style={{ display: 'block', fontSize: '13px', color: 'var(--admin-accent)' }}>
                            #{order.order_number}
                          </strong>
                          <span style={{ fontSize: '12px', color: 'var(--admin-text-muted)' }}>
                            {order.created_at 
                              ? new Date(order.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })
                              : '-'}
                          </span>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <strong style={{ display: 'block', fontSize: '14px' }}>
                            ₹{(order.total_amount || 0).toLocaleString('en-IN')}
                          </strong>
                          <span className={`admin-status-badge ${(order.status || '').toLowerCase().replace(/\s+/g, '')}`}
                            style={{ fontSize: '10px', marginTop: '4px' }}>
                            {order.status || 'Placed'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ 
                    textAlign: 'center', 
                    padding: '40px', 
                    background: 'var(--admin-bg)',
                    borderRadius: '8px',
                    color: 'var(--admin-text-muted)' 
                  }}>
                    No orders yet
                  </div>
                )}
              </div>
            </div>

            <div className="admin-modal-footer">
              <button className="admin-btn admin-btn-secondary" onClick={() => setSelectedCustomer(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      , document.body)}

      {/* Change Password Modal - portal */}
      {changePasswordOpen && createPortal(
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999
        }} onClick={(e) => { if (e.target === e.currentTarget) setChangePasswordOpen(false) }}>
          <div style={{
            background: 'var(--admin-card)', borderRadius: '14px', padding: '28px',
            width: '100%', maxWidth: '400px', border: '1px solid var(--admin-border)'
          }}>
            <h3 style={{ margin: '0 0 18px 0', fontSize: '17px', fontWeight: 700 }}>Change Password</h3>
            <form onSubmit={async (e) => {
              e.preventDefault()
              setCpError('')
              const vals = Object.fromEntries(new FormData(e.currentTarget))
              if (vals.new_password.length < 8) {
                setCpError('New password must be at least 8 characters.')
                return
              }
              if (vals.new_password !== vals.confirm_password) {
                setCpError('New passwords do not match.')
                return
              }
              setCpSubmitting(true)
              try {
                const res = await fetch(`${API}/api/admin/change-password`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                  body: JSON.stringify({ current_password: vals.current_password, new_password: vals.new_password })
                })
                const data = await res.json()
                if (!res.ok) throw new Error(data.detail || 'Failed to change password.')
                setChangePasswordOpen(false)
                showToastMsg('Password changed successfully')
              } catch (err) {
                setCpError(err.message)
              } finally {
                setCpSubmitting(false)
              }
            }} style={{ display: 'grid', gap: '14px' }}>
              <div className="admin-form-group">
                <label>Current Password</label>
                <PasswordField name="current_password" show={showCPCurrent}
                  onToggle={() => setShowCPCurrent(!showCPCurrent)}
                  placeholder="Current password" autoComplete="current-password" />
              </div>
              <div className="admin-form-group">
                <label>New Password</label>
                <PasswordField name="new_password" show={showCPNew}
                  onToggle={() => setShowCPNew(!showCPNew)}
                  placeholder="Min 8 characters" minLength={8} autoComplete="new-password" />
              </div>
              <div className="admin-form-group">
                <label>Confirm New Password</label>
                <PasswordField name="confirm_password" show={showCPConfirm}
                  onToggle={() => setShowCPConfirm(!showCPConfirm)}
                  placeholder="Repeat new password" autoComplete="new-password" />
              </div>
              {cpError && (
                <div style={{
                  padding: '10px 14px', background: 'var(--admin-danger-bg)',
                  border: '1px solid var(--admin-danger)', borderRadius: '8px',
                  color: 'var(--admin-danger)', fontSize: '13px'
                }}>
                  {cpError}
                </div>
              )}
              <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
                <button type="button" className="admin-btn admin-btn-secondary" style={{ flex: 1 }}
                  onClick={() => setChangePasswordOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn-primary" style={{ flex: 1 }}
                  disabled={cpSubmitting}>
                  {cpSubmitting ? 'Saving...' : 'Change Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      , document.body)}

      {toast && createPortal(
        <div className="admin-toast">
          <CheckCircle2 size={16} style={{ color: 'var(--admin-success)' }} />
          {toast}
        </div>
      , document.body)}
    </div>
  )
}

export default AdminApp
