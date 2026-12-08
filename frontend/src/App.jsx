import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import {
  ArrowRight, Bot, ChevronDown, Heart, LogOut, Menu, Mic, MicOff,
  CheckCircle, Package, Plus, Search, ShoppingBag, Sparkles, Star, UserRound,
  Volume2, X, Zap, Loader2
} from 'lucide-react'
import './App.css'
import './accessible-commerce.css'
import RegisterPage from './pages/RegisterPage'
import LoginPage    from './pages/LoginPage'
import ProfilePage  from './pages/ProfilePage'
import CartPage     from './pages/CartPage'
import ProductsPage from './pages/ProductsPage'
import CategoriesPage from './pages/CategoriesPage'
import VoiceAssistantPage from './pages/VoiceAssistantPage'
import OrdersPage from './pages/OrdersPage'

const API = import.meta.env.VITE_API_URL || ''

async function fetchEnglishDeliveryAddress(latitude, longitude) {
  const response = await fetch(`${API}/api/checkout/geocode`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept-Language': 'en-IN,en;q=0.9',
    },
    body: JSON.stringify({ latitude, longitude }),
  })

  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.detail || `Failed to convert location (HTTP ${response.status})`)
  }

  const address = typeof data.address === 'string' ? data.address.trim() : ''
  if (!address || /[\u0c80-\u0cff]/.test(address)) {
    throw new Error('No English delivery address was returned')
  }

  return address
}

async function fetchAllProducts(searchTerm = '') {
  const products = []
  let page = 1
  let hasMore = true

  while (hasMore) {
    const params = new URLSearchParams({ page: String(page), limit: '1000' })
    if (searchTerm.trim()) params.set('q', searchTerm.trim())

    const response = await fetch(`${API}/api/products?${params}`)
    if (!response.ok) {
      throw new Error(`Failed to load products (HTTP ${response.status})`)
    }

    const data = await response.json()
    if (!Array.isArray(data.items)) {
      throw new Error('Product response did not contain an items list')
    }

    products.push(...data.items)
    hasMore = Boolean(data.has_more) && data.items.length > 0
    page += 1
  }

  return products
}

/* ── English-only UI text ── */
const UI = {
  shop: 'Shop',
  discover: 'Discover',
  about: 'About',
  search: 'Search products',
  msg: 'Type or speak to Echo…',
  mic: 'Click to speak',
  listening: 'Listening…',
  connecting: 'Connecting VoxNexa…',
  error: 'Voice unavailable',
  greeting: 'Welcome to VoxNexa - your AI-powered voice shopping assistant! I can help you find products, manage your cart, and complete orders entirely by voice. Just tell me what you need!'
}

const CATEGORIES = [
  ['Electronics',    null,null,'🎧','Phones, headphones, gadgets'],
  ['Home & Kitchen', null,null,'🏠','Cookware, decor, essentials'],
  ['Personal Care',  null,null,'🧴','Beauty, wellness, self-care'],
  ['Education',      null,null,'📚','Books, learning, study essentials'],
]

/* ── voice flow definitions ── */
const FLOWS = {
  register: ['name','email'],
  login:    ['email'],
  checkout: ['gps_or_manual', 'building_details', 'address_confirm', 'payment_method', 'place_order'],
}
const FLOW_Q = {
  register:{
    name:    'Please say your full name.',
    email:   'Please say your email address slowly and clearly. For example: john at gmail dot com.',
  },
  login:{
    email:   'Please say your email address slowly and clearly. For example: john at gmail dot com.',
  },
  checkout:{
    gps_or_manual:   'Would you like to use GPS or enter your address manually? Say GPS or manual.',
    building_details:'Please say your building name, flat number, and nearest landmark.',
    address_confirm: 'Your address is {address}. Is this correct? Say yes or no.',
    payment_method:  'How would you like to pay? Say cash on delivery or UPI.',
    place_order:     'Ready to place your order for {amount} rupees with {payment}? Say confirm or cancel.',
  },
}

function normaliseEmail(s) {
  // First convert spoken words to email syntax
  let result = s.toLowerCase()
    .replace(/\s+at\s+/gi, '@')
    .replace(/\s+dot\s+/gi, '.')
    .replace(/\s+underscore\s+/gi, '_')
    .replace(/\s+hyphen\s+/gi, '-')
    .replace(/\s*,\s*/g, '')
    .replace(/\s+/g, '')

  // Strip any non-email characters (keeps only a-z 0-9 @ . _ - +)
  result = result.replace(/[^a-z0-9@._+\-]/g, '')

  // If there are multiple @ signs keep only the last valid one
  const parts = result.split('@')
  if(parts.length > 2) {
    result = parts.slice(0,-1).join('') + '@' + parts[parts.length-1]
  }

  return result
}

function cleanSpokenEmail(raw) {
  let s = raw.trim().toLowerCase()

  // Strip common spoken prefixes like "my email is" / "it's" etc.
  s = s
    .replace(/^(?:my\s+)?(?:email|e-?mail)(?:\s+address)?\s+is\s+/i, '')
    .replace(/^(?:it'?s|its|the email is|email is)\s+/i, '')
    .replace(/^(?:okay|ok|alright|sure|yes|yeah|um|uh)[,.\s]+/i, '')
    .trim()

  // If the speech API already gave us a proper email (very common), use it directly
  const directMatch = s.match(/[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/i)
  if (directMatch) return directMatch[0]

  // Convert spoken words → email characters (with flexible spacing)
  s = s
    .replace(/\s*\bat\b\s*/gi, '@')          // "at" → @ (case insensitive, flexible spacing)
    .replace(/\s*\bdot\b\s*/gi, '.')         // "dot" → .
    .replace(/\s*\bunderscore\b\s*/gi, '_')  // "underscore" → _
    .replace(/\s*\bhyphen\b\s*/gi, '-')      // "hyphen" → -
    .replace(/\s*\bdash\b\s*/gi, '-')        // "dash" → -
    .replace(/\s*\bperiod\b\s*/gi, '.')      // "period" → .
    .replace(/\bcomma\b/gi, '')              // remove spoken commas
    .replace(/,/g, '')                       // remove actual commas
    .replace(/\s+/g, '')                     // remove remaining spaces
    .replace(/[^a-z0-9@._+\-]/gi, '')        // strip anything not email-safe (case insensitive)

  // Try to find an email-like pattern after conversion
  const convertedMatch = s.match(/[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/i)
  if (convertedMatch) return convertedMatch[0]

  // Fallback: detect "username gmail" or "username gmail com" style (no "at")
  const noAtMatch = raw.toLowerCase().match(
    /^([a-z0-9._+\-]+)\s+(?:at\s+)?([a-z0-9\-]+)\s+(?:dot\s+)?([a-z]{2,})$/i
  )
  if (noAtMatch) {
    return `${noAtMatch[1].replace(/\s/g,'')}@${noAtMatch[2]}.${noAtMatch[3]}`
  }

  // Last resort: return whatever we have (user can correct manually)
  return s
}

function cleanSpokenField(field, text) {
  // Strip leading filler words
  let clean = text.trim()
    .replace(/^(?:okay|ok|alright|sure|yes|yeah|um|uh)[,.\s]+/i, '')
    .replace(/[.!?]+$/, '')
    .trim()

  // Strip common spoken prefixes.
  const prefixes = {
    name:     /^(?:my\s+|the\s+)?(?:full\s+)?name\s+is\s+/i,
    email:    /^(?:my\s+|the\s+)?(?:email|e-?mail)(?:\s+address)?\s+is\s+/i,
    address:  /^(?:my\s+|the\s+)?(?:full\s+)?(?:delivery\s+)?address\s+is\s+/i,
  }
  if(prefixes[field]) clean = clean.replace(prefixes[field], '')
  clean = clean.replace(/^(?:it'?s|its|is)\s+/i, '').trim()

  // For email: use the robust cleanSpokenEmail function
  if(field === 'email') {
    return cleanSpokenEmail(clean)
  }

  return clean.trim()
}

function cleanSpokenQuery(text) {
  if (!text) return ''
  let s = text.toLowerCase().trim()
  s = s.replace(/^(?:hey\s+echo|hi\s+echo|echo)\s+/i, '')
  s = s.replace(/^(?:i\s+want\s+to\s+(?:search\s+for|shop\s+for|shop|buy|find|look\s+for|see|get)|search\s+for|look\s+for|show\s+me|find\s+me|can\s+you\s+find|can\s+you\s+show\s+me|please\s+show\s+me|please\s+search\s+for|i\s+need|i\s+am\s+looking\s+for|do\s+you\s+have|i\s+would\s+like\s+to\s+(?:buy|find|see)|show\s+all|show)\s+(?:a\s+|an\s+|the\s+|some\s+)?/i, '')
  s = s.replace(/\s*(?:please|products?|items?|options?|for\s+me)$/i, '')
  return s.trim() || text.trim()
}

// ✅ REMOVED: Let Gemini AI handle all intent detection instead of frontend pattern matching
// This allows users to speak naturally in any way they want

function ProductGallery({ product }) {
  const images = (product.images?.length ? product.images : [product.image]).filter(Boolean)
  const [activeImage, setActiveImage] = useState(0)
  useEffect(() => { setActiveImage(0) }, [product.id])
  return (
    <div className="product-gallery">
      <div className="product-gallery-main">
        <img src={images[activeImage]} alt={`${product.name}, image ${activeImage + 1} of ${images.length}`} />
      </div>
      {images.length > 1 && (
        <div className="product-gallery-thumbs" aria-label="Product images">
          {images.slice(0, 5).map((image, index) => (
            <button key={image} className={index === activeImage ? 'gallery-thumb active' : 'gallery-thumb'}
              onClick={() => setActiveImage(index)} aria-label={`Show product image ${index + 1}`} aria-pressed={index === activeImage}>
              <img src={image} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ══════════════════════════════════════════
   APP
══════════════════════════════════════════ */
export default function App() {
  /* routing — page: 'home'|'register'|'login'|'profile'|'cart' */
  const [page, setPage] = useState(() => {
    const h = window.location.hash.replace('#/','') || 'home'
    return ['register','login','profile','cart','products','categories','orders','assistant'].includes(h) ? h : 'home'
  })

  const nav = useCallback((p) => {
    // If navigating away from cart while checkout is active, close the checkout UI
    if (p !== 'cart' && checkoutOpenRef.current) {
      closeCheckoutUI()
    }
    setPage(p)
    window.history.pushState(null,'',`#/${p === 'home' ? '' : p}`)
    window.scrollTo(0,0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[])

  /* browser back/forward */
  useEffect(() => {
    const onPop = () => {
      const h = window.location.hash.replace('#/','') || 'home'
      const p = ['register','login','profile','cart','products','categories','orders','assistant'].includes(h) ? h : 'home'
      // Reset checkout if navigating away from cart via browser back
      if (p !== 'cart' && checkoutOpenRef.current) {
        closeCheckoutUI()
      }
      setPage(p)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  },[])

  const [products, setProducts]             = useState([])
  const [query, setQuery]                   = useState('')
  const [searchResults, setSearchResults]   = useState(null)   /* null = standard catalog, Array = search results */
  const [searchQuery, setSearchQuery]       = useState('')
  const [lastSpokenOptions, setLastSpokenOptions] = useState([])
  const [activeProduct, setActiveProduct]   = useState(null)
  const [toast, setToast]                   = useState(null)
  const toastTimerRef                       = useRef(null)
  const [activeCategory, setActiveCategory] = useState('All')
  const [cart, setCart]                     = useState([])
  const [wishlist, setWishlist]             = useState([])
  const [orders, setOrders]                 = useState([])
  const [ordersLoading, setOrdersLoading]   = useState(false)
  const [user, setUser]                     = useState(() => JSON.parse(window.sessionStorage.getItem('voxnexa-user')||'null'))
  const [pendingProduct, setPendingProduct] = useState(null)
  const [selected, setSelected]             = useState(null)   /* quick-view product */
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    if (!mobileMenuOpen) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setMobileMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [mobileMenuOpen])

  /* toast helper */
  const showToast = useCallback((title, sub, actionLabel, onAction) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ title, sub, actionLabel, onAction, id: Date.now() })
    toastTimerRef.current = setTimeout(() => { setToast(null) }, 4000)
  }, [])

  /* voice */
  const [listening, setListening]     = useState(false)
  const [voiceStatus, setVoiceStatus] = useState('idle')
  const [messages, setMessages]       = useState([])
  const [lastEchoMsg, setLastEchoMsg] = useState('')

  /* voice flow */
  const [voiceFlow, setVoiceFlow] = useState(null)
  const [flowStep, setFlowStep]   = useState(0)
  const flowData    = useRef({})
  const voiceFlowRef = useRef(null)
  const flowStepRef  = useRef(0)
  const flowArmedRef = useRef(false)
  const productsJustShownRef = useRef(false)
  const lastSpokenOptionsRef = useRef([])  // ✅ PERSIST options in ref - won't be cleared by re-renders
  const lastSpokenOrdersRef = useRef([])   // orders shown as options via voice

  /* voice-collected fields passed to page forms */
  const [voiceFields, setVoiceFields]   = useState({})   /* { name, email, address } */
  const [voiceAddress, setVoiceAddress] = useState('')

  /* ── unified checkout state (driven by App.jsx voice flow) ── */
  const [checkoutOpen, setCheckoutOpen]     = useState(false) /* true while full-screen checkout UI is open */
  const checkoutOpenRef = useRef(false)
  /* checkoutStep: 'gps_or_manual' | 'manual_address' | 'building_details' | 'address_confirm' | 'payment_method' | 'place_order' */
  const [checkoutStep, setCheckoutStep]     = useState('gps_or_manual')
  const checkoutStepRef = useRef('gps_or_manual')
  const [checkoutData, setCheckoutData]     = useState({ streetAddress:'', building:'', fullAddress:'', payment:'cod' })
  const checkoutDataRef = useRef(checkoutData)
  const [ordered, setOrdered]               = useState(null)
  const [checkoutError, setCheckoutError]   = useState('')
  const [placing, setPlacing]               = useState(false)
  const searchAbortRef = useRef(null) /* abort controller for in-flight AI searches */

  /* refs for use in closures */
  const micTracksRef          = useRef([])   // mic audio tracks — muted while Echo speaks
  const hasAutoStarted        = useRef(false)
  const startListeningRef     = useRef(null)
  const messagesEndRef        = useRef(null)
  const userRef               = useRef(null)
  const cartRef               = useRef([])
  const cartCountRef          = useRef(0)
  const ordersRef             = useRef([])
  const productsRef           = useRef([])
  const pageRef               = useRef(page)

  useEffect(()=>{ userRef.current   = user    },[user])
  useEffect(()=>{ ordersRef.current = orders  },[orders])
  useEffect(()=>{ productsRef.current = products },[products])
  useEffect(()=>{ cartRef.current = cart; cartCountRef.current = cart.reduce((s,i)=>s+i.quantity,0) },[cart])
  useEffect(()=>{ pageRef.current = page }, [page])
  useEffect(()=>{ voiceFlowRef.current = voiceFlow },[voiceFlow])
  useEffect(()=>{ flowStepRef.current  = flowStep  },[flowStep])
  useEffect(()=>{ checkoutOpenRef.current = checkoutOpen },[checkoutOpen])
  useEffect(()=>{ checkoutStepRef.current = checkoutStep },[checkoutStep])
  useEffect(()=>{ checkoutDataRef.current = checkoutData },[checkoutData])
  useEffect(()=>{ messagesEndRef.current?.scrollIntoView({behavior:'smooth'}) },[messages])
  /* load products */
  useEffect(()=>{
    let active = true
    fetchAllProducts()
      .then(items => { if (active) setProducts(items) })
      .catch(error => console.error('Failed to load products:', error))
    return () => { active = false }
  },[])

  /* load cart + orders AFTER products are loaded */
  useEffect(()=>{
    if(!user || !products.length) return // Wait for products to load first
    
    const token = window.sessionStorage.getItem('voxnexa-token')
    const h = { Authorization:`Bearer ${token}` }
    
    // ✅ PHASE 3: Defer cart loading by 500ms to let page settle after login
    // This prevents heavy re-renders from interrupting speech synthesis
    const loadTimer = setTimeout(() => {
      setOrdersLoading(true)
      
      // Load cart + orders in parallel
      Promise.all([
        fetch(`${API}/api/cart?user_id=${encodeURIComponent(user.id)}`,   {headers:h})
          .then(r => {
            if (!r.ok) throw new Error(`Cart fetch failed: ${r.status}`)
            return r.json()
          })
          .catch(err => {
            console.error('Failed to load cart:', err)
            return { user_id: user.id, items: [] }
          }),
        fetch(`${API}/api/orders?user_id=${encodeURIComponent(user.id)}`, {headers:h})
          .then(r => {
            if (!r.ok) throw new Error(`Orders fetch failed: ${r.status}`)
            return r.json()
          })
          .catch(err => {
            console.error('Failed to load orders:', err)
            return { items: [] }
          }),
      ]).then(([cd,od])=>{
        // ENRICH cart items immediately with product data
        const cartItems = (cd.items || []).map(i => {
          const foundProduct = products.find(p => p.id === i.product_id)
          if (!foundProduct) {
            console.warn(`⚠️ Product not found for cart item: ${i.product_id}`)
            return null
          }
          return {product: foundProduct, quantity: i.quantity}
        }).filter(Boolean) // Remove any null items
        
        console.log('📦 Loaded and enriched cart:', cartItems)
        setCart(cartItems)
        setOrders(od.items||[])
      }).finally(()=>setOrdersLoading(false))
    }, 500)  // ← 500ms delay gives speech time to start

    return () => clearTimeout(loadTimer)
  },[user, products])

  /* auto-start voice on first load */
  useEffect(()=>{
    if(hasAutoStarted.current) return

    // If a user is already signed in, avoid the generic home-page greeting
    // because the login success message already speaks a welcome.
    if (user && page === 'home') {
      console.log('🔇 Suppressing generic home greeting for signed-in user')
      hasAutoStarted.current = true
      setTimeout(() => startListeningRef.current?.(), 0)
      return
    }

    // Don't speak greeting on auth pages - let the flow handle it
    if (['login', 'register', 'cart', 'checkout'].includes(page)) {
      console.log('🔇 Skipping greeting on', page, 'page - flow will handle voice prompt')
      hasAutoStarted.current = true
      setTimeout(() => startListeningRef.current?.(), 0)
      return
    }
    
    hasAutoStarted.current = true
    const greet = UI.greeting
    setMessages([{ from:'ai', text:greet, id:Date.now() }])
    setLastEchoMsg(greet)
    
    // Speak greeting, then auto-start mic for continuous listening
    speakWithBrowser(greet, () => {
      console.log('✅ Greeting complete. Auto-starting mic for continuous listening...')
      setTimeout(() => startListeningRef.current?.(), 500)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[page, user])

  const filteredProducts = useMemo(()=>
    products.filter(p=>{
      const ok = activeCategory==='All'||p.category===activeCategory
      if(!query.trim()) return ok
      const cleanQ = cleanSpokenQuery(query).toLowerCase()
      const words = cleanQ.split(/\s+/).filter(Boolean)
      const targetStr = `${p.name} ${p.brand} ${p.category} ${p.description||''}`.toLowerCase()
      const matchesWord = words.some(w => targetStr.includes(w))
      return ok && matchesWord
    }),
    [activeCategory,products,query]
  )
  const cartTotal = cart.reduce((s,i)=>s+(i.product?.price||0)*i.quantity,0)
  const cartCount = cart.reduce((s,i)=>s+i.quantity,0)

  /* ── helpers ── */
  const pushAI   = useCallback(text=>{ setMessages(m=>[...m,{from:'ai',  text,id:Date.now()+Math.random()}]); setLastEchoMsg(text) },[])
  const pushUser = useCallback(text=>  setMessages(m=>[...m,{from:'user',text,id:Date.now()+Math.random()}]),[])

  /* Fetch AI-generated welcome message with 2-second timeout */
  async function fetchAIWelcome(userName, isNewUser) {
    try {
      const prompt = isNewUser 
        ? `Generate a warm, enthusiastic welcome message (max 2 sentences) for a new user named ${userName} who just registered at VoxNexa, a voice-powered shopping assistant. Make it exciting and mention they can shop by voice.`
        : `Generate a friendly welcome back message (max 2 sentences) for ${userName} who just logged into VoxNexa. Make it personal and encouraging.`
      
      // ✅ TIMEOUT: If Gemini takes >2 seconds, fall back immediately
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Welcome message timeout')), 2000)
      )

      const fetchPromise = fetch(`${API}/api/assistant/stream?user_id=${encodeURIComponent(userRef.current?.id || '')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          language: 'en',
          conversation_id: userRef.current?.id,
          current_page: 'auth'
        }),
      })

      const response = await Promise.race([fetchPromise, timeoutPromise])

      if (!response.ok) throw new Error('AI welcome failed')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let accumulatedText = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              if (data.type === 'text') {
                accumulatedText += data.text
              }
            } catch (e) {}
          }
        }
      }

      return accumulatedText.trim() || (isNewUser 
        ? `Welcome to VoxNexa, ${userName}! Your account is ready. Let's start shopping!`
        : `Welcome back, ${userName}! Ready to shop?`)
    } catch (error) {
      console.error('AI welcome error or timeout:', error)
      throw error
    }
  }

  /* Gemini answers are spoken locally by the browser. */
  function echoSay(text) {
    pushAI(text)
    speakWithBrowser(text, () => {
      if (!flowBlockedRef.current && !voiceFlowRef.current) startListening()
    })
  }

  const speechQueueRef = useRef([])
  const speechInProgressRef = useRef(false)
  const speechCompletedRef = useRef(false)

  // ✅ PROMISE-BASED SPEECH SYNTHESIS: Returns Promise that resolves when speech completes
  function speakWithBrowser(text, onEnd) {
    return new Promise((resolve) => {
      if(!text || !text.trim()) {
        onEnd?.()
        if (!flowBlockedRef.current) startListening()
        resolve()
        return
      }

      // Normalize text for better speech (fix email addresses)
      let speakableText = text
        .replace(/@/g, ' at ')           // bob@gmail.com → bob at gmail.com
        .replace(/\.com/g, ' dot com')   // .com → dot com
        .replace(/\.in/g, ' dot in')     // .in → dot in
        .replace(/\.org/g, ' dot org')   // .org → dot org
        .replace(/\.net/g, ' dot net')   // .net → dot net
        .replace(/₹/g, ' rupees ')       // ₹ → rupees

      const item = { text: speakableText, onEnd, resolve }

      if (speechInProgressRef.current) {
        console.log('📚 Queuing speech (already speaking)')
        speechQueueRef.current.push(item)
        return
      }

      if(!('speechSynthesis' in window)) { 
        onEnd?.()
        if (!flowBlockedRef.current) startListening()
        resolve()
        return 
      }
      
      speechInProgressRef.current = true
      setVoiceStatus('speaking') // Show that Echo is speaking

      // CRITICAL FIX: STOP speech recognition completely when Echo speaks
      if (recognitionRef.current) {
        console.log('🛑 Stopping mic before Echo speaks')
        recognitionRef.current.stop()
        recognitionRef.current = null
        setListening(false)
      }
      
      const targetLang = 'en-IN'  // English only
      const utt = new SpeechSynthesisUtterance(speakableText)
      utt.lang = targetLang
      utt.rate = 0.92

      const voices = window.speechSynthesis.getVoices()
      if (voices.length) {
        const prefix = targetLang.split('-')[0]
        const match = voices.find(v => v.lang === targetLang) || voices.find(v => v.lang.startsWith(prefix) || v.lang.replace('_', '-').startsWith(prefix))
        if (match) utt.voice = match
      }

      const finishCurrentSpeech = () => {
        console.log('✅ VoxNexa finished speaking (marked as completed)')
        speechCompletedRef.current = true  // ← CRITICAL: Mark completion
        speechInProgressRef.current = false
        setVoiceStatus('idle')
        onEnd?.()
        resolve()  // ← CRITICAL: Resolve Promise so awaiter continues

        const next = speechQueueRef.current.shift()
        if (next) {
          console.log('📚 Continuing queued speech response')
          speakWithBrowser(next.text, next.onEnd).then(() => next.resolve?.())
          return
        }
        if (!flowBlockedRef.current) {
          console.log('🎤 VoxNexa done - restarting the mic')
          startListening()
        }
      }

      utt.onend = finishCurrentSpeech
      
      utt.onerror = () => {
        console.log('❌ Echo speech error')
        finishCurrentSpeech()
      }
      
      // Store current utterance for interruption
      window.currentUtterance = utt
      console.log('🗣️ VoxNexa speaking:', speakableText.substring(0, 50) + '...')
      window.speechSynthesis.speak(utt)
    })
  }
  
  // Function to interrupt AI speech when user starts talking
  function interruptSpeech() {
    if (window.speechSynthesis.speaking) {
      console.log('🛑 Interrupting Echo speech')
      window.speechSynthesis.cancel()
      speechInProgressRef.current = false
      setVoiceStatus('idle')
      return true
    }
    return false
  }

  // Display full product details with voice
  function displayProductDetails(product, optionNumber) {
    if (!product) return
    
    // Open the product detail modal and narrate it immediately for screen-reader / voice accessibility
    setSelected(product)
    setActiveProduct(product)
    
    // Build comprehensive product details message
    let reply = ``
    
    // Title and option number
    if (optionNumber) {
      reply += `Option ${optionNumber}: `
    }
    reply += `${product.name}. `
    
    // Brand
    if (product.brand) {
      reply += `By ${product.brand}. `
    }
    
    // Description
    if (product.description) {
      reply += `${product.description}. `
    }
    
    // Price
    reply += `Price: ₹${product.price?.toLocaleString('en-IN')}. `
    
    // Original price and discount
    if (product.original_price && product.original_price > product.price) {
      const discount = Math.round(((product.original_price - product.price) / product.original_price) * 100)
      reply += `Original price ₹${product.original_price?.toLocaleString('en-IN')}, saving ${discount}%. `
    }
    
    // Stock status
    if (product.stock !== undefined) {
      reply += product.stock > 0 ? 'In stock. ' : 'Out of stock. '
    }
    
    // Rating
    if (product.rating) {
      reply += `Rated ${product.rating} stars with ${product.reviews || 'many'} reviews. `
    }
    
    // Specifications
    if (product.specs && product.specs.length > 0) {
      reply += `Specifications: `
      reply += product.specs.slice(0, 3).join('. ') + '. '
    }
    
    // Call to action
    reply += `Say "add to cart" to buy this product, or "back" to return to results.`
    
    // Speak and display
    console.log('📦 Showing product details:', product.name)
    speakWithBrowser(reply, () => startListening())
    setMessages(m => [...m, { from: 'ai', text: reply, id: Date.now() }])
  }


  async function syncCart(next) {
    if(!userRef.current) return false
    const token = window.sessionStorage.getItem('voxnexa-token')
    
    try {
      // Filter to only items with product data, map to product_id/quantity format
      const itemsToSync = next
        .filter(i => i.product && i.product.id)
        .map(i=>({product_id:i.product.id,quantity:i.quantity}))
      
      const response = await fetch(`${API}/api/cart?user_id=${encodeURIComponent(userRef.current.id)}`,{
        method:'PUT',
        headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
        body:JSON.stringify({items:itemsToSync}),
      })
      
      if (!response.ok) {
        console.error(`Failed to sync cart: HTTP ${response.status}`)
        return false
      }
      
      const data = await response.json()
      console.log('✅ Cart synced:', data)
      return true
    } catch (err) {
      console.error('❌ Error syncing cart:', err)
      return false
    }
  }

  function promptGuestSignIn(message) {
    pushAI(message)
    speakWithBrowser(message, () => startListening())
    nav('login')
  }

  function addToCart(product, shouldSpeak = true) {
    if(!product) return false
    if(product.stock === 0) {
      const message = `${product.name} is out of stock.`
      pushAI(message)
      speakWithBrowser(message, () => startListening())
      return false
    }
    if(!userRef.current) {
      setPendingProduct(product)
      setSelected(null)
      promptGuestSignIn("You're browsing as a guest. Please sign in to buy this product. I'll take you to sign in now.")
      return false
    }
    
    setCart(items=>{
      const next = items.some(i=>i.product.id===product.id)
        ? items.map(i=>i.product.id===product.id?{...i,quantity:i.quantity+1}:i)
        : [...items,{product,quantity:1}]
      
      // Sync to server and show feedback
      syncCart(next).then(success => {
        if (!success) {
          showToast('Warning', 'Failed to save cart to server', 'Retry', () => syncCart(next))
        }
      })
      
      return next
    })
    setActiveProduct(product)
    // Close the product modal after adding to cart
    setSelected(null)
    showToast('Added to your bag!', product.name, 'View bag', () => nav('cart'))
    if(shouldSpeak) {
      echoSay(`${product.name} added to your bag!`)
    }
    return true
  }

  function updateQuantity(id,amt) {
    setCart(items=>{ 
      const next=items.map(i=>(i.product?.id===id||i.product_id===id)?{...i,quantity:Math.max(1,i.quantity+amt)}:i)
      syncCart(next)
      return next 
    })
  }
  function removeFromCart(id) {
    setCart(items=>{ 
      const next=items.filter(i=>(i.product?.id!==id&&i.product_id!==id))
      syncCart(next)
      return next 
    })
  }
  function toggleWishlist(id) {
    setWishlist(items=>items.includes(id)?items.filter(i=>i!==id):[...items,id])
  }

  /* ── auth ── */
  async function doRegister({name, email}) {
    if(!name?.trim()) throw new Error('Name is required')
    if(!email?.includes('@')) throw new Error('Valid email is required')
    
    const r = await fetch(`${API}/api/auth/register`, {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), language: 'en' }),
    })
    const text = await r.text()
    let d
    try { d = JSON.parse(text) } catch { throw new Error('Server returned an invalid response. Please try again.') }
    if(!r.ok) throw new Error(d.detail || 'Registration failed')
    
    // ✅ PHASE 2: Fetch welcome BEFORE finishing login
    let welcomeMsg = null
    try {
      welcomeMsg = await fetchAIWelcome(d.user.name, true)
      console.log('✅ Welcome message fetched before registration completed')
    } catch (err) {
      console.warn('Welcome fetch failed, will use fallback:', err.message)
      welcomeMsg = null  // Will use fallback below
    }

    // ✅ NOW finish login
    finishLogin(d)
    nav('home')
    
    // ✅ PHASE 1: Use pre-fetched welcome or fallback, await speech completion
    if (welcomeMsg) {
      pushAI(welcomeMsg)
      await speakWithBrowser(welcomeMsg)  // ← CRITICAL: Wait for speech to complete
      startListening()  // Start mic AFTER speech is 100% done
    } else {
      const fallback = `Welcome to VoxNexa, ${d.user.name}! Your account is ready. Let's start shopping - try saying "show me headphones" or "find notebooks".`
      pushAI(fallback)
      await speakWithBrowser(fallback)  // ← CRITICAL: Wait for speech to complete
      startListening()  // Start mic AFTER speech is 100% done
    }
  }

  async function doLogin({email}) {
    try {
      // Normalize email like doRegister does
      const normalizedEmail = email.trim().toLowerCase()
      
      // ✅ FIX: Add fetch timeout to prevent hanging indefinitely
      const fetchWithTimeout = (url, options, timeout = 5000) => {
        return Promise.race([
          fetch(url, options),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Login request timeout')), timeout)
          )
        ])
      }
      
      const r = await fetchWithTimeout(`${API}/api/auth/login`, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({email: normalizedEmail}),
      }, 5000)
      
      const d = await r.json().catch(()=>({}))
      if(!r.ok || !d.token || !d.user) throw new Error(d.detail||'Email not found or login failed')
      
      // ✅ Finish login IMMEDIATELY without waiting for AI welcome
      finishLogin(d)
      nav('home')
      
      // ✅ Use simple welcome template, don't wait for AI during login
      const fallback = `Welcome back, ${d.user.name}! Ready to shop? Try saying "show me headphones" or "find notebooks".`
      pushAI(fallback)
      
      // ✅ FIX: Add timeout to speech synthesis to prevent indefinite hang
      // If browser speech API fails to invoke onend/onerror callbacks, don't block forever
      try {
        await Promise.race([
          speakWithBrowser(fallback),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Speech synthesis timeout')), 5000)
          )
        ])
      } catch (speechError) {
        // Speech timed out or failed - continue anyway, don't block login
        console.warn('Speech synthesis did not complete, continuing with login:', speechError.message)
      }
      
      startListening()  // Start mic regardless of speech completion
      
      return d
    } catch (error) {
      nav('login')
      throw error
    }
  }

  function finishLogin(d) {
    setUser(d.user)
    hasAutoStarted.current = true
    window.sessionStorage.setItem('voxnexa-user',JSON.stringify(d.user))
    window.sessionStorage.setItem('voxnexa-token',d.token)
    setVoiceFields({})  // Clear voice fields after successful login
    setVoiceAddress('')
    if(pendingProduct) { setTimeout(()=>addToCart(pendingProduct),200); setPendingProduct(null) }
  }

  function logout() {
    cancelFlow()
    setUser(null); setCart([]); setOrders([])
    window.sessionStorage.removeItem('voxnexa-user')
    window.sessionStorage.removeItem('voxnexa-token')
    setVoiceFields({}); setVoiceAddress('')
    nav('home')
    // Speak after navigation so the page has changed
    setTimeout(() => speakWithBrowser('You have been signed out. You are now on the home page.', () => startListening()), 300)
    pushAI('You have been signed out.')
  }

  /* ── order ── */
  async function placeOrder(address, paymentMethod = 'cod') {
    const r = await fetch(`${API}/api/orders?user_id=${encodeURIComponent(userRef.current.id)}`,{
      method:'POST',
      headers:{'Content-Type':'application/json',Authorization:`Bearer ${window.sessionStorage.getItem('voxnexa-token')}`},
      body:JSON.stringify({address_id:address,payment_method:paymentMethod,confirmed:true}),
    })
    const d = await r.json()
    if(!r.ok) throw new Error(d.detail||'Order failed')
    setCart([]); setOrders(o=>[d,...o])
    echoSay(`Order ${d.order_number} placed with ${paymentMethod === 'cod' ? 'Cash on Delivery' : paymentMethod.toUpperCase()}!`)
    return d
  }
  
  /* ════════════════════════════════════════
     UNIFIED CHECKOUT — one voice, one mic
     All checkout steps are handled here with
     speakWithBrowser() and the main mic.
  ════════════════════════════════════════ */
  const CHECKOUT_STEPS = ['gps_or_manual', 'building_details', 'address_confirm', 'payment_method', 'place_order']

  function updateCheckoutData(patch) {
    checkoutDataRef.current = { ...checkoutDataRef.current, ...patch }
    setCheckoutData(checkoutDataRef.current)
  }

  function setCheckoutStepTo(step) {
    checkoutStepRef.current = step
    setCheckoutStep(step)
  }

  function paymentLabel(method) {
    return method === 'upi' ? 'UPI' : 'Cash on Delivery'
  }

  /* Ask a checkout question with the SAME voice used everywhere else,
     then arm the flow and restart the MAIN mic. */
  function askCheckoutQuestion(question) {
    flowBlockedRef.current = true
    flowArmedRef.current = false
    pushAI(question)
    setTimeout(() => {
      speakWithBrowser(question, () => {
        flowBlockedRef.current = false
        flowArmedRef.current = true
        console.log('✅ Checkout flow armed — main mic starting')
        startListening()
      })
    }, 250)
  }

  function closeCheckoutUI() {
    checkoutOpenRef.current = false
    setCheckoutOpen(false)
    cancelFlow()
    setOrdered(null)
    setCheckoutError('')
  }

  /* ── Step 1a: GPS ── */
  function runCheckoutGPS() {
    if (!('geolocation' in navigator)) {
      setCheckoutError('Location services are not available. Please enter your address manually.')
      setCheckoutStepTo('gps_or_manual')
      askCheckoutQuestion('Location services are not available. Please say manual to enter your address manually.')
      return
    }
    setCheckoutError('')
    flowBlockedRef.current = true
    flowArmedRef.current = false
    stopVoice()
    const msg = 'Getting your current location. Please wait.'
    pushAI(msg)
    speakWithBrowser(msg)
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords
        console.log('📍 Checkout GPS:', latitude, longitude)
        try {
          const address = await fetchEnglishDeliveryAddress(latitude, longitude)
          console.log('🏠 Checkout address:', address)
          updateCheckoutData({ streetAddress: address, mode: 'gps' })
          setCheckoutStepTo('building_details')
          askCheckoutQuestion(`Got your location: ${address}. Now please say your building name, flat number, and nearest landmark.`)
        } catch (err) {
          console.error('Reverse geocoding failed:', err)
          setCheckoutError('Could not convert your location. Please enter your address manually.')
          setCheckoutStepTo('gps_or_manual')
          askCheckoutQuestion('Sorry, I could not convert your location into an address. Say manual to enter your address manually, or GPS to try again.')
        }
      },
      (error) => {
        console.error('Geolocation error:', error)
        setCheckoutError('Could not access your location. Please enter your address manually.')
        setCheckoutStepTo('gps_or_manual')
        askCheckoutQuestion('Sorry, I could not access your location. Say manual to enter your address manually, or GPS to try again.')
      }
    )
  }

  /* ── Step 1b: manual address ── */
  function goCheckoutManual() {
    setCheckoutError('')
    setCheckoutStepTo('manual_address')
    askCheckoutQuestion('Please say your street address, or type it below and press Continue.')
  }

  /* Street address captured (spoken or typed) → building details */
  function acceptStreetAddress(address) {
    const addr = (address || '').trim()
    if (!addr || addr.length < 5) {
      setCheckoutError('Please say or type your street address first.')
      askCheckoutQuestion('Your street address is too short. Please say your complete street address, including house number, street, city, and postal code.')
      return false
    }
    setCheckoutError('')
    updateCheckoutData({ streetAddress: addr, mode: 'manual' })
    setCheckoutStepTo('building_details')
    askCheckoutQuestion('Got it. Now please say your building name, flat number, and nearest landmark.')
    return true
  }

  /* Building details captured (spoken or typed) → address confirm */
  function acceptBuildingDetails(details) {
    const bld = (details || '').trim()
    if (!bld || bld.length < 3) {
      setCheckoutError('Please add your building name, flat number, or landmark.')
      askCheckoutQuestion('Please say your building name, flat number, and nearest landmark.')
      return false
    }
    setCheckoutError('')
    const street = checkoutDataRef.current.streetAddress
    const full = street ? `${street} — ${bld}` : bld
    updateCheckoutData({ building: bld, fullAddress: full })
    setCheckoutStepTo('address_confirm')
    askCheckoutQuestion(`Your delivery address is: ${full}. Is this correct? Say yes or no.`)
    return true
  }

  /* Address confirmed → payment */
  function acceptAddressConfirm() {
    setCheckoutError('')
    setCheckoutStepTo('payment_method')
    askCheckoutQuestion('How would you like to pay? Say cash on delivery or UPI.')
  }

  /* Payment selected (voice, radio or default) → final confirm */
  function acceptPaymentMethod(method) {
    const normalized = method === 'upi' ? 'upi' : 'cod'
    setCheckoutError('')
    updateCheckoutData({ payment: normalized })
    setCheckoutStepTo('place_order')
    const cartItems = cartRef.current || []
    const total = cartItems.reduce((sum, item) => sum + (item.product.price * item.quantity), 0)
    const question = FLOW_Q.checkout.place_order
      .replace('{amount}', total.toLocaleString('en-IN'))
      .replace('{payment}', paymentLabel(normalized))
    askCheckoutQuestion(question)
  }

  /* ── Place the order (voice confirm or button) ── */
  async function submitCheckoutOrder() {
    if (flowSubmittedRef.current) return
    flowSubmittedRef.current = true
    setCheckoutError('')
    setPlacing(true)
    const { fullAddress, payment } = checkoutDataRef.current
    try {
      const result = await placeOrder(fullAddress, payment)
      console.log('✅ Order placed:', result.order_number)
      setOrdered(result)
      setVoiceFlow(null); setFlowStep(0)
      voiceFlowRef.current = null; flowStepRef.current = 0
      flowArmedRef.current = false; flowBlockedRef.current = false
      setPlacing(false)
      flowSubmittedRef.current = false
      // CartPage shows the success screen; speech comes from placeOrder()
      startListening()
    } catch (err) {
      console.error('Order failed:', err)
      setPlacing(false)
      flowSubmittedRef.current = false
      setCheckoutError(err.message || 'Failed to place order. Please try again.')
      askCheckoutQuestion(`Sorry, the order failed. ${err.message || ''} Say confirm to try again, or cancel to go back to your cart.`)
    }
  }

  /* ── Cancel checkout (voice or button) ── */
  function cancelCheckout() {
    cancelFlow()
    closeCheckoutUI()
    nav('cart')
    speakWithBrowser('Checkout cancelled. You are back at your cart.', () => startListening())
    pushAI('Checkout cancelled.')
  }

  /* ── Back one step (button fallback — same flow, same voice) ── */
  function checkoutStepBack() {
    const step = checkoutStepRef.current
    const total = (cartRef.current || []).reduce((sum, item) => sum + (item.product.price * item.quantity), 0)
    const prev = {
      manual_address:   'gps_or_manual',
      building_details: checkoutDataRef.current.mode === 'manual' ? 'manual_address' : 'gps_or_manual',
      address_confirm: 'building_details',
      payment_method:  'address_confirm',
      place_order:     'payment_method',
    }[step]
    if (!prev) return
    setCheckoutStepTo(prev)
    const questions = {
      gps_or_manual:    FLOW_Q.checkout.gps_or_manual,
      manual_address:   'Please say your street address, or type it below and press Continue.',
      building_details: 'Please say your building name, flat number, and nearest landmark.',
      address_confirm:  `Your delivery address is: ${checkoutDataRef.current.fullAddress}. Is this correct? Say yes or no.`,
      payment_method:   FLOW_Q.checkout.payment_method,
      place_order:      FLOW_Q.checkout.place_order
        .replace('{amount}', total.toLocaleString('en-IN'))
        .replace('{payment}', paymentLabel(checkoutDataRef.current.payment)),
    }
    askCheckoutQuestion(questions[prev])
  }

  /* ── Voice answer router for the checkout flow (called from handleInput) ── */
  function processCheckoutAnswer(text) {
    const step = checkoutStepRef.current
    const lower = text.toLowerCase().trim()
    console.log('🛒 Checkout answer:', { step, text })

    if (flowBlockedRef.current) {
      console.log('⚠️ Checkout blocked (Echo speaking) - ignoring input')
      return false
    }
    if (!flowArmedRef.current) {
      console.log('⚠️ Checkout not armed - ignoring input')
      return false
    }

    const isContinue = /^(?:continue|next|proceed|done|confirm that|okay|ok)\b/i.test(lower)

    if (step === 'gps_or_manual') {
      if (/\b(gps|yes|location|current location|detect|automatic|use gps)\b/i.test(lower)) {
        runCheckoutGPS()
      } else if (/\b(manual|manually|no|type|enter|myself)\b/i.test(lower)) {
        goCheckoutManual()
      } else {
        askCheckoutQuestion('Sorry, I did not understand. Would you like to use GPS or enter your address manually? Say GPS or manual.')
      }
      return true
    }

    if (step === 'manual_address') {
      if (isContinue && checkoutDataRef.current.manualDraft) {
        acceptStreetAddress(checkoutDataRef.current.manualDraft)
      } else if (isContinue) {
        askCheckoutQuestion('Please say or type your street address before continuing.')
      } else {
        updateCheckoutData({ manualDraft: text })
        acceptStreetAddress(text)
      }
      return true
    }

    if (step === 'building_details') {
      if (isContinue && checkoutDataRef.current.building) {
        // already have details (typed) — just move on
        acceptBuildingDetails(checkoutDataRef.current.building)
      } else if (isContinue) {
        askCheckoutQuestion('Please say your building name, flat number, and nearest landmark first.')
      } else {
        acceptBuildingDetails(text)
      }
      return true
    }

    if (step === 'address_confirm') {
      if (/\b(yes|correct|right|ok|okay|confirm|yeah|yep|that's right|thats right)\b/i.test(lower)) {
        acceptAddressConfirm()
      } else if (/\b(no|nope|wrong|incorrect|change|edit|different)\b/i.test(lower)) {
        setCheckoutError('')
        setCheckoutStepTo('building_details')
        askCheckoutQuestion('Okay. Please say your building name, flat number, and nearest landmark again.')
      } else {
        askCheckoutQuestion('Is this address correct? Please say yes or no.')
      }
      return true
    }

    if (step === 'payment_method') {
      if (/\b(upi|gpay|google pay|phonepe|phone pay|paytm|online)\b/i.test(lower)) {
        acceptPaymentMethod('upi')
      } else if (/\b(cash|cod|on delivery|pay on delivery|cash on delivery)\b/i.test(lower)) {
        acceptPaymentMethod('cod')
      } else if (isContinue) {
        acceptPaymentMethod(checkoutDataRef.current.payment || 'cod')
      } else {
        askCheckoutQuestion('Sorry, I did not understand. How would you like to pay? Say cash on delivery or UPI.')
      }
      return true
    }

    if (step === 'place_order') {
      if (/\b(confirm|yes|place|place order|place it|go ahead|proceed|buy)\b/i.test(lower)) {
        submitCheckoutOrder()
      } else if (/\b(cancel|no|stop|abort|back)\b/i.test(lower)) {
        cancelCheckout()
      } else {
        const total = (cartRef.current || []).reduce((sum, item) => sum + (item.product.price * item.quantity), 0)
        askCheckoutQuestion(FLOW_Q.checkout.place_order
          .replace('{amount}', total.toLocaleString('en-IN'))
          .replace('{payment}', paymentLabel(checkoutDataRef.current.payment)))
      }
      return true
    }

    return false
  }

  /* ── voice flow refs ── */
  const flowBlockedRef = useRef(false) // true while Echo is speaking a question — ignore transcripts
  const flowSubmittedRef = useRef(false) // prevent double-submit

  /* ══════════════════════════════════════
     VOICE FLOW
  ══════════════════════════════════════ */
  function cancelFlow() {
    setVoiceFlow(null); setFlowStep(0); flowData.current={}
    voiceFlowRef.current=null; flowStepRef.current=0
    flowArmedRef.current=false; flowBlockedRef.current=false; flowSubmittedRef.current=false
    setVoiceFields({})  // Clear voice fields when flow is cancelled
    setVoiceAddress('')
  }

  function startFlow(name, skipNav=false) {
    if(flowSubmittedRef.current) return // prevent double-start
    flowData.current={}; flowSubmittedRef.current=false

    if(name==='checkout') {
      // Unified checkout: same FLOWS pattern, same voice, same main mic.
      nav('cart')
      setOrdered(null)
      setCheckoutError('')
      setPlacing(false)
      updateCheckoutData({ streetAddress:'', building:'', fullAddress:'', payment:'cod', mode:null, manualDraft:'' })
      setCheckoutStepTo('gps_or_manual')
      setVoiceFlow('checkout'); setFlowStep(0)
      voiceFlowRef.current='checkout'; flowStepRef.current=0
      flowArmedRef.current=true; flowBlockedRef.current=true
      checkoutOpenRef.current = true
      setCheckoutOpen(true)
      pushAI('Starting checkout.')
      setTimeout(() => {
        speakWithBrowser(FLOW_Q.checkout.gps_or_manual, () => {
          flowBlockedRef.current = false
          flowArmedRef.current = true
          console.log('✅ Checkout flow armed — main mic starting')
          startListening()
        })
        pushAI(FLOW_Q.checkout.gps_or_manual)
      }, 400)
      return
    }

    setVoiceFlow(name); setFlowStep(0)
    voiceFlowRef.current=name; flowStepRef.current=0
    flowArmedRef.current=true; flowBlockedRef.current=true
    if(!skipNav) {
      if(name==='register') nav('register')
      else if(name==='login') nav('login')
    }
    const firstField = FLOWS[name][0]
    const question = FLOW_Q[name][firstField]
    // Block transcripts while Echo speaks, then unblock + auto-start mic
    setTimeout(() => {
      speakWithBrowser(question, () => {
        flowBlockedRef.current = false // unblock — now ready for user's answer
        flowArmedRef.current = true    // ARM the flow to accept answers
        console.log('✅ Flow armed and ready for answer')
        // Auto-start mic so user can immediately speak their answer
        startListening()
      })
      pushAI(question)
    }, 400)
  }

  /* Collect one answer per voice-flow step. */
  function processFlowAnswer(text) {
    const flow = voiceFlowRef.current
    const step = flowStepRef.current
    if(!flow || !FLOWS[flow]) return false
    
    console.log('🔍 Flow check:', { 
      flow, 
      step, 
      blocked: flowBlockedRef.current, 
      armed: flowArmedRef.current,
      text 
    })
    
    if(flowBlockedRef.current) {
      console.log('⚠️ Flow blocked (VoxNexa speaking) - ignoring input')
      return false
    }
    
    if(!flowArmedRef.current) {
      console.log('⚠️ Flow not armed - ignoring input')
      return false
    }

    // ✅ NEW: Detect meta-questions/help requests BEFORE processing as answer
    const lowerText = text.toLowerCase().trim()
    
    // Check for navigational/help questions
    const isMetaQuestion = 
      /\b(where\s+am\s+i|what\s+is\s+happening|what\s+should\s+i\s+(say|do)|help|assist|confused|what\s+page|what\s+step)\b/i.test(lowerText) ||
      /^(cancel|stop|exit|go\s+back|restart|quit)\b/i.test(lowerText) ||
      /\b(what\s+am\s+i\s+doing|what\s+is\s+this)\b/i.test(lowerText)
    
    if (isMetaQuestion) {
      console.log('❓ Meta-question detected - providing help instead of treating as answer')
      
      // Determine what to tell the user based on current flow and step
      let helpMessage = ''
      const currentField = FLOWS[flow][step]
      
      if (lowerText.includes('cancel') || lowerText.includes('stop') || lowerText.includes('exit')) {
        // User wants to cancel
        helpMessage = 'Canceling registration. Taking you back to the home page.'
        speakWithBrowser(helpMessage, () => {
          cancelFlow()
          nav('home')
          startListening()
        })
        pushAI(helpMessage)
        return true // Handled
      }
      
      // Provide context about where they are
      if (flow === 'register') {
        if (currentField === 'name') {
          helpMessage = `You are creating a new account. I need your full name. Please say your name clearly. For example: "John Smith". If you want to cancel, say "cancel".`
        } else if (currentField === 'email') {
          helpMessage = `You are on step 2 of registration. I need your email address. Please say it slowly, for example: "john at gmail dot com". Say "cancel" to stop.`
        }
      } else if (flow === 'login') {
        helpMessage = `You are signing in to your account. I need your email address. Please say it slowly and clearly. For example: "john at gmail dot com". Say "cancel" to go back.`
      } else if (flow === 'checkout') {
        const checkoutStep = FLOWS.checkout[step]
        if (checkoutStep === 'gps_permission') {
          helpMessage = `I want to use your current location for delivery. Say "yes" if I can use your GPS location, or "no" if you want to enter your address manually.`
        } else if (checkoutStep === 'address') {
          helpMessage = `You are providing your delivery address. Please say your complete address including house number, street, city, and postal code. Say "cancel" to go back.`
        } else if (checkoutStep === 'payment_method') {
          helpMessage = `You are selecting a payment method. Say "Cash on Delivery", "UPI", or "Card". Say "cancel" to go back.`
        } else if (checkoutStep === 'place_order') {
          helpMessage = `This is the final step. Review your order details and say "confirm" to place the order, or "cancel" to go back.`
        }
      }
      
      // Speak the help message and re-arm for the actual answer
      flowBlockedRef.current = true
      speakWithBrowser(helpMessage, () => {
        flowBlockedRef.current = false
        flowArmedRef.current = true
        console.log('✅ Help provided, flow re-armed for answer')
        startListening()
      })
      pushAI(helpMessage)
      return true // Handled as meta-question
    }

    const field = FLOWS[flow][step]
    
    // Handle GPS permission step (new step for checkout)
    if(field === 'gps_permission') {
      const allowsGps = /\b(yes|okay|ok|sure|go\s+ahead|allow|enable|please)\b/i.test(lowerText)
      const deniesGps = /\b(no|don't|dont|don't\s+allow|disable)\b/i.test(lowerText)
      
      if(!allowsGps && !deniesGps) {
        flowBlockedRef.current = true
        flowArmedRef.current = false
        const q = `I didn't understand. Can I use your current location for delivery? Say "yes" or "no".`
        speakWithBrowser(q, () => {
          flowBlockedRef.current = false
          flowArmedRef.current = true
          console.log('✅ Flow re-armed after GPS permission validation')
          startListening()
        })
        pushAI(q)
        return false
      }
      
      if(deniesGps) {
        // User denied GPS - skip to manual address entry
        flowData.current[field] = 'denied'
        setVoiceFields(prev => ({ ...prev, [field]: 'denied' }))
        
        const nextStep = flowStepRef.current + 1
        setFlowStep(nextStep)
        flowStepRef.current = nextStep
        
        // Move to address field
        flowBlockedRef.current = true
        const question = FLOW_Q[flow]['address']
        setTimeout(() => {
          speakWithBrowser(question, () => {
            flowArmedRef.current = true
            flowBlockedRef.current = false
            startListening()
          })
          pushAI(question)
        }, 300)
        return true
      }
      
      // User allowed GPS - request location
      flowBlockedRef.current = true
      flowArmedRef.current = false
      flowData.current[field] = 'allowed'
      
      if('geolocation' in navigator) {
        const msg = 'Getting your current location...'
        pushAI(msg)
        speakWithBrowser(msg)
        
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude } = position.coords
            console.log('📍 Got location:', latitude, longitude)
            
            try {
              const address = await fetchEnglishDeliveryAddress(latitude, longitude)
              
              console.log('🏠 Reverse geocoded address:', address)
              
              // Store address and move to next step (payment method)
              flowData.current['address'] = address
              setVoiceFields(prev => ({ ...prev, address }))
              setVoiceAddress(address)
              
              // Skip the address field since we got it from GPS
              const currentStep = flowStepRef.current
              const nextStep = currentStep + 2  // Skip address field, go directly to payment
              setFlowStep(nextStep)
              flowStepRef.current = nextStep
              
              flowBlockedRef.current = true
              const nextField = FLOWS[flow][nextStep]
              const question = FLOW_Q[flow][nextField]
              
              setTimeout(() => {
                const confirmMsg = `Got it! Your delivery address is: ${address}. ${question.replace('{address}', address)}`
                speakWithBrowser(confirmMsg, () => {
                  flowArmedRef.current = true
                  flowBlockedRef.current = false
                  startListening()
                })
                pushAI(confirmMsg)
              }, 300)
            } catch(err) {
              console.error('Reverse geocoding failed:', err)
              const fallbackAddr = `Latitude ${latitude}, Longitude ${longitude}`
              flowData.current['address'] = fallbackAddr
              setVoiceFields(prev => ({ ...prev, address: fallbackAddr }))
              setVoiceAddress(fallbackAddr)
              
              // Move to payment method
              const nextStep = flowStepRef.current + 2
              setFlowStep(nextStep)
              flowStepRef.current = nextStep
              
              flowBlockedRef.current = true
              const nextField = FLOWS[flow][nextStep]
              const question = FLOW_Q[flow][nextField]
              
              setTimeout(() => {
                speakWithBrowser(question, () => {
                  flowArmedRef.current = true
                  flowBlockedRef.current = false
                  startListening()
                })
                pushAI(question)
              }, 300)
            }
          },
          (error) => {
            console.error('Geolocation error:', error)
            const errMsg = 'Could not get your location. Please say your address manually.'
            speakWithBrowser(errMsg, () => {
              flowBlockedRef.current = false
              flowArmedRef.current = true
              startListening()
            })
            pushAI(errMsg)
          }
        )
        return true
      } else {
        const noGpsMsg = 'Location services are not available. Please say your address manually.'
        speakWithBrowser(noGpsMsg, () => {
          flowBlockedRef.current = false
          flowArmedRef.current = true
          startListening()
        })
        pushAI(noGpsMsg)
        return false
      }
    }
    
    const value = cleanSpokenField(field, text)  // handles email normalisation internally
    console.log('✅ Processing flow answer:', { field, value })

    // Validate
    if(field === 'email') {
      if(!value.includes('@') || !value.includes('.')) {
        flowBlockedRef.current = true
        flowArmedRef.current = false  // Disarm during error message
        // Show the user what Echo heard so they can correct it
        const heard = value ? ` I heard: "${value}".` : ' I could not understand that.'
        const q = `That does not sound like a valid email.${heard} Please say your email slowly. For example: john at gmail dot com.`
        speakWithBrowser(q, () => {
          flowBlockedRef.current = false
          flowArmedRef.current = true  // Re-arm for retry
          console.log('✅ Flow re-armed after validation error')
          startListening() // Manually restart mic
        })
        pushAI(q)
        return false
      }
    }
    
    // Validate address
    if(field === 'address') {
      if(!value || value.length < 10) {
        flowBlockedRef.current = true
        flowArmedRef.current = false
        const q = `That address is too short. Please say your complete address including house number, street, city, and postal code.`
        speakWithBrowser(q, () => {
          flowBlockedRef.current = false
          flowArmedRef.current = true
          console.log('✅ Flow re-armed after address validation')
          startListening()
        })
        pushAI(q)
        return false
      }
      
      // Store address and ask for confirmation
      flowData.current[field] = value
      setVoiceFields(prev => ({ ...prev, [field]: value }))
      setVoiceAddress(value)
      
      // Move to next step and add confirmation
      const nextStep = flowStepRef.current + 1
      setFlowStep(nextStep)
      flowStepRef.current = nextStep
      
      flowBlockedRef.current = true
      const confirmQuestion = FLOW_Q[flow]['address_confirm'].replace('{address}', value)
      
      setTimeout(() => {
        speakWithBrowser(confirmQuestion, () => {
          flowArmedRef.current = true
          flowBlockedRef.current = false
          startListening()
        })
        pushAI(confirmQuestion)
      }, 300)
      return true
    }
    
    // Handle address confirmation
    if(field === 'address_confirm') {
      const isConfirmed = /\b(yes|confirm|ok|correct|right|sure|that's\s+right|thats\s+right)\b/i.test(lowerText)
      const isRejected = /\b(no|wrong|incorrect|change|different|retry|again)\b/i.test(lowerText)
      
      if(!isConfirmed && !isRejected) {
        flowBlockedRef.current = true
        flowArmedRef.current = false
        const q = `Is that address correct? Please say "yes" to confirm or "no" to change it.`
        speakWithBrowser(q, () => {
          flowBlockedRef.current = false
          flowArmedRef.current = true
          startListening()
        })
        pushAI(q)
        return false
      }
      
      if(isRejected) {
        // Go back to address entry
        const currentStep = flowStepRef.current
        setFlowStep(currentStep - 1)
        flowStepRef.current = currentStep - 1
        
        flowBlockedRef.current = true
        const question = FLOW_Q[flow]['address']
        
        setTimeout(() => {
          speakWithBrowser(question, () => {
            flowArmedRef.current = true
            flowBlockedRef.current = false
            startListening()
          })
          pushAI(question)
        }, 300)
        return true
      }
      
      // Address confirmed, move to payment method
      const nextStep = flowStepRef.current + 1
      setFlowStep(nextStep)
      flowStepRef.current = nextStep
      
      flowBlockedRef.current = true
      const nextField = FLOWS[flow][nextStep]
      const question = FLOW_Q[flow][nextField]
      
      setTimeout(() => {
        speakWithBrowser(question, () => {
          flowArmedRef.current = true
          flowBlockedRef.current = false
          startListening()
        })
        pushAI(question)
      }, 300)
      return true
    }
    
    // Validate payment method
    if(field === 'payment_method') {
      const paymentOptions = {
        'cash on delivery': 'cod',
        'cod': 'cod',
        'cash': 'cod',
        'upi': 'upi',
        'google pay': 'upi',
        'phonepe': 'upi',
        'paytm': 'upi',
        'card': 'card',
        'credit card': 'card',
        'debit card': 'card',
      }
      
      const normalized = value.toLowerCase().trim()
      const matchedMethod = paymentOptions[normalized]
      
      if(!matchedMethod) {
        flowBlockedRef.current = true
        flowArmedRef.current = false
        const q = `I didn't understand that payment method. Please say "Cash on Delivery", "UPI", or "Card".`
        speakWithBrowser(q, () => {
          flowBlockedRef.current = false
          flowArmedRef.current = true
          console.log('✅ Flow re-armed after payment validation')
          startListening()
        })
        pushAI(q)
        return false
      }
      
      // Store the normalized payment method
      flowData.current[field] = matchedMethod
      setVoiceFields(prev => ({ ...prev, [field]: matchedMethod }))
    }
    
    // Handle address - check for "use my location"
    if(field === 'address') {
      const wantsLocation = /\b(use\s+(?:my\s+)?(?:current\s+)?location|current\s+location|my\s+location|gps)\b/i.test(value)
      
      if(wantsLocation) {
        // Request GPS location
        flowBlockedRef.current = true
        flowArmedRef.current = false
        
        if('geolocation' in navigator) {
          const msg = 'Getting your current location...'
          pushAI(msg)
          speakWithBrowser(msg)
          
          navigator.geolocation.getCurrentPosition(
            async (position) => {
              const { latitude, longitude } = position.coords
              console.log('📍 Got location:', latitude, longitude)
              
              try {
                const address = await fetchEnglishDeliveryAddress(latitude, longitude)
                
                flowData.current[field] = address
                setVoiceFields(prev => ({ ...prev, [field]: address }))
                setVoiceAddress(address)
                
                const nextStep = flowStepRef.current + 1
                setFlowStep(nextStep)
                flowStepRef.current = nextStep
                
                if(nextStep < FLOWS[voiceFlowRef.current].length) {
                  flowBlockedRef.current = true
                  const nextField = FLOWS[voiceFlowRef.current][nextStep]
                  const question = FLOW_Q[voiceFlowRef.current][nextField]
                  
                  setTimeout(() => {
                    speakWithBrowser(`Got it. Your address is ${address}. ${question}`, () => {
                      flowArmedRef.current = true
                      flowBlockedRef.current = false
                      startListening()
                    })
                    pushAI(`Your address: ${address}`)
                  }, 300)
                } else {
                  // Move to confirmation
                  continueCheckoutFlow()
                }
              } catch(err) {
                console.error('Reverse geocoding failed:', err)
                const fallbackAddr = `Latitude ${latitude}, Longitude ${longitude}`
                flowData.current[field] = fallbackAddr
                setVoiceFields(prev => ({ ...prev, [field]: fallbackAddr }))
                setVoiceAddress(fallbackAddr)
                
                const nextStep = flowStepRef.current + 1
                setFlowStep(nextStep)
                flowStepRef.current = nextStep
                
                continueCheckoutFlow()
              }
            },
            (error) => {
              console.error('Geolocation error:', error)
              const errMsg = 'Could not get your location. Please say your address manually.'
              speakWithBrowser(errMsg, () => {
                flowBlockedRef.current = false
                flowArmedRef.current = true
                startListening()
              })
              pushAI(errMsg)
            }
          )
          return true  // Don't continue flow yet, waiting for geolocation
        } else {
          const noGpsMsg = 'Location services are not available. Please say your address manually.'
          speakWithBrowser(noGpsMsg, () => {
            flowBlockedRef.current = false
            flowArmedRef.current = true
            startListening()
          })
          pushAI(noGpsMsg)
          return false
        }
      }
    }
    
    // Handle confirmation step
    if(field === 'place_order') {
      const isConfirmed = /\b(yes|confirm|ok|proceed|place|buy|sure|correct|right)\b/i.test(value)
      const isCancelled = /\b(no|cancel|stop|back|don't|do\s+not)\b/i.test(value)
      
      if(isCancelled) {
        cancelFlow()
        nav('cart')
        speakWithBrowser('Order cancelled. You are back at your cart.', () => startListening())
        pushAI('Order cancelled.')
        return true
      }
      
      if(!isConfirmed) {
        flowBlockedRef.current = true
        flowArmedRef.current = false
        const q = 'Please say "confirm" to place your order, or "cancel" to go back.'
        speakWithBrowser(q, () => {
          flowBlockedRef.current = false
          flowArmedRef.current = true
          startListening()
        })
        pushAI(q)
        return false
      }
    }
    
    flowArmedRef.current = false // disarm so we don't accept another answer for this step
    flowData.current[field] = value
    setVoiceFields(prev => ({ ...prev, [field]: value }))
    if(field === 'address') setVoiceAddress(value)

    const nextStep = step + 1
    if(nextStep < FLOWS[flow].length) {
      setFlowStep(nextStep); flowStepRef.current = nextStep
      flowBlockedRef.current = true
      const nextField = FLOWS[flow][nextStep]
      
      // Special handling for checkout confirmation step
      if(flow === 'checkout' && nextField === 'place_order') {
        // Build order summary
        const paymentMethod = flowData.current.payment_method || 'not specified'
        const address = flowData.current.address || 'not specified'
        const cartItems = cartRef.current || []
        const total = cartItems.reduce((sum, item) => sum + (item.product.price * item.quantity), 0)
        
        const paymentDisplay = {
          'cod': 'Cash on Delivery',
          'upi': 'UPI',
          'card': 'Card Payment'
        }[paymentMethod] || paymentMethod
        
        const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)
        const summary = `You have ${itemCount} item${itemCount > 1 ? 's' : ''} totaling ₹${total}. Payment method: ${paymentDisplay}. Delivery address: ${address}`
        
        const question = FLOW_Q[flow][nextField].replace('{summary}', summary)
        
        setTimeout(() => {
          speakWithBrowser(question, () => {
            flowArmedRef.current  = true
            flowBlockedRef.current = false
            startListening()
          })
          pushAI(question)
        }, 300)
        return true
      }
      
      const question  = FLOW_Q[flow][nextField]
      setTimeout(() => {
        speakWithBrowser(question, () => {
          flowArmedRef.current  = true
          flowBlockedRef.current = false
          startListening()
        })
        pushAI(question)
      }, 300)
    } else {
      // All steps collected — submit once
      if(flowSubmittedRef.current) return true
      flowSubmittedRef.current = true
      const collected = { ...flowData.current }
      const flowName  = flow
      cancelFlow()
      if(flowName === 'register') {
        // Provide real-time feedback during registration
        speakWithBrowser(`Creating your account for ${collected.name} with email ${collected.email}. Please wait...`, () => {
          startListening()
        })
        pushAI(`Creating account for ${collected.name}...`)
        
        doRegister(collected)
          .then(() => {
            // Success is handled in doRegister with welcome message
          })
          .catch(err => {
            // Check if it's a duplicate email error
            const isDuplicateEmail = err.message.includes('already exists') || err.message.includes('email already exists')
            
            if (isDuplicateEmail) {
              const duplicateMsg = `This email address is already registered. Please say 'sign in' to log in with this email, or say 'register' to try with a different email.`
              speakWithBrowser(duplicateMsg, () => {
                startFlow('register') // Restart to ask for different email
              })
              pushAI(`Email already exists. Say 'sign in' or try a different email.`)
            } else {
              speakWithBrowser(`Registration failed. ${err.message}. Let's try again.`, () => {
                startFlow('register') // Restart the flow
              })
              pushAI(`Registration failed: ${err.message}`)
            }
          })
      }
      else if(flowName === 'login') {
        // Provide real-time feedback during login
        speakWithBrowser(`Signing you in with email ${collected.email}. Please wait...`, () => {
          startListening()
        })
        pushAI(`Signing in as ${collected.email}...`)
        
        doLogin(collected)
          .then(() => {
            // Success is handled in doLogin with welcome message
          })
          .catch(err => {
            // Check if it's an email not found error
            const isEmailNotFound = err.message.includes('Email not found') || err.message.includes('not found')
            
            if (isEmailNotFound) {
              const notFoundMsg = `Email address not found. You are not registered with that email. Please say 'register' to create a new account, or try a different email.`
              speakWithBrowser(notFoundMsg, () => {
                startFlow('login') // Restart the login flow to ask for email again
              })
              pushAI(`Email not found. Say 'register' to create an account or try again.`)
            } else {
              speakWithBrowser(`Sign in failed. ${err.message}. Let's try again.`, () => {
                startFlow('login') // Restart the flow
              })
              pushAI(`Sign in failed: ${err.message}`)
            }
          })
      }
      else if(flowName === 'checkout') {
        // Provide real-time feedback during checkout
        const paymentMethod = collected.payment_method || 'cod'
        const address = collected.address
        
        speakWithBrowser(`Placing your order with ${paymentMethod === 'cod' ? 'Cash on Delivery' : paymentMethod.toUpperCase()} payment...`, () => {
          startListening()
        })
        pushAI(`Processing your order...`)
        
        placeOrder(address, paymentMethod)
          .then(d => {
            speakWithBrowser(`Your order has been placed successfully! Order number: ${d.order_number}`, () => {
              startListening()
            })
          })
          .catch(err => {
            speakWithBrowser(`Order failed: ${err.message}. Please try again.`, () => {
              startListening()
            })
            pushAI(`Order failed: ${err.message}`)
          })
      }
    }
    return true
  }

  /* ── text/type fallback intent router ── */
  function handleInput(text) {
    if(!text.trim()) return

    const norm = text.toLowerCase().trim()

    // During the unified checkout flow, cancel/exit goes back to the cart
    if(voiceFlowRef.current === 'checkout' && /^(?:cancel|stop|exit|quit|never\s?mind)\b/i.test(norm)) {
      cancelCheckout()
      return
    }
    if(voiceFlowRef.current === 'checkout' && /^(?:back|go\s+back|take\s+me\s+back|go\s+home|home)\b/i.test(norm)) {
      cancelCheckout()
      return
    }

    console.log('🎤 Voice input received:', text)

    // ═══════════════════════════════════════════════════════════════════
    // PRIORITY 1: CRITICAL CONTROLS (Can't be overridden)
    // ═══════════════════════════════════════════════════════════════════
    
    // ── Cancel / go-back / go-home / stop ──
    // (skipped during checkout — spoken answers may contain these words)
    if(voiceFlowRef.current !== 'checkout') {
      if(/\b(back|go back|take me back|return|home|go home|home page|back to home|back to main|main page|start page)\b/i.test(norm)) {
        cancelFlow(); nav('home')
        const backMsg = 'You are now on the home page.'
        pushAI(backMsg)
        speakWithBrowser(backMsg, () => startListening())
        return
      }
      if(/\b(cancel|stop|never\s?mind|exit|quit)\b/i.test(norm) && voiceFlowRef.current) {
        cancelFlow(); nav('home')
        const cancelMsg = 'Cancelled. You are back on the home page.'
        pushAI(cancelMsg)
        speakWithBrowser(cancelMsg, () => startListening())
        return
      }
    }

    // ═══════════════════════════════════════════════════════════════════
    // PRIORITY 2: AUTHENTICATION COMMANDS (MUST be before AI!)
    // ═══════════════════════════════════════════════════════════════════
    
    // ── STATUS CHECK: Questions about login/account status ──
    const statusQuestions = [
      /\b(?:can\s+you\s+tell|tell\s+me|check|verify|show).*\b(?:login|logged|signed|account|status)\b/i,
      /\b(?:am\s+i|are\s+you).*\b(?:login|logged|signed|authenticated)\b/i,
      /\bwhat.*\b(?:my\s+)?(?:login|account|auth|user)\s+status\b/i,
      /\bwho\s+am\s+i\b/i
    ]
    
    if (statusQuestions.some(pattern => pattern.test(norm))) {
      const answer = userRef.current 
        ? `Yes, you are logged in as ${userRef.current.name}. Your email is ${userRef.current.email}.`
        : `No, you are not logged in. You are browsing as a guest. Say 'sign in' to log in or 'create account' to register.`
      pushAI(answer)
      speakWithBrowser(answer, () => startListening())
      return
    }
    
    // ── REGISTER: Catch ANY variation ──
    const isRegisterCommand = /create.*account|register|sign.*up|new.*account|i.*want.*to.*(?:create|make|start|open|setup).*(?:account|registration)/i.test(norm)
    if(isRegisterCommand) {
      if(userRef.current) { echoSay(`You are already signed in as ${userRef.current.name}.`); return }
      console.log('✅ Register command detected')
      startFlow('register')
      pushAI('Opening registration page.')
      return
    }

    // ── LOGIN: Sign in / Log in ──
    if(/\b(sign\s+in|signin|log\s+in|login|sign\s+into|log\s+into)\b/i.test(norm)) {
      if(userRef.current) { echoSay(`You are already signed in as ${userRef.current.name}.`); return }
      
      // Check if this is a QUESTION, not a command
      const isQuestion = /^(?:am\s+i|are\s+you|do\s+i|can\s+i|can\s+you\s+tell|tell\s+me|check\s+if|verify\s+if|is\s+my)\b/i.test(norm) ||
                        /\b(?:or\s+not|logged\s+in\s+or|signed\s+in\s+or)\b/i.test(norm)
      
      if (isQuestion) {
        const answer = userRef.current 
          ? `Yes, you are logged in as ${userRef.current.name}.`
          : `No, you are not logged in. Say 'sign in' to log in.`
        pushAI(answer)
        speakWithBrowser(answer, () => startListening())
        return
      }
      
      console.log('✅ Login command detected')
      startFlow('login')
      return
    }
    // ── LOGOUT ──
    if(/\b(sign out|log out|logout)\b/i.test(norm)) { logout(); return }

    // ── MY PROFILE / ACCOUNT ──
    if(/\b(my profile|my account|profile|account)\b/i.test(norm)) {
      if(!userRef.current) { echoSay('Please sign in first.'); nav('login'); return }
      nav('profile'); return
    }

    // ── DIRECT PRODUCT SEARCH ──
    const directSearchMatch = norm.match(/(?:show\s+(?:me\s+)?|search\s+(?:for\s+)?|find\s+(?:me\s+)?|look(?:ing)?\s+for\s+|do\s+you\s+have\s+)(.+)$/i)
    if (directSearchMatch && directSearchMatch[1]) {
      const searchTerm = directSearchMatch[1]
        .replace(/^(?:a|an|some|the)\s+/i, '')
        .replace(/\b(?:please|for\s+me|products?|items?|options?)\b/gi, '')
        .trim()
      if (searchTerm.length > 1) {
        performSearch(searchTerm)
        return
      }
    }

    // ═══════════════════════════════════════════════════════════════════
    // PRIORITY 3: PRODUCT OPTION COMMANDS (if products were just shown)
    // ═══════════════════════════════════════════════════════════════════
    
    // ── SHOW PRODUCT OPTION DETAILS (by number) ──
    const optMatch = norm.match(/(?:i\s+)?(?:want\s+to\s+)?(?:know\s+about\s+)?(?:show|tell\s+me\s+about|details?\s+(?:of|about)?|explain|describe|open)?\s*(?:option|number|choice|product)?\s*(one|two|three|four|five|1st|2nd|3rd|4th|5th|first|second|third|fourth|fifth|[1-5])(?:\s+(?:one|option|product))?/i)
    if (optMatch && lastSpokenOptionsRef.current.length > 0) {
      console.log('✅ Show option details command detected:', optMatch[0])
      const names = { 
        one:0, two:1, three:2, four:3, five:4, 
        '1':0, '2':1, '3':2, '4':3, '5':4,
        '1st':0, '2nd':1, '3rd':2, '4th':3, '5th':4,
        first:0, second:1, third:2, fourth:3, fifth:4
      }
      const numStr = optMatch[1].toLowerCase()
      const idx = names[numStr]
      
      if (idx !== undefined && lastSpokenOptionsRef.current[idx]) {
        console.log(`✅ Option ${idx + 1} found:`, lastSpokenOptionsRef.current[idx].name)
        productsJustShownRef.current = false
        displayProductDetails(lastSpokenOptionsRef.current[idx], idx + 1)
        return
      } else if (idx !== undefined && !lastSpokenOptionsRef.current[idx]) {
        console.log(`❌ Option ${idx + 1} not available`)
        speakWithBrowser(`Sorry, Option ${idx + 1} is not available. Please choose from the options I listed.`, () => startListening())
        return
      }
    }

    // ═══════════════════════════════════════════════════════════════════
    // PRIORITY 4: CART & CHECKOUT COMMANDS
    // ═══════════════════════════════════════════════════════════════════
    
    // ── ADD TO CART ──
    const isAddToCart = /\b(add\s+(?:this|it|that|option\s*[1-5]?|choice\s*[1-5]?|[1-5]|the\s+product)?\s*(?:to\s+(?:my\s+)?(?:cart|bag))?|add\s+to\s+(?:cart|bag)|i\s+like\s+this\s+product.*(?:add|cart|bag)|put\s+(?:this|it|that)\s+in\s+(?:my\s+)?(?:cart|bag)|yes\s*,?\s*(?:please\s*)?add\s+(?:it|this|that)|(?:buy|purchase)\s+(?:this|it|that|option\s*[1-5]?|choice\s*[1-5]?))\b/i.test(norm)
    if (isAddToCart) {
      console.log('✅ Add to cart command detected')
      let target = null
      
      // Check if user specified an option number
      const cartOptMatch = norm.match(/\b(?:option|number|choice)\s*(one|two|three|four|five|first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th|[1-5])\b/i)
      if (cartOptMatch) {
        const names = { 
          one:0, two:1, three:2, four:3, five:4,
          '1':0, '2':1, '3':2, '4':3, '5':4,
          first:0, second:1, third:2, fourth:3, fifth:4,
          '1st':0, '2nd':1, '3rd':2, '4th':3, '5th':4
        }
        const idx = names[cartOptMatch[1].toLowerCase()]
        if (lastSpokenOptionsRef.current[idx]) {
          target = lastSpokenOptionsRef.current[idx]
          console.log(`📦 Adding Option ${idx + 1} to cart:`, target.name)
        }
      }
      
      // Fallback to selected/active product
      if (!target && selected) target = selected
      if (!target && activeProduct) target = activeProduct
      if (!target && lastSpokenOptionsRef.current.length > 0) target = lastSpokenOptionsRef.current[0]
      
      if (target) {
        productsJustShownRef.current = false
        addToCart(target)
        return
      } else {
        speakWithBrowser('Sorry, I am not sure which product to add. Please say "add option 1" or tell me a product name.', () => startListening())
        return
      }
    }

    // ── SHOW CURRENT PRODUCT DETAILS (generic) ──
    if (/^(?:more\s+details?|tell\s+me\s+(?:more|about)\s+this|more\s+info|about\s+this|product\s+details?|show\s+full.*details?)$/i.test(norm)) {
      if (activeProduct) {
        const idx = lastSpokenOptions.indexOf(activeProduct)
        displayProductDetails(activeProduct, idx >= 0 ? idx + 1 : null)
        return
      }
    }

    // ── MY CART / SHOPPING BAG ──
    // More flexible cart command matching
    if(/\b(open|show|go\s+to|view|check|see)\s+(?:my\s+)?(?:cart|bag|shopping\s+bag|shopping\s+cart)\b/i.test(norm) || 
       /\b(?:my\s+)?(cart|bag|shopping)$/i.test(norm) ||
       /^(?:cart|bag|shopping\s+(?:cart|bag))$/i.test(norm)) {
      console.log('✅ Show cart command detected:', norm)
      
      // ✅ FIX 2: If already on cart page, just list items instead of saying "opening"
      if (page === 'cart') {
        // User is already on cart page, so just list the items without "opening" message
        const itemCount = cartCountRef.current || 0
        if (itemCount === 0) {
          const emptyMsg = 'Your shopping bag is empty.'
          pushAI(emptyMsg)
          speakWithBrowser(emptyMsg, () => startListening())
        } else {
          // Build a summary of items in cart
          let itemsSummary = `You have ${itemCount} item${itemCount === 1 ? '' : 's'} in your bag. `
          
          // Try to get item details if available
          if (cartRef.current && cartRef.current.length > 0) {
            const itemNames = cartRef.current
              .slice(0, 3)  // List first 3 items
              .map(item => `${item.product?.name}`)
              .filter(Boolean)
            
            if (itemNames.length > 0) {
              itemsSummary += `Including: ${itemNames.join(', ')}.`
            }
          }
          
          const total = cartRef.current.reduce((s, i) => s + ((i.product?.price) || 0) * i.quantity, 0)
          if (total > 0) {
            itemsSummary += ` Total: ₹${total.toLocaleString('en-IN')}.`
          }
          
          pushAI(itemsSummary)
          speakWithBrowser(itemsSummary, () => startListening())
        }
      } else {
        // User is not on cart page, so navigate and announce
        nav('cart')
        const bagMsg = `Opening your shopping bag. You have ${cartCountRef.current || 0} items.`
        pushAI(bagMsg)
        speakWithBrowser(bagMsg, () => startListening())
      }
      return
    }

    // ── CHECKOUT / PLACE ORDER ──
    // More flexible checkout command matching
    // ✅ FIX 3: Ensure checkout command is detected and responds properly
    const isCheckoutCommand = /\b(checkout|place\s+(?:my\s+)?order|complete\s+(?:my\s+)?(?:order|purchase)|proceed\s+to\s+checkout|pay|proceed\s+to\s+payment|payment|ready\s+to\s+checkout|want\s+to\s+checkout|i\s+want\s+to\s+buy|buy\s+(?:now|this)|suck\s+out|check\s+out|cheque\s+out)\b/i.test(norm)
    if(isCheckoutCommand && voiceFlowRef.current !== 'checkout') {
      console.log('✅ Explicit checkout command detected:', norm)
      console.log('🛒 Cart count:', cartCountRef.current, 'User logged in:', !!userRef.current, 'Current page:', pageRef.current)
      
      if(!userRef.current) { 
        promptGuestSignIn("You're browsing as a guest. Please sign in before placing an order. I'll take you to sign in now.")
        return 
      }
      if(!cartCountRef.current || cartCountRef.current === 0) { 
        pushAI('Your cart is empty. Add some products first.')
        speakWithBrowser('Your cart is empty. Add some products first.', () => startListening())
        return 
      }
      
      // ✅ UNIFIED: start the checkout flow — same FLOWS pattern, same
      // speakWithBrowser() voice and same main mic as login/register.
      console.log('🚀 Starting unified checkout flow...')
      startFlow('checkout')
      return
    }

    // Order option selection — matches "option 1", "tell me about order 2", "first order", etc.
    const orderOptionMatch = norm.match(/\b(?:option|order|package|tell\s+me\s+about\s+(?:order|option)?)\s*(one|two|three|four|five|first|second|third|fourth|fifth|[1-5])\b/i)
      || norm.match(/^(first|second|third|fourth|fifth|one|two|three|four|five|[1-5])\s*(?:order|option|one|two)?$/i)
    if (orderOptionMatch && lastSpokenOrdersRef.current.length > 0) {
      if (!userRef.current) {
        promptGuestSignIn('Please sign in to ask about a specific order.')
        return
      }
      const names = {
        one: 1, two: 2, three: 3, four: 4, five: 5,
        first: 1, second: 2, third: 3, fourth: 4, fifth: 5,
        '1': 1, '2': 2, '3': 3, '4': 4, '5': 5
      }
      const numStr = (orderOptionMatch[1] || '').toLowerCase()
      const orderNumber = names[numStr]
      const orders = lastSpokenOrdersRef.current
      if (orderNumber && orders[orderNumber - 1]) {
        const order = orders[orderNumber - 1]
        const itemLines = (order.items || []).map((item, idx) => {
          const name = item.name || item.product_name || 'Product'
          const qty = item.quantity ? ` quantity ${item.quantity}` : ''
          const price = item.price ? `, rupees ${Number(item.price).toLocaleString('en-IN')}` : ''
          return `Item ${idx + 1}: ${name}${qty}${price}`
        }).join('. ')
        const total = `rupees ${Number(order.total_amount || order.total || 0).toLocaleString('en-IN')}`
        const status = order.status || 'Order placed'
        const dateOrdered = order.created_at
          ? new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
          : 'recently'
        const msg = `Order ${orderNumber}: Order number ${order.order_number}. ` +
          (itemLines ? `${itemLines}. ` : '') +
          `Total: ${total}. Status: ${status}. Date ordered: ${dateOrdered}.`
        pushAI(msg)
        speakWithBrowser(msg, () => startListening())
      } else {
        const msg = `Sorry, I could not find order ${orderNumber || orderOptionMatch[1]}.`
        pushAI(msg)
        speakWithBrowser(msg, () => startListening())
      }
      return
    }

    if(/\b(my orders|order history|open\s+(?:my\s+)?orders|show\s+(?:my\s+)?orders|order status|track\s+(?:my\s+)?(?:order|orders|package|packages)|track order|track my order|where\s+(?:is|are)\s+(?:my|the)\s+(?:order|orders|package))\b/i.test(norm)) {
      if (!userRef.current) {
        promptGuestSignIn('Please sign in to view and track your orders.')
        return
      }
      // Navigate first, then fetch orders and speak them as options
      nav('orders')
      const token = window.sessionStorage.getItem('voxnexa-token')
      const fetchingMsg = 'Opening your orders. Please wait a moment.'
      pushAI(fetchingMsg)
      speakWithBrowser(fetchingMsg)
      fetch(`${API}/api/orders`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(r => r.ok ? r.json() : Promise.reject(new Error(`Orders fetch failed: ${r.status}`)))
        .then(data => {
          const fetchedOrders = data.items || data || []
          setOrders(fetchedOrders)
          ordersRef.current = fetchedOrders
          lastSpokenOrdersRef.current = fetchedOrders
          let msg
          if (fetchedOrders.length === 0) {
            msg = 'You have no orders yet.'
            pushAI(msg)
            speakWithBrowser(msg, () => startListening())
          } else {
            const count = fetchedOrders.length
            msg = `You have ${count} ${count === 1 ? 'order' : 'orders'}. `
            fetchedOrders.forEach((order, i) => {
              const itemNames = (order.items || []).map(it => it.name || it.product_name || 'Product').filter(Boolean)
              const firstName = itemNames[0] || 'item'
              const displayName = itemNames.length > 1 ? `${firstName} and ${itemNames.length - 1} more` : firstName
              const amount = `rupees ${Number(order.total_amount || order.total || 0).toLocaleString('en-IN')}`
              const status = order.status || 'Order placed'
              msg += `Option ${i + 1}: ${displayName}, ${amount}, status ${status}. `
            })
            msg += 'Say option 1, option 2, and so on to hear full details of any order.'
            pushAI(msg)
            speakWithBrowser(msg, () => startListening())
          }
        })
        .catch(err => {
          console.error('Failed to fetch orders for voice:', err)
          // Fall back to already-loaded orders
          const fallback = ordersRef.current || []
          lastSpokenOrdersRef.current = fallback
          if (fallback.length === 0) {
            const errMsg = 'Could not load your orders right now. Please try again.'
            pushAI(errMsg)
            speakWithBrowser(errMsg, () => startListening())
          } else {
            const count = fallback.length
            let msg = `You have ${count} ${count === 1 ? 'order' : 'orders'}. `
            fallback.forEach((order, i) => {
              const itemNames = (order.items || []).map(it => it.name || it.product_name || 'Product').filter(Boolean)
              const firstName = itemNames[0] || 'item'
              const displayName = itemNames.length > 1 ? `${firstName} and ${itemNames.length - 1} more` : firstName
              const amount = `rupees ${Number(order.total_amount || order.total || 0).toLocaleString('en-IN')}`
              const status = order.status || 'Order placed'
              msg += `Option ${i + 1}: ${displayName}, ${amount}, status ${status}. `
            })
            msg += 'Say option 1, option 2, and so on to hear full details of any order.'
            pushAI(msg)
            speakWithBrowser(msg, () => startListening())
          }
        })
      return
    }

    // ═══════════════════════════════════════════════════════════════════
    // PRIORITY 5: IN-FLOW HANDLING
    // ═══════════════════════════════════════════════════════════════════
    
    if(voiceFlowRef.current) {
      // ✅ UNIFIED CHECKOUT: every answer goes through the checkout step
      // machine (same main mic, same speakWithBrowser voice as login).
      if(voiceFlowRef.current === 'checkout') {
        if(flowArmedRef.current && !flowBlockedRef.current) {
          pushUser(text)
          const handled = processCheckoutAnswer(text)
          console.log('🛒 processCheckoutAnswer result:', handled)
        } else {
          console.log('⏸️ Checkout not armed - ignoring user input:', text.substring(0, 50))
        }
        return
      }

      // ALWAYS allow escape from flow
      if(/\b(back|go back|take me back|return|home|go home|cancel|stop|exit)\b/i.test(norm)) {
        cancelFlow(); nav('home')
        const msg = /cancel|stop|exit/i.test(norm) ? 'Cancelled. Back to home page.' : 'You are now on the home page.'
        pushAI(msg)
        speakWithBrowser(msg, () => startListening())
        return
      }

      // Allow user to ask for help or repetition
      if (/^(?:help|repeat|say\s+again|can\s+you\s+repeat|didn't\s+(?:hear|understand)|unclear|sorry|what\s+again)/i.test(norm)) {
        const field = FLOWS[voiceFlowRef.current][flowStepRef.current]
        const question = FLOW_Q[voiceFlowRef.current][field]
        const msg = `Let me ask again. ${question}`
        pushAI(msg)
        speakWithBrowser(msg, () => {
          flowBlockedRef.current = false
          flowArmedRef.current = true
          startListening()
        })
        return
      }

      // Check if user is trying to search (break out of flow)
      const searchPatterns = [
        /(?:show\s+(?:me\s+)?|search\s+(?:for\s+)?|find\s+(?:me\s+)?|looking\s+for\s+|give\s+me\s+|get\s+me\s+)(.+)$/i,
        /^(?:search|find|show)\s+(.+)$/i,
      ]
      
      let isSearchCommand = false
      for (const pattern of searchPatterns) {
        const match = norm.match(pattern)
        if (match && match[1]) {
          const searchTerm = match[1].trim().replace(/^(?:a|an|some|the)\s+/i, '').trim()
          if (searchTerm.length > 2 && !searchTerm.match(/^(email|name|address)$/i)) {
            isSearchCommand = true
            console.log('✅ User wants to search during flow, breaking out:', searchTerm)
            cancelFlow()
            nav('home')
            performSearch(searchTerm)
            return
          }
        }
      }
      
      // NOT a search or escape command - process as flow answer ONLY if armed
      if (!isSearchCommand && flowArmedRef.current) {
        console.log('✅ Flow answer detected, processing...')
        const field = FLOWS[voiceFlowRef.current][flowStepRef.current]
        pushUser(text)
        const success = processFlowAnswer(text)
        console.log('📋 processFlowAnswer result:', success)
        return
      } else if (!isSearchCommand && !flowArmedRef.current) {
        console.log('⏸️ Flow not armed - ignoring user input:', text.substring(0, 50))
        return
      }
    }

    // ═══════════════════════════════════════════════════════════════════
    // PRIORITY 6: EVERYTHING ELSE → SEND TO GEMINI AI
    // Let Gemini AI handle product search, questions, and conversations
    // ═══════════════════════════════════════════════════════════════════
    
    console.log('🤖 Sending to Gemini AI for natural language understanding:', text)
    doSearch(text)
  }


  async function doSearch(text) {
    // Add typing indicator message
    const typingId = Date.now()
    setMessages(m => [...m, { from: 'ai', text: '...', id: typingId, typing: true }])
    
    // Create abort controller for this search
    const abortController = new AbortController()
    searchAbortRef.current = abortController

    try {
      const userQuery = userRef.current?.id ? `?user_id=${encodeURIComponent(userRef.current.id)}` : ''
      const apiUrl = `${API}/api/assistant/stream${userQuery}`
      console.log('🚀 Calling Gemini API:', apiUrl)
      console.log('📦 Payload:', { message: text, language: 'en', current_page: pageRef.current || 'home' })
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          language: 'en',
          conversation_id: userRef.current?.id || undefined,
          current_page: pageRef.current || 'home'
        }),
        signal: abortController.signal,
      })

      console.log('✅ Response received:', response.status, response.ok)

      if (!response.ok) {
        console.error('❌ Response not OK:', response.status, response.statusText)
        throw new Error('Stream failed')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      
      let accumulatedText = ''
      let currentMessageId = Date.now() + 1
      let productsData = null
      let actionData = null
      
      // Remove typing indicator
      setMessages(m => m.filter(msg => msg.id !== typingId))
      
      // Add initial empty message for streaming text
      setMessages(m => [...m, { from: 'ai', text: '', id: currentMessageId }])

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        // Stop streaming if the unified checkout flow started mid-stream
        if (voiceFlowRef.current === 'checkout') {
          console.log('🔇 Checkout active — stopping SSE stream mid-read')
          reader.cancel().catch(() => {})
          // Finalize the partial message rather than removing it
          if (accumulatedText.trim()) {
            setMessages(m => m.map(msg =>
              msg.id === currentMessageId
                ? { ...msg, text: accumulatedText.trim() }
                : msg
            ))
          } else {
            setMessages(m => m.filter(msg => msg.id !== typingId && msg.id !== currentMessageId))
          }
          return
        }

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              
              if (data.type === 'typing') {
                // Typing indicator already shown
                continue
              } else if (data.type === 'text') {
                // Accumulate text and update message in real-time
                accumulatedText += data.text
                console.log('📨 Received text chunk:', data.text, '| Total:', accumulatedText.length)
                setMessages(m => m.map(msg =>
                  msg.id === currentMessageId
                    ? { ...msg, text: accumulatedText }
                    : msg
                ))
              } else if (data.type === 'action') {
                actionData = data
              } else if (data.type === 'products') {
                productsData = data
              } else if (data.type === 'done') {
                // Streaming complete
                break
              } else if (data.type === 'error') {
                console.error('Stream error:', data.error)
                setMessages(m => m.map(msg =>
                  msg.id === currentMessageId
                    ? { ...msg, text: 'Sorry, something went wrong.' }
                    : msg
                ))
              }
            } catch (e) {
              console.error('Parse error:', e)
            }
          }
        }
      }

      // Process actions after streaming completes
      if (actionData) {
        if (actionData.action === 'add_to_cart' && actionData.product) {
          addToCart(actionData.product, false)
          speakWithBrowser(accumulatedText, () => startListening())
          return
        } else if (actionData.action === 'show_product_details' && actionData.product) {
          setSelected(actionData.product)
          setActiveProduct(actionData.product)
          speakWithBrowser(accumulatedText, () => startListening())
          return
        }
      }

      // Process products search results
      if (productsData) {
        // Always clean the search query for better voice readability
        const cleanTerm = cleanSpokenQuery(productsData.search_query || text)
        if (productsData.products && productsData.products.length > 0) {
          setSearchResults(productsData.products)
          setSearchQuery(cleanTerm)
          setQuery(cleanTerm)
          setLastSpokenOptions(productsData.products)
          lastSpokenOptionsRef.current = productsData.products  // ✅ STORE in ref too!
          setActiveProduct(productsData.products[0])
          productsJustShownRef.current = true  // Set flag when products shown
          console.log('✅ Products stored in ref:', lastSpokenOptionsRef.current.length, 'products')
          if (pageRef.current !== 'home') nav('home')
          
          // Instant visual scroll
          setTimeout(() => {
            const el = document.getElementById('search-results-section') || document.getElementById('shop')
            el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }, 150)
          
          // Enhanced voice-guided product listing for blind users
          const productCount = productsData.products.length
          let productSummary = `I found ${productCount} ${productCount === 1 ? 'product' : 'products'} for ${cleanTerm}. `
          
          // Read first 5 products aloud with "Option" prefix
          const productsToRead = productsData.products.slice(0, 5)
          productsToRead.forEach((product, index) => {
            const price = product.price ? `₹${product.price}` : 'price not available'
            const rating = product.rating ? `, rated ${product.rating} stars` : ''
            productSummary += `Option ${index + 1}: ${product.name} by ${product.brand || 'unknown brand'}, ${price}${rating}. `
          })
          
          if (productCount > 5) {
            productSummary += `And ${productCount - 5} more. `
          }
          
          // Guide user on next actions
          productSummary += 'Would you like to know more about any option? You can say "tell me about option 1" or "add option 1 to cart".'
          
          // Speak the product summary
          speakWithBrowser(productSummary, () => startListening())
          return
        } else {
          // No products found - Let Gemini AI handle the response intelligently
          setSearchResults([])
          setSearchQuery(cleanTerm)
          setQuery(cleanTerm)
          if (pageRef.current !== 'home') nav('home')
          
          // Gemini AI already provided a conversational response
          // Just speak the AI's response (which is more natural than hardcoded message)
          // The AI response is already in accumulatedText
          if (accumulatedText && accumulatedText.length > 10) {
            // Use Gemini's natural response
            speakWithBrowser(accumulatedText, () => startListening())
          } else {
            // Fallback if Gemini didn't respond
            const fallbackMsg = `I couldn't find any products matching "${cleanTerm}". Would you like to try searching for something else?`
            pushAI(fallbackMsg)
            speakWithBrowser(fallbackMsg, () => startListening())
          }
          return
        }
      }

      // Speak the accumulated text
      console.log('🗣️ Final accumulated text length:', accumulatedText.length, '| Text:', accumulatedText.substring(0, 100))
      if (!accumulatedText || accumulatedText.length < 5) {
        console.error('❌ No meaningful text received from Gemini!')
        const fallback = 'I apologize, I had trouble understanding that. Could you please try again?'
        pushAI(fallback)
        speakWithBrowser(fallback, () => startListening())
        return
      }
      speakWithBrowser(accumulatedText, () => startListening())
      
    } catch (error) {
      console.error('❌ Search error:', error)
      console.error('❌ Error details:', error.message, error.stack)
      // Remove typing indicator on error
      setMessages(m => m.filter(msg => msg.id !== typingId))
      pushAI('Search unavailable right now.')
      speakWithBrowser('Sorry, I could not connect to the AI service.', () => startListening())
    }
  }

  // Manual search function (typing in search bar OR voice command)
  async function performSearch(searchTerm) {
    try {
      // Navigate to home page if not already there
      if (pageRef.current !== 'home') nav('home')
      
      // Fetch products from backend API
      const items = await fetchAllProducts(searchTerm)
      
      if (items.length > 0) {
        // Show search results
        setSearchResults(items)
        setSearchQuery(searchTerm)
        setQuery(searchTerm)  // Fill search bar
        setLastSpokenOptions(items)
        lastSpokenOptionsRef.current = items
        setActiveProduct(items[0])
        
        // Scroll to results
        setTimeout(() => {
          const el = document.getElementById('search-results-section') || document.getElementById('shop')
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 150)
        
        // Read products aloud for blind users
        const productCount = items.length
        let productSummary = `I found ${productCount} ${productCount === 1 ? 'product' : 'products'} for ${searchTerm}. `
        
        // Read first 5 products aloud
        const productsToRead = items.slice(0, 5)
        productsToRead.forEach((product, index) => {
          const price = product.price ? `₹${product.price}` : 'price not available'
          productSummary += `Product ${index + 1}: ${product.name} by ${product.brand || 'unknown brand'}, ${price}. `
        })
        
        if (productCount > 5) {
          productSummary += `And ${productCount - 5} more products. `
        }
        
        productSummary += 'Say "add to cart" to add the first product, or say a product number to hear more details.'
        
        // Speak the results
        speakWithBrowser(productSummary, () => startListening())
      } else {
        // No results found
        setSearchResults([])
        setSearchQuery(searchTerm)
        setQuery(searchTerm)  // Fill search bar
        
        setTimeout(() => {
          const el = document.getElementById('search-results-section') || document.getElementById('shop')
          el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 150)
        
        // Tell the user clearly and immediately, then offer available alternatives.
        speakWithBrowser(`I'm sorry, ${searchTerm} is not available right now. Would you like to search for another product?`, () => startListening())
      }
    } catch (error) {
      console.error('Search error:', error)
      setSearchResults([])
      setSearchQuery(searchTerm)
      setQuery(searchTerm)  // Fill search bar anyway
      speakWithBrowser('Sorry, search is not available right now. Please try again.', () => startListening())
    }
  }

  /* ══════════════════════════════════════
     BROWSER-BASED VOICE (FREE - No Backend Needed)
  ══════════════════════════════════════ */
  const recognitionRef = useRef(null)
  const wakeWordListenerRef = useRef(null)
  const [isWakeWordMode, setIsWakeWordMode] = useState(false)
  
  // Wake word detection - always listening for "Hey Echo"
  function startWakeWordListener() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      return
    }
    
    if (wakeWordListenerRef.current) return // Already listening
    
    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
      const recognition = new SpeechRecognition()
      
      recognition.lang = 'en-IN'
      recognition.continuous = true // Keep listening
      recognition.interimResults = false
      
      recognition.onresult = (event) => {
        const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase().trim()
        console.log('🎧 Wake word listener heard:', transcript)
        
        // Check for wake word
        if (/\b(hey\s+echo|hi\s+echo|hello\s+echo|echo)\b/i.test(transcript)) {
          console.log('✅ Wake word detected! Activating main microphone...')
          // Stop wake word listener
          if (wakeWordListenerRef.current) {
            wakeWordListenerRef.current.stop()
            wakeWordListenerRef.current = null
          }
          setIsWakeWordMode(false)
          // Play quick beep sound and activate main mic immediately
          const beep = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+Dyvm0hBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFApGn+DyvmwhBDBfz/LWfCsFKXnJ8N+SOwgYarjq66xWFA==')
          beep.play().catch(() => {}) // Silent fail if audio blocked
          // Immediately start listening (no delay)
          setTimeout(() => startListening(), 200)
        }
      }
      
      recognition.onerror = (event) => {
        if (event.error === 'no-speech') {
          // Silently restart
          setTimeout(() => startWakeWordListener(), 500)
        }
      }
      
      recognition.onend = () => {
        wakeWordListenerRef.current = null
        // Auto-restart wake word listener
        setTimeout(() => startWakeWordListener(), 500)
      }
      
      wakeWordListenerRef.current = recognition
      recognition.start()
      setIsWakeWordMode(true)
      console.log('🎧 Wake word listener started - say "Hey Echo" to activate')
      
    } catch (error) {
      console.error('Wake word listener error:', error)
    }
  }
  
  function stopWakeWordListener() {
    if (wakeWordListenerRef.current) {
      wakeWordListenerRef.current.stop()
      wakeWordListenerRef.current = null
      setIsWakeWordMode(false)
    }
  }
  
  function startListening() {
    if(!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      pushAI('Voice recognition is not supported in your browser. Please use Chrome, Edge, or Safari.')
      return
    }

    // ✅ PHASE 3: Verify speech is finished before starting mic
    if (speechInProgressRef.current) {
      console.log('⚠️ Speech still playing, deferring mic start')
      setTimeout(() => startListening(), 100)
      return
    }

    // Don't start a new session if one is already running
    if (recognitionRef.current) {
      console.log('⚠️ Recognition already running, skipping start')
      return
    }

    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
      const recognition = new SpeechRecognition()

      const lang = 'en-IN'  // English only
      recognition.lang = lang
      recognition.continuous = false  // Changed back to false to prevent infinite loops
      recognition.interimResults = false  // Only final results

      recognition.onstart = () => {
        // DON'T interrupt Echo when mic starts - let Echo finish speaking
        setListening(true)
        setVoiceStatus('live')
        console.log('✅ Listening started - speak now!')
      }

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript
        console.log('🎧 You said:', transcript)
        
        if (!transcript?.trim()) {
          console.log('⚠️ Empty transcript, restarting...')
          setTimeout(() => startListening(), 500)
          return
        }
        
        // Check if Echo is speaking - interrupt if user wants to
        if (window.speechSynthesis.speaking) {
          const lowerTranscript = transcript.toLowerCase().trim()
          // Always interrupt on explicit stop commands
          if (/\b(stop|wait|pause|quiet|silence|shut\s+up|be\s+quiet)\b/i.test(lowerTranscript)) {
            console.log('🛑 User requested stop during speech')
            interruptSpeech()
            pushAI('Stopped.')
            speakWithBrowser('Okay.', () => startListening())
            return
          }
          // For any other input during speech, interrupt and process the new command
          console.log('🛑 User interrupted with new command')
          interruptSpeech()
        }
        
        // Process the command
        handleInput(transcript)
      }

      recognition.onerror = (event) => {
        console.error('❌ Speech error:', event.error)
        setListening(false)
        setVoiceStatus('idle')
        recognitionRef.current = null
        
        if (event.error === 'no-speech') {
          console.log('⚪ No speech detected - NOT auto-restarting')
        } else if (event.error === 'not-allowed' || event.error === 'permission-denied') {
          setVoiceStatus('error')
          pushAI('❌ Microphone permission denied. Please enable microphone access.')
        } else if (event.error === 'aborted') {
          console.log('⚠️ Recognition aborted - NOT auto-restarting')
        } else {
          console.log('⚠️ Error:', event.error)
        }
      }

      recognition.onend = () => {
        console.log('🔄 Recognition ended')
        setListening(false)
        setVoiceStatus('idle')
        recognitionRef.current = null
        
        // DO NOT auto-restart - let user manually click mic
        // OR let flow handler restart it explicitly
        console.log('⏸️ Recognition ended - NOT auto-restarting (prevents loop)')
      }

      recognitionRef.current = recognition
      console.log('🎤 Starting recognition...')
      recognition.start()

    } catch (err) {
      console.error('❌ Failed to start recognition:', err)
      setListening(false)
      setVoiceStatus('error')
      recognitionRef.current = null
      pushAI('Failed to start voice recognition. Please try again.')
    }
  }

  useEffect(() => {
    startListeningRef.current = startListening
  }, [startListening])

  function stopVoice() {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
    }
    setListening(false)
    setVoiceStatus('idle')
  }

  // Helper function to simulate voice input for suggestion chips
  function simulateVoiceInput(text) {
    setUserInput(text)
    handleUserInput(text)
  }

  function toggleListening() {
    console.log('🎤 Mic button clicked! Current state:', { listening, voiceStatus })

    if(voiceStatus==='connecting') {
      console.log('⚠️ Still connecting, please wait...')
      return
    }
    
    // If Echo is speaking, interrupt and start listening
    if (window.speechSynthesis.speaking) {
      console.log('🛑 Interrupting Echo speech')
      interruptSpeech()
      startListening()
      return
    }
    
    // Simple toggle: listening ON/OFF
    if (listening) {
      // Stop listening
      console.log('🔄 Stopping listening')
      stopVoice()
      setListening(false)
      setVoiceStatus('idle')
      if (recognitionRef.current) {
        recognitionRef.current.stop()
        recognitionRef.current = null
      }
    } else {
      // Start listening
      console.log('🎤 Starting listening now...')
      startListening()
    }
  }

  const statusLabel = voiceStatus==='connecting' ? UI.connecting
    : voiceStatus==='error' ? UI.error
    : listening
      ? (voiceFlow ? `Step ${flowStep+1}/${FLOWS[voiceFlow]?.length} — say your answer` : UI.listening)
      : UI.mic

  /* ══════════════════════════════════════
     FLIPKART-STYLE HEADER
  ══════════════════════════════════════ */
  const Header = React.memo(function Header() {
    const closeMobileMenu = () => setMobileMenuOpen(false)
    return (
      <>
        <header className="new-site-header">
          {/* Logo/Brand */}
          <a className="new-brand" href="#/" onClick={e=>{ e.preventDefault(); closeMobileMenu(); nav('home') }} aria-label="VoxNexa home">
            <span className="new-brand-mark"><Zap size={17} fill="currentColor"/></span>
            <span>Vox<span>Nexa</span></span>
          </a>
          
          {/* Search Bar - Flipkart Style */}
          <div className="new-search">
            <svg 
              width="16" 
              height="16" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="#2874f0" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round"
              className="search-icon"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8"></circle>
              <path d="m21 21-4.3-4.3"></path>
            </svg>
            <input 
              type="text"
              value={query} 
              onChange={e=>setQuery(e.target.value)}
              onKeyDown={e=>{ 
                if(e.key==='Enter'){ 
                  e.preventDefault()
                  if(query.trim()) {
                    performSearch(query.trim())
                  } else {
                    setSearchResults(null)
                    setSearchQuery('')
                  }
                }
              }}
              placeholder="Search for products, brands and more" 
              aria-label="Search products"
              autoComplete="off"
            />
            <button 
              className={`voice-icon-btn ${listening ? 'listening' : ''}`}
              onClick={toggleListening}
              aria-label={listening ? 'Stop voice search' : 'Search by voice'}
              type="button"
            >
              {voiceStatus === 'connecting' ? (
                <Loader2 size={16} className="spin"/>
              ) : listening ? (
                <MicOff size={16}/>
              ) : (
                <Mic size={16}/>
              )}
            </button>
          </div>

          {/* Navigation Links - Desktop Only */}
          <nav className="new-main-nav" aria-label="Main navigation">
            <a className={page === 'home' ? 'active' : ''} href="#/" onClick={e=>{ e.preventDefault(); nav('home') }}>
              Home
            </a>
            <a className={page === 'categories' ? 'active' : ''} href="#/categories" onClick={e=>{ e.preventDefault(); nav('categories') }}>
              Categories
            </a>
            <a className={page === 'products' ? 'active' : ''} href="#/products" onClick={e=>{ e.preventDefault(); nav('products') }}>
              Products
            </a>
            {user && (
              <a className={page === 'orders' ? 'active' : ''} href="#/orders" onClick={e=>{ e.preventDefault(); nav('orders') }}>
                My Orders
              </a>
            )}
          </nav>
          
          {/* Right Actions */}
          <div className="new-header-actions">
            {/* Account/Login Button */}
            {user ? (
              <div className="new-account-wrap">
                <button className="new-account-button header-btn" onClick={()=>setAccountMenuOpen(open=>!open)}
                  aria-label={`My account: ${user.name}`} aria-expanded={accountMenuOpen}>
                  <UserRound size={16}/>
                  <span>{user.name.split(' ')[0]}</span>
                  <ChevronDown size={14}/>
                </button>
                {accountMenuOpen && (
                  <div className="new-account-menu" role="menu">
                    <div className="account-menu-header">
                      <span className="new-avatar-large">{user.name.charAt(0).toUpperCase()}</span>
                      <div>
                        <strong>{user.name}</strong>
                        <p>{user.email}</p>
                      </div>
                    </div>
                    <button role="menuitem" onClick={()=>{ setAccountMenuOpen(false); nav('profile') }}>
                      <UserRound size={16}/> My Profile
                    </button>
                    <button role="menuitem" onClick={()=>{ setAccountMenuOpen(false); nav('orders') }}>
                      <Package size={16}/> Orders
                    </button>
                    <hr />
                    <button role="menuitem" className="account-menu-signout" onClick={()=>{ setAccountMenuOpen(false); logout() }}>
                      <LogOut size={16}/> Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button className="new-signin-button header-btn" onClick={()=>nav('login')} aria-label="Sign in">
                <UserRound size={16}/>
                <span>Login</span>
              </button>
            )}

            {/* Cart Button */}
            <button className="new-bag-button header-btn" onClick={()=>nav('cart')} aria-label={`Cart ${cartCount} items`}>
              <ShoppingBag size={18}/>
              <span>Cart</span>
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </button>
            
            {/* Mobile Menu Toggle */}
            <button className="new-menu-button" onClick={()=>setMobileMenuOpen(open=>!open)} 
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'} aria-expanded={mobileMenuOpen}>
              {mobileMenuOpen ? <X size={22}/> : <Menu size={22}/>} 
            </button>
          </div>
        </header>
        
        {/* Mobile Menu Panel */}
        {mobileMenuOpen && (
          <div className="new-mobile-panel" role="dialog" aria-label="Mobile navigation">
            <div className="new-mobile-panel-inner">
              <div className="mobile-menu-header">
                <h3>Welcome{user ? `, ${user.name.split(' ')[0]}` : ''}</h3>
                {!user && <button className="btn-primary" onClick={()=>{ closeMobileMenu(); nav('login') }}>Sign in</button>}
              </div>
              <div className="mobile-menu-links">
                <a href="#/" onClick={e=>{ e.preventDefault(); closeMobileMenu(); nav('home') }}>
                  <Sparkles size={18}/> Home
                </a>
                <a href="#/categories" onClick={e=>{ e.preventDefault(); closeMobileMenu(); nav('categories') }}>
                  <Sparkles size={18}/> Categories
                </a>
                <a href="#/products" onClick={e=>{ e.preventDefault(); closeMobileMenu(); nav('products') }}>
                  <Package size={18}/> Products
                </a>
                {user && (
                  <a href="#/orders" onClick={e=>{ e.preventDefault(); closeMobileMenu(); nav('orders') }}>
                    <Package size={18}/> My Orders
                  </a>
                )}
                <button onClick={()=>{ closeMobileMenu(); nav(user ? 'profile' : 'login') }}><UserRound size={17}/> {user ? 'My account' : 'Sign in'}</button>
                <button onClick={()=>{ closeMobileMenu(); nav('cart') }}><ShoppingBag size={17}/> My bag <span>{cartCount}</span></button>
              </div>
            </div>
          </div>
        )}
      </>
    )
  })

  /* ══════════════════════════════════════
     SHARED COMPANION BAR
  ══════════════════════════════════════ */
  function CompanionBar() {
    return (
      <div className="companion-bar" role="region" aria-label="Echo voice companion">
        <div className="companion-mic-wrap">
          <button
            className={`companion-mic${listening?' listening':voiceStatus==='connecting'?' connecting':voiceStatus==='speaking'?' speaking':voiceStatus==='error'?' error':''}`}
            onClick={toggleListening}
            aria-label={voiceStatus==='connecting'?'Connecting…':voiceStatus==='speaking'?'VoxNexa speaking (say "stop" to interrupt)':listening?'Stop VoxNexa':'Start VoxNexa'}
            aria-pressed={listening}
            disabled={voiceStatus==='connecting'}
          >
            {voiceStatus==='connecting'
              ? <Loader2 size={24} className="spin"/>
              : listening ? <MicOff size={24}/> : <Mic size={24}/>}
          </button>
          <span className="companion-status" aria-live="polite">{statusLabel}</span>
        </div>

        <div className="companion-last-msg" aria-live="assertive" aria-atomic="true">
          {voiceFlow
            ? <span className="flow-prompt">🎤 {FLOW_Q[voiceFlow]?.[FLOWS[voiceFlow]?.[flowStep]]}</span>
            : <span>{lastEchoMsg || UI.greeting}</span>}
        </div>

        <form className="companion-form"
          onSubmit={e=>{ e.preventDefault(); const v=e.currentTarget.elements.q.value.trim(); if(v){e.currentTarget.reset();handleInput(v)} }}>
          <input name="q" placeholder={UI.msg} aria-label={UI.msg} autoComplete="off"/>
          <button type="submit" aria-label="Send"><ArrowRight size={17}/></button>
        </form>

        <div className="companion-actions">
          <button className="companion-action-btn" onClick={()=>nav('cart')}>
            <ShoppingBag size={14}/> {cartCount>0&&<span className="companion-badge">{cartCount}</span>}
          </button>
          {user
            ? <button className="companion-action-btn" onClick={()=>nav('profile')}><UserRound size={14}/> {user.name.split(' ')[0]}</button>
            : <button className="companion-action-btn" onClick={()=>nav('register')}><UserRound size={14}/> Account</button>}
        </div>
      </div>
    )
  }

  /* ══════════════════════════════════════
     FLOW PROGRESS BAR
  ══════════════════════════════════════ */
  function FlowBar() {
    if(!voiceFlow) return null
    const icons = { 
      register:'🆕 Creating account', 
      login:'🔑 Signing in', 
      checkout:'� Checkout' 
    }
    
    const stepLabels = {
      register: {
        name: 'Name',
        email: 'Email'
      },
      login: {
        email: 'Email'
      },
      checkout: {
        payment_method: 'Payment',
        address: 'Address',
        place_order: 'Place Order'
      }
    }
    
    return (
      <div className="flow-progress" role="status" aria-live="polite">
        <span className="flow-label">{icons[voiceFlow]} — Step {flowStep+1}/{FLOWS[voiceFlow].length}</span>
        <div className="flow-steps">
          {FLOWS[voiceFlow].map((f,i)=>(
            <span key={f} className={`flow-step${i<flowStep?' done':i===flowStep?' active':''}`}>
              {i<flowStep?'✓':i+1} {stepLabels[voiceFlow][f] || f}
            </span>
          ))}
        </div>
        <button className="flow-cancel" onClick={()=>{ cancelFlow(); echoSay('Cancelled. How can I help?') }}>
          <X size={13}/> Cancel
        </button>
      </div>
    )
  }

  /* ══════════════════════════════════════
     HOME PAGE - FLIPKART STYLE
  ══════════════════════════════════════ */
  function LegacyHomePage() {
    return (
      <>
        <main id="top" className="home-main-flipkart">
          {/* HERO BANNER SECTION */}
          <section className="hero-banner-section">
            <div className="hero-banner-container">
              <div className="hero-banner-main">
                <div className="hero-banner-content">
                  <div className="hero-badge">
                    <Sparkles size={14}/>
                    <span>{user ? 'Welcome Back!' : 'Shop Smart with Voice'}</span>
                  </div>
                  <h1 className="hero-title">
                    {user ? (
                      <>Hi {user.name.split(' ')[0]},<br/>Ready to Shop?</>
                    ) : (
                      <>India's <span className="text-highlight">Smartest</span><br/>Voice Shopping Platform</>
                    )}
                  </h1>
                  <p className="hero-description">
                    {user
                      ? 'Continue your shopping journey or discover new products with our AI-powered voice assistant'
                      : 'Shop hands-free! Search products, add to cart, and checkout using just your voice'}
                  </p>
                  <div className="hero-actions">
                    <button className="btn-primary btn-large" onClick={toggleListening}>
                      {listening ? <MicOff size={18}/> : <Mic size={18}/>}
                      {listening ? 'Stop Voice Assistant' : 'Try Voice Shopping'}
                    </button>
                    {!user && (
                      <button className="btn-secondary btn-large" onClick={() => nav('products')}>
                        Browse Products <ArrowRight size={16}/>
                      </button>
                    )}
                  </div>
                  {user ? (
                    <div className="user-stats">
                      <div className="stat-item">
                        <ShoppingBag size={16}/>
                        <span><strong>{cartCount}</strong> items in cart</span>
                      </div>
                      <div className="stat-item">
                        <Package size={16}/>
                        <span><strong>{orders.length}</strong> orders</span>
                      </div>
                    </div>
                  ) : (
                    <div className="trust-indicators">
                      <div className="trust-item">
                        <CheckCircle size={16}/>
                        <span>10,000+ Happy Customers</span>
                      </div>
                      <div className="trust-item">
                        <CheckCircle size={16}/>
                        <span>100% Voice Accessible</span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="hero-banner-image">
                  <div className="voice-assistant-card">
                    <div className="voice-orb-large">
                      <button 
                        className={`voice-mic-btn ${listening ? 'listening' : ''}`}
                        onClick={toggleListening}
                        aria-label={listening ? 'Stop voice assistant' : 'Start voice assistant'}
                      >
                        {voiceStatus === 'connecting' ? (
                          <Loader2 size={32} className="spin"/>
                        ) : listening ? (
                          <MicOff size={32}/>
                        ) : (
                          <Mic size={32}/>
                        )}
                      </button>
                    </div>
                    <p className="voice-status-text">{statusLabel}</p>
                    <div className="voice-suggestions">
                      {listening ? (
                        <p className="listening-hint">Listening... Speak now</p>
                      ) : (
                        <>
                          <p className="suggestion-label">Try saying:</p>
                          <button className="suggestion-chip" onClick={() => { startListening(); setTimeout(() => simulateVoiceInput('show me laptops'), 500); }}>
                            "Show me laptops"
                          </button>
                          <button className="suggestion-chip" onClick={() => { startListening(); setTimeout(() => simulateVoiceInput('find headphones'), 500); }}>
                            "Find headphones"
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* CATEGORIES QUICK ACCESS */}
          <section className="categories-section">
            <div className="container">
              <div className="section-header">
                <h2 className="section-title">Shop by Category</h2>
                <button className="view-all-link" onClick={() => nav('categories')}>
                  View All <ArrowRight size={14}/>
                </button>
              </div>
              <div className="categories-grid">
                {CATEGORIES.map(([name, _, __, icon, desc]) => (
                  <button 
                    key={name}
                    className="category-card"
                    onClick={() => nav('categories')}
                  >
                    <span className="category-icon">{icon}</span>
                    <span className="category-name">{name}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* FEATURED PRODUCTS */}
          <section id="shop" className="featured-products-section">
            <div className="container">
              <div className="section-header">
                <h2 className="section-title">Featured Products</h2>
                <button className="view-all-link" onClick={() => nav('products')}>
                  View All <ArrowRight size={14}/>
                </button>
              </div>
              <div className="products-grid">
                {filteredProducts.slice(0, 8).map(product => (
                  <div key={product.id} className="product-card" onClick={() => { setSelected(product); setActiveProduct(product); }}>
                    <div className="product-image-container">
                      <img src={product.image} alt={product.name} className="product-image"/>
                    </div>
                    <div className="product-info">
                      <p className="product-brand">{product.brand}</p>
                      <h3 className="product-name">{product.name}</h3>
                      {product.rating && (
                        <div className="product-rating">
                          <Star size={10} fill="currentColor"/>
                          {product.rating}
                        </div>
                      )}
                      <div className="product-price-row">
                        <span className="product-price">₹{product.price?.toLocaleString('en-IN')}</span>
                        {product.original_price && product.original_price > product.price && (
                          <>
                            <span className="product-original-price">₹{product.original_price?.toLocaleString('en-IN')}</span>
                            <span className="product-discount">
                              {Math.round(((product.original_price - product.price) / product.original_price) * 100)}% off
                            </span>
                          </>
                        )}
                      </div>
                      <button className="add-button" onClick={(e) => { e.stopPropagation(); addToCart(product); }}>
                        ADD TO CART
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {user && (
            <section className="welcome-strip" aria-labelledby="welcome-actions-title">
              <div>
                <p className="eyebrow">Made for your next step</p>
                <h2 id="welcome-actions-title">What would you like to do?</h2>
              </div>
              <div className="welcome-actions">
                <button className="welcome-action" onClick={()=>document.getElementById('shop')?.scrollIntoView({behavior:'smooth'})}><Search size={18}/><span><strong>Find something new</strong><small>Browse the catalog</small></span><ArrowRight size={16}/></button>
                <button className="welcome-action" onClick={()=>nav('cart')}><ShoppingBag size={18}/><span><strong>Open your bag</strong><small>{cartCount ? `${cartCount} item${cartCount === 1 ? '' : 's'} waiting` : 'Your bag is empty'}</small></span><ArrowRight size={16}/></button>
                <button className="welcome-action" onClick={()=>nav('profile')}><Package size={18}/><span><strong>Review your orders</strong><small>{orders.length ? `${orders.length} order${orders.length === 1 ? '' : 's'} placed` : 'No orders yet'}</small></span><ArrowRight size={16}/></button>
              </div>
            </section>
          )}

          <section className="shopping-steps" aria-labelledby="shopping-steps-title">
            <div className="steps-intro">
              <p className="eyebrow"><Sparkles size={13}/> A clear path to checkout</p>
              <h2 id="shopping-steps-title">Shopping that tells you <em>what happens next.</em></h2>
              <p>Echo will describe each step aloud. You can use your voice, keyboard, or buttons at any time.</p>
            </div>
            <ol className="steps-list">
              <li><span className="step-number">01</span><strong>Find something</strong><span>Ask Echo or browse the catalog.</span></li>
              <li><span className="step-number">02</span><strong>Review your bag</strong><span>Check quantities and your total.</span></li>
              <li><span className="step-number">03</span><strong>Confirm delivery</strong><span>Give your address and confirm the order.</span></li>
            </ol>
          </section>

          {/* SEARCH RESULTS SECTION */}
          {searchResults !== null && (
            <section className="search-results-section" id="search-results-section" aria-label="Search results">
              <div className="search-results-header">
                <div>
                  <p className="eyebrow"><Sparkles size={13}/> Instant Search</p>
                  <h2 className="search-results-title">
                    Results for <em>"{searchQuery || query}"</em>
                    <span className="search-count-pill">{searchResults.length} {searchResults.length === 1 ? 'item' : 'items'}</span>
                  </h2>
                </div>
                <button className="clear-search-btn" onClick={() => { setSearchResults(null); setSearchQuery(''); setQuery(''); }}>
                  <X size={14}/> Clear search
                </button>
              </div>

              {searchResults.length ? (
                <div className="product-grid" role="list">
                  {searchResults.map((product, idx) => (
                    <article className="product-card" key={product.id} role="listitem"
                      onClick={() => displayProductDetails(product, idx + 1)}
                      onKeyDown={e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); displayProductDetails(product, idx + 1); } }}
                      tabIndex="0" aria-label={`Option ${idx + 1}: ${product.name}`}>
                      <div className="product-image">
                        <span className="product-option-tag">Option {idx + 1}</span>
                        <img src={product.image} alt={product.name} />
                        <span className="product-tag" style={{left: 'auto', right: '12px'}}>{product.stock === 0 ? 'Out of stock' : 'Available'}</span>
                        <button className="quick-view" onClick={e => { e.stopPropagation(); displayProductDetails(product, idx + 1); }}>
                          View details
                        </button>
                      </div>
                      <div className="product-info">
                        <div className="product-meta">
                          <span>{product.brand}</span>
                          <span className="rating"><Star size={11} fill="currentColor"/> {product.rating || 'New'}</span>
                        </div>
                        <h3>{product.name}</h3>
                        <div className="price">
                          <strong>₹{product.price?.toLocaleString('en-IN')}</strong>
                          <del>₹{(product.original_price || product.original)?.toLocaleString('en-IN')}</del>
                        </div>
                        <button className="add-button" onClick={e => { e.stopPropagation(); addToCart(product); }} disabled={!product.stock}
                          aria-label={`Add Option ${idx + 1}, ${product.name} to bag`}>
                          Add to bag <Plus size={14}/>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="catalog-empty" role="status">
                  <ShoppingBag size={30}/>
                  <h3>No products found for "{searchQuery || query}".</h3>
                  <p>Try searching for notebooks, headphones, shirts, or loafers.</p>
                  <button className="primary-button" style={{margin: '16px auto 0'}} onClick={() => { setSearchResults(null); setSearchQuery(''); setQuery(''); }}>
                    View full catalog
                  </button>
                </div>
              )}
            </section>
          )}

          {/* CATEGORIES */}
          <section className="category-section" id="discover">
            <div className="section-heading">
              <div><p className="eyebrow">Browse by category</p><h2>What are you <em>looking for?</em></h2></div>
            </div>
            <div className="category-grid" role="list">
              {CATEGORIES.map(([name,,,icon,desc])=>(
                <button className="category-card" key={name} role="listitem"
                  onClick={()=>{ setActiveCategory(name); document.getElementById('shop')?.scrollIntoView({behavior:'smooth'}) }}
                  aria-label={`${name} — ${desc}`}>
                  <span className="cat-icon" aria-hidden="true">{icon}</span>
                  <strong className="cat-name">{name}</strong>
                  <span className="cat-desc">{desc}</span>
                  <span className="cat-arrow" aria-hidden="true"><ArrowRight size={17}/></span>
                </button>
              ))}
            </div>
          </section>

          {/* SHOP */}
          <section className="shop-section" id="shop">
            <div className="section-heading shop-heading">
              <div><p className="eyebrow">The full catalog</p><h2>Good things, <em>well chosen.</em></h2><p className="catalog-count" aria-live="polite">{filteredProducts.length} products ready to browse</p></div>
              <div className="filter-row" role="group">
                {['All','Electronics','Home & Kitchen','Personal Care','Education'].map(cat=>(
                  <button key={cat} className={activeCategory===cat?'filter active':'filter'}
                    onClick={()=>setActiveCategory(cat)} aria-pressed={activeCategory===cat}>{cat}</button>
                ))}
                <ChevronDown size={14}/>
              </div>
            </div>

            {filteredProducts.length ? (
              <div className="product-grid" role="list">
                {filteredProducts.map((product, index)=>(
                  <article className="product-card" key={product.id} role="listitem"
                    onClick={()=>displayProductDetails(product, index + 1)}
                    onKeyDown={e=>{ if(e.key==='Enter'||e.key===' '){e.preventDefault();displayProductDetails(product, index + 1); } }}
                    tabIndex="0" aria-label={`Option ${index + 1}: View details for ${product.name}`}>
                    <div className="product-image">
                      {index < 5 && <span className="product-option-tag">Option {index + 1}</span>}
                      <img src={product.image} alt={product.name}/>
                      <span className="product-tag" style={{left: 'auto', right: index < 5 ? '12px' : 'auto'}}>{product.stock===0?'Out of stock':'Available'}</span>
                      <button className={wishlist.includes(product.id)?'heart active':'heart'}
                        onClick={e=>{e.stopPropagation();toggleWishlist(product.id)}} aria-pressed={wishlist.includes(product.id)}
                        aria-label={`${wishlist.includes(product.id)?'Remove':'Save'} ${product.name}`}>
                        <Heart size={16} fill={wishlist.includes(product.id)?'currentColor':'none'}/>
                      </button>
                      <button className="quick-view" onClick={e=>{e.stopPropagation();displayProductDetails(product, index + 1); }}>View details</button>
                    </div>
                    <div className="product-info">
                      <div className="product-meta">
                        <span>{product.brand}</span>
                        <span className="rating"><Star size={11} fill="currentColor"/> {product.rating||'New'}</span>
                      </div>
                      <h3>{product.name}</h3>
                      <div className="price">
                        <strong>₹{product.price?.toLocaleString('en-IN')}</strong>
                        <del>₹{product.original_price?.toLocaleString('en-IN')}</del>
                      </div>
                      <button className="add-button" onClick={e=>{e.stopPropagation();addToCart(product)}} disabled={!product.stock}
                        aria-label={`Add ${product.name} to bag`}>
                        Add to bag <Plus size={14}/>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="catalog-empty" role="status">
                <ShoppingBag size={30}/>
                <h3>No products found.</h3>
                <p>Try searching or pick a category above.</p>
              </div>
            )}
          </section>

          <section className="assistant-banner">
            <div className="assistant-icon"><Bot size={26}/></div>
            <div>
              <p className="eyebrow">Voice-powered</p>
              <h2>Everything by voice.<br/><em>Just speak.</em></h2>
            </div>
            <p>"Create my account" · "Add shoes to bag" · "Checkout"<span>Echo handles it all.</span></p>
            <button className="voice-button" onClick={toggleListening}><Mic size={18}/><span>Talk to Echo</span></button>
          </section>
        </main>

        <footer id="about">
          <a className="brand" href="#/"><span className="brand-mark"><Zap size={14} fill="currentColor"/></span>Echo<span>Shop</span></a>
          <span>Accessible shopping for everyone.</span>
          <div>
            <a href="#/" onClick={e=>{e.preventDefault();nav('home')}}>Shop</a>
            <a href="#/" onClick={e=>{e.preventDefault();nav(user?'profile':'login')}}>Account</a>
          </div>
        </footer>

        {/* Quick-view modal */}
        {selected && (
          <div className="modal-backdrop" onClick={()=>setSelected(null)}>
            <div className="product-modal" onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="product-detail-title">
              <button className="icon-button close-modal" onClick={()=>setSelected(null)} aria-label="Close"><X size={17}/></button>
              <ProductGallery product={selected}/>
              <div className="modal-copy">
                <p className="eyebrow">{selected.brand}</p>
                <h2 id="product-detail-title">{selected.name}</h2>
                <div className="modal-rating"><Star size={13} fill="currentColor"/> {selected.rating} <span>· {selected.reviews} reviews</span></div>
                <p>{selected.description}</p>
                {selected.specs?.length > 0 && <ul className="product-specs">{selected.specs.map(spec=><li key={spec}>{spec}</li>)}</ul>}
                <div className="price">
                  <strong>₹{selected.price?.toLocaleString('en-IN')}</strong>
                  <del>₹{(selected.original||selected.original_price)?.toLocaleString('en-IN')}</del>
                </div>
                {selected.stock !== undefined && (
                  <p className="stock-info" style={{marginTop: '12px', fontSize: '14px', color: selected.stock > 0 ? '#27ae60' : '#e74c3c', fontWeight: '500'}}>
                    {selected.stock > 0 ? `✓ ${selected.stock} in stock` : '✗ Out of stock'}
                  </p>
                )}
                <button className="primary-button full" onClick={()=>{ addToCart(selected); setSelected(null) }}>Add to bag <Plus size={15}/></button>
                <button className="secondary-button full" onClick={()=>{ if(addToCart(selected)) nav('cart') }}>Buy now <ArrowRight size={15}/></button>
              </div>
            </div>
          </div>
        )}
      </>
    )
  }

  function HomePage() {
    const catalogProducts = searchResults !== null ? searchResults : filteredProducts
    const visibleProducts = catalogProducts.slice(0, 8)

    return (
      <>
        <main id="top" className="home-main-flipkart">
          {/* HERO BANNER SECTION */}
          <section className="hero-banner-section">
            <div className="hero-banner-container">
              <div className="hero-banner-main">
                <div className="hero-banner-content">
                  <div className="hero-badge">
                    <Sparkles size={14}/>
                    <span>{user ? 'Welcome Back!' : 'Shop Smart with Voice'}</span>
                  </div>
                  <h1 className="hero-title">
                    {user ? (
                      <>Hi {user.name.split(' ')[0]},<br/>Ready to Shop?</>
                    ) : (
                      <>India's <span className="text-highlight">Smartest</span><br/>Voice Shopping Platform</>
                    )}
                  </h1>
                  <p className="hero-description">
                    {user
                      ? 'Continue your shopping journey or discover new products with our AI-powered voice assistant'
                      : 'Shop hands-free! Search products, add to cart, and checkout using just your voice'}
                  </p>
                  <div className="hero-actions">
                    <button className="btn-primary btn-large" onClick={toggleListening}>
                      {listening ? <MicOff size={18}/> : <Mic size={18}/>}
                      {listening ? 'Stop Voice Assistant' : 'Try Voice Shopping'}
                    </button>
                    {!user && (
                      <button className="btn-secondary btn-large" onClick={() => nav('products')}>
                        Browse Products <ArrowRight size={16}/>
                      </button>
                    )}
                  </div>
                  {user ? (
                    <div className="user-stats">
                      <div className="stat-item">
                        <ShoppingBag size={16}/>
                        <span><strong>{cartCount}</strong> items in cart</span>
                      </div>
                      <div className="stat-item">
                        <Package size={16}/>
                        <span><strong>{orders.length}</strong> orders</span>
                      </div>
                    </div>
                  ) : (
                    <div className="trust-indicators">
                      <div className="trust-item">
                        <CheckCircle size={16}/>
                        <span>10,000+ Happy Customers</span>
                      </div>
                      <div className="trust-item">
                        <CheckCircle size={16}/>
                        <span>100% Voice Accessible</span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="hero-banner-image">
                  <div className="voice-assistant-card">
                    <div className="voice-orb-large">
                      <button 
                        className={`voice-mic-btn ${listening ? 'listening' : ''}`}
                        onClick={toggleListening}
                        aria-label={listening ? 'Stop voice assistant' : 'Start voice assistant'}
                      >
                        {voiceStatus === 'connecting' ? (
                          <Loader2 size={32} className="spin"/>
                        ) : listening ? (
                          <MicOff size={32}/>
                        ) : (
                          <Mic size={32}/>
                        )}
                      </button>
                    </div>
                    <p className="voice-status-text">{statusLabel}</p>
                    <div className="voice-suggestions">
                      {listening ? (
                        <p className="listening-hint">Listening... Speak now</p>
                      ) : (
                        <>
                          <p className="suggestion-label">Try saying:</p>
                          <button className="suggestion-chip" onClick={() => { startListening(); setTimeout(() => handleInput('show me laptops'), 500); }}>
                            "Show me laptops"
                          </button>
                          <button className="suggestion-chip" onClick={() => { startListening(); setTimeout(() => handleInput('find headphones'), 500); }}>
                            "Find headphones"
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* CATEGORIES QUICK ACCESS */}
          <section className="categories-section">
            <div className="container">
              <div className="section-header">
                <h2 className="section-title">Shop by Category</h2>
                <button className="view-all-link" onClick={() => nav('categories')}>
                  View All <ArrowRight size={14}/>
                </button>
              </div>
              <div className="categories-grid">
                {CATEGORIES.map(([name, _, __, icon, desc]) => (
                  <button 
                    key={name}
                    className="category-card"
                    onClick={() => nav('categories')}
                  >
                    <span className="category-icon">{icon}</span>
                    <span className="category-name">{name}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* FEATURED PRODUCTS */}
          <section id="shop" className="featured-products-section">
            <div className="container">
              <div className="section-header">
                <h2 className="section-title">Featured Products</h2>
                <button className="view-all-link" onClick={() => nav('products')}>
                  View All <ArrowRight size={14}/>
                </button>
              </div>
              <div className="products-grid">
                {visibleProducts.map(product => (
                  <div key={product.id} className="product-card" onClick={() => { setSelected(product); setActiveProduct(product); }}>
                    <div className="product-image-container">
                      <img src={product.image} alt={product.name} className="product-image"/>
                    </div>
                    <div className="product-info">
                      <p className="product-brand">{product.brand}</p>
                      <h3 className="product-name">{product.name}</h3>
                      {product.rating && (
                        <div className="product-rating">
                          <Star size={10} fill="currentColor"/>
                          {product.rating}
                        </div>
                      )}
                      <div className="product-price-row">
                        <span className="product-price">₹{product.price?.toLocaleString('en-IN')}</span>
                        {product.original_price && product.original_price > product.price && (
                          <>
                            <span className="product-original-price">₹{product.original_price?.toLocaleString('en-IN')}</span>
                            <span className="product-discount">
                              {Math.round(((product.original_price - product.price) / product.original_price) * 100)}% off
                            </span>
                          </>
                        )}
                      </div>
                      <button className="add-button" onClick={(e) => { e.stopPropagation(); addToCart(product); }}>
                        ADD TO CART
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Quick-view modal */}
          {selected && (
            <div className="modal-backdrop" onClick={()=>setSelected(null)}>
              <div className="product-modal" onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="product-detail-title">
                <button className="icon-button close-modal" onClick={()=>setSelected(null)} aria-label="Close"><X size={17}/></button>
                <ProductGallery product={selected}/>
                <div className="modal-copy">
                  <p className="eyebrow">{selected.brand}</p>
                  <h2 id="product-detail-title">{selected.name}</h2>
                  <div className="modal-rating"><Star size={13} fill="currentColor"/> {selected.rating} <span>· {selected.reviews} reviews</span></div>
                  <p>{selected.description}</p>
                  {selected.specs?.length > 0 && <ul className="product-specs">{selected.specs.map(spec=><li key={spec}>{spec}</li>)}</ul>}
                  <div className="price">
                    <strong>₹{selected.price?.toLocaleString('en-IN')}</strong>
                    <del>₹{(selected.original||selected.original_price)?.toLocaleString('en-IN')}</del>
                  </div>
                  <button className="primary-button full" onClick={()=>{ addToCart(selected); setSelected(null) }}>Add to bag <Plus size={15}/></button>
                  <button className="secondary-button full" onClick={()=>{ if(addToCart(selected)) nav('cart') }}>Buy now <ArrowRight size={15}/></button>
                </div>
              </div>
            </div>
          )}
        </main>
      </>
    )
  }

  /* ══════════════════════════════════════
     PAGE ROUTER
  ══════════════════════════════════════ */
  return (
    <div className={`app-shell page-${page}${user ? ' has-user' : ' has-guest'}`}>
      <a className="skip-link" href="#top">Skip to main content</a>
      <Header/>
      {!['home', 'register', 'login'].includes(page) && !checkoutOpen && <CompanionBar/>}
      {!checkoutOpen && <FlowBar/>}

      {page==='home'     && <HomePage/>}
      {page==='products' && (
        <ProductsPage
          products={filteredProducts}
          query={query}
          onQueryChange={setQuery}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          onSelectProduct={displayProductDetails}
          onAddToCart={addToCart}
          wishlist={wishlist}
          onToggleWishlist={toggleWishlist}
          onNavigate={nav}
        />
      )}
      {page==='categories' && (
        <CategoriesPage
          categories={CATEGORIES}
          onSelect={(category) => { setActiveCategory(category); nav('products') }}
          onNavigate={nav}
        />
      )}
      {page==='orders' && user && <OrdersPage orders={orders} loading={ordersLoading} onNavigate={nav} />}
      {page==='assistant' && (
        <VoiceAssistantPage
          listening={listening}
          voiceStatus={voiceStatus}
          statusLabel={statusLabel}
          messages={messages}
          onToggleListening={toggleListening}
          onSubmit={handleInput}
          onNavigate={nav}
        />
      )}
      {page==='register' && (
        <RegisterPage
          voiceFields={voiceFields}
          onSubmit={doRegister}
          onNavigate={nav}
          voiceStatus={voiceStatus}
          echoMessage={lastEchoMsg}
        />
      )}
      {page==='login' && (
        <LoginPage
          voiceFields={voiceFields}
          onSubmit={doLogin}
          onNavigate={nav}
          voiceStatus={voiceStatus}
          echoMessage={lastEchoMsg}
        />
      )}
      {page==='profile' && user && (
        <ProfilePage
          user={user}
          orders={orders}
          ordersLoading={ordersLoading}
          onLogout={logout}
          onNavigate={nav}
          cartCount={cartCount}
        />
      )}
      {page==='profile' && !user && (
        <LoginPage
          onSubmit={doLogin}
          onNavigate={nav}
          voiceStatus={voiceStatus}
          echoMessage={lastEchoMsg}
        />
      )}
      {page==='cart' && (
        <CartPage
          cart={cart}
          user={user}
          onUpdateQty={updateQuantity}
          onRemove={removeFromCart}
          onNavigate={nav}
          voiceStatus={voiceStatus}
          echoMessage={lastEchoMsg}
          listening={listening}
          /* unified checkout state — owned by the App.jsx FLOWS system */
          checkoutOpen={checkoutOpen}
          checkoutStep={checkoutStep}
          streetAddress={checkoutData.streetAddress}
          buildingDetails={checkoutData.building}
          fullAddress={checkoutData.fullAddress}
          paymentMethod={checkoutData.payment}
          ordered={ordered}
          placing={placing}
          checkoutError={checkoutError}
          /* click/type fallbacks — all run the SAME App.jsx flow steps */
          onOpenCheckout={() => startFlow('checkout')}
          onGPSChoice={runCheckoutGPS}
          onManualChoice={goCheckoutManual}
          onManualNext={acceptStreetAddress}
          onBuildingNext={acceptBuildingDetails}
          onConfirmYes={acceptAddressConfirm}
          onConfirmNo={() => {
            setCheckoutError('')
            setCheckoutStepTo('building_details')
            askCheckoutQuestion('Okay. Please say your building name, flat number, and nearest landmark again.')
          }}
          onPaymentSelect={acceptPaymentMethod}
          onPlaceOrder={submitCheckoutOrder}
          onStepBack={checkoutStepBack}
          onCheckoutCancel={cancelCheckout}
          onCheckoutClose={() => { closeCheckoutUI(); startListening() }}
        />
      )}

      {/* Floating Toast Notification */}
      {toast && (
        <div className="floating-toast-wrap" role="status" aria-live="polite">
          <div className="floating-toast">
            <span className="toast-icon">✓</span>
            <div className="toast-content">
              <span className="toast-title">{toast.title}</span>
              {toast.sub && <span className="toast-sub">{toast.sub}</span>}
            </div>
            {toast.actionLabel && (
              <button className="toast-action" onClick={toast.onAction}>
                {toast.actionLabel}
              </button>
            )}
          </div>
        </div>
      )}

      <div ref={messagesEndRef} aria-hidden="true" style={{height:0}}/>
    </div>
  )
}
