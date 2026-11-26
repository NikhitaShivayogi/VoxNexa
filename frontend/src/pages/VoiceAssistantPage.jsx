import { ArrowLeft, Bot, Loader2, Mic, MicOff, Send, Sparkles } from 'lucide-react'
import { useState } from 'react'

export default function VoiceAssistantPage({ listening, voiceStatus, statusLabel, messages = [], onToggleListening, onSubmit, onNavigate }) {
  const [text, setText] = useState('')
  const submit = event => { event.preventDefault(); if (!text.trim()) return; onSubmit(text.trim()); setText('') }
  const status = voiceStatus === 'connecting' ? 'processing' : listening ? 'listening' : voiceStatus === 'error' ? 'error' : 'ready'

  return (
    <main className="dedicated-page assistant-page" id="top">
      <button className="back-link" onClick={() => onNavigate('home')}><ArrowLeft size={16} /> Back to shopping</button>
      <div className="assistant-page-heading"><p className="modern-kicker"><Sparkles size={15} /> Your shopping companion</p><h1>What would you like<br /><em>to shop for?</em></h1><p>Speak naturally. Echo will guide you through products, your bag, and checkout.</p></div>
      <section className={`assistant-page-console status-${status}`} aria-label="Voice assistant" aria-live="polite">
        <div className="assistant-status-line"><span className="assistant-status-dot" /> {statusLabel}</div>
        <button className="assistant-page-mic" onClick={onToggleListening} aria-label={listening ? 'Stop listening' : 'Start listening'} aria-pressed={listening}>{voiceStatus === 'connecting' ? <Loader2 size={34} className="spin" /> : listening ? <MicOff size={34} /> : <Mic size={34} />}</button>
        <h2>{status === 'listening' ? 'I am listening' : status === 'processing' ? 'Echo is thinking' : status === 'error' ? 'Voice needs attention' : 'How can I help?'}</h2>
        <p>{status === 'error' ? 'You can try again or type your request below.' : 'Use your voice or type a request. You are always in control.'}</p>
        <form className="assistant-text-form" onSubmit={submit}><input value={text} onChange={event => setText(event.target.value)} placeholder="Type a request to Echo" aria-label="Type a request to Echo" /><button type="submit" aria-label="Send request"><Send size={17} /></button></form>
        <div className="assistant-transcript" aria-live="polite">{messages.slice(-4).map(message => <div className={`assistant-message ${message.from}`} key={message.id}>{message.from === 'ai' && <Bot size={14} />}<span>{message.text}</span></div>)}</div>
      </section>
    </main>
  )
}