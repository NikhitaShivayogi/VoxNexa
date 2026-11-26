import { ArrowLeft, Package, ShoppingBag } from 'lucide-react'

export default function OrdersPage({ orders = [], loading, onNavigate }) {
  return (
    <main className="dedicated-page orders-page" id="top">
      <button className="back-link" onClick={() => onNavigate('home')}><ArrowLeft size={16} /> Back home</button>
      <p className="modern-kicker">Your account</p>
      <h1>Order<br /><em>history.</em></h1>
      <p className="dedicated-lede">Review your purchases and track what happens next.</p>
      {loading ? <div className="dedicated-empty" aria-live="polite">Loading your orders...</div> : orders.length ? <div className="dedicated-order-list">{orders.map(order => <article className="dedicated-order-card" key={order.order_number}><div><span className="order-icon"><Package size={18} /></span><div><h2>{order.order_number}</h2><p>{order.created_at ? new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Recent order'}</p></div></div><strong>{order.status || 'Order placed'}</strong><span>₹{Number(order.total || order.total_amount || 0).toLocaleString('en-IN')}</span></article>)}</div> : <div className="dedicated-empty"><Package size={32} /><h2>No orders yet</h2><p>Your completed purchases will appear here.</p><button className="modern-primary" onClick={() => onNavigate('home')}><ShoppingBag size={16} /> Start shopping</button></div>}
    </main>
  )
}