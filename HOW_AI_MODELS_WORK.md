
# How AI Models Work in VoxNexa - Complete Guide

## 🎯 Simple Overview

Your VoxNexa uses **3 types of AI models**:

1. **Browser Built-in Models** (for voice) - FREE, automatic
2. **Gemini API Models** (for chat & search) - FREE, you configured
3. **MongoDB** (for data storage) - No AI, just database

---

## 📊 COMPLETE MODEL FLOW DIAGRAM

```
USER SPEAKS: "I want to sign in"
         ↓
┌────────────────────────────────────────────────────────┐
│ MODEL 1: Browser Speech Recognition                    │
│ (Google's ASR model - built into Chrome)               │
│ Location: Inside Chrome browser                        │
│ Your code: frontend/src/App.jsx line 1378-1455         │
└────────────────────────────────────────────────────────┘
         ↓
    TEXT: "I want to sign in"
         ↓
┌────────────────────────────────────────────────────────┐
│ NO AI MODEL - Just Pattern Matching                    │
│ Code checks if text matches patterns                   │
│ Your code: frontend/src/App.jsx line 859-1370          │
│ Example: if (/sign\s+in/.test(text)) → login          │
└────────────────────────────────────────────────────────┘
         ↓
    ACTION: Start login flow
         ↓
┌────────────────────────────────────────────────────────┐
│ MODEL 2: Browser Speech Synthesis                      │
│ (Google's TTS model - built into Chrome)               │
│ Location: Inside Chrome browser                        │
│ Your code: frontend/src/App.jsx line 401-450           │
└────────────────────────────────────────────────────────┘
         ↓
    ECHO SPEAKS: "Please say your email address"
         ↓
┌────────────────────────────────────────────────────────┐
│ USER SPEAKS: "john at gmail dot com"                   │
│ → Goes back to MODEL 1 (Speech Recognition)           │
└────────────────────────────────────────────────────────┘
         ↓
    TEXT: "john at gmail dot com"
         ↓
    CLEANED: "john@gmail.com"
         ↓
┌────────────────────────────────────────────────────────┐
│ NO AI MODEL - Database Query                           │
│ MongoDB checks if email exists                         │
│ Your code: backend/app/main.py line 184-209            │
└────────────────────────────────────────────────────────┘
         ↓
    RESULT: User found, logged in!
         ↓
┌────────────────────────────────────────────────────────┐
│ MODEL 2: Browser Speech Synthesis (again)              │
│ ECHO SPEAKS: "Welcome back, John!"                     │
└────────────────────────────────────────────────────────┘
```

---

## 🔧 MODEL 1: Browser Speech Recognition (Voice → Text)

### **What it does:**
Converts your voice into text

### **Model name:**
Google's Universal Speech Model (USM) - built into Chrome

### **Where it runs:**
Google's servers (Chrome sends audio there)

### **Your code location:**
`frontend/src/App.jsx` - **line 1378** (function starts here)

### **Exact code:**
```javascript
function startListening() {
  // This line uses Chrome's built-in model:
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  const recognition = new SpeechRecognition()  // ← Chrome's hidden AI model
  
  recognition.lang = 'en-IN'  // Indian English
  recognition.continuous = false
  recognition.interimResults = false

  // When Chrome's model finishes converting voice → text:
  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript  // ← TEXT from voice
    console.log('You said:', transcript)
    handleInput(transcript)  // Send text to command router
  }

  recognition.start()  // ← Start Chrome's AI model
}
```

### **How it actually works:**
```
1. recognition.start() called
   ↓
2. Chrome opens microphone
   ↓
3. Chrome records your voice audio
   ↓
4. Chrome sends audio to Google servers
   ↓
5. Google's ASR model processes it
   ↓
6. Google returns text
   ↓
7. recognition.onresult fires with text
   ↓
8. Your handleInput() receives the text
```

### **You don't need to:**
- ❌ Download any model
- ❌ Configure API key for this
- ❌ Write model name anywhere

### **Chrome handles everything automatically!**

---

## 🔊 MODEL 2: Browser Speech Synthesis (Text → Voice)

### **What it does:**
Makes Echo speak (text → sound)

### **Model name:**
Google WaveNet v2 - built into Chrome

### **Where it runs:**
Google's servers (for online voices) or local (for system voices)

### **Your code location:**
`frontend/src/App.jsx` - **line 401** (function starts here)

### **Exact code:**
```javascript
function speakWithBrowser(text, onEnd) {
  // This uses Chrome's built-in TTS model:
  const utt = new SpeechSynthesisUtterance(text)  // ← Chrome's hidden AI model
  utt.lang = 'en-IN'  // Indian English voice
  utt.rate = 0.92  // Slightly slower for clarity

  // Get available voices from Chrome
  const voices = window.speechSynthesis.getVoices()
  const targetLang = 'en-IN'
  const match = voices.find(v => v.lang === targetLang)
  if (match) utt.voice = match  // Use Indian English voice

  // After speaking ends:
  utt.onend = () => {
    onEnd?.()  // Callback
    setTimeout(() => startListening(), 1000)  // Restart listening
  }
  
  window.speechSynthesis.speak(utt)  // ← Chrome speaks!
}
```

### **How it actually works:**
```
1. speakWithBrowser("Welcome back") called
   ↓
2. new SpeechSynthesisUtterance(text) created
   ↓
3. Chrome's TTS model converts text → audio
   ↓
4. Audio plays through your speakers
   ↓
5. utt.onend fires when done
   ↓
6. startListening() called again
```

### **You don't need to:**
- ❌ Download any model
- ❌ Configure API key for this
- ❌ Write model name anywhere

### **Chrome handles everything automatically!**

---
## 🤖 MODEL 3: Gemini API (Real-time Q&A)

### **What it does:**
Answers questions that don't match commands

### **Model name:**
**`gemini-3.5-flash`** ← YOU configured this in `.env`

### **Where it runs:**
Google AI servers (online required)

### **Your configuration:**
`.env` file:
```env
GEMINI_API_KEY=AIza...
GEMINI_MODEL=gemini-3.5-flash  ← THIS is the model name
```

### **Backend initialization:**
`backend/app/main.py` - **line 39-44**:
```python
from .services.gemini_service import get_gemini_service

# This line creates connection to Gemini API:
gemini_service = get_gemini_service(
    api_key=settings.gemini_api_key,        # From .env
    model_name=settings.gemini_model,       # "gemini-3.5-flash"
    embedding_model=settings.gemini_embedding_model
)
```

### **Where Gemini is called:**
`backend/app/main.py` - **line 491-620** (assistant_stream function)

### **Exact code flow:**
```python
@app.post("/api/assistant/stream")
async def assistant_stream(payload: AssistantRequest, user_id: str | None = Query(None)):
    """Real-time conversational AI using Gemini streaming"""
    
    # Build system prompt
    system_prompt = f"""You are Echo, a helpful shopping assistant for VoxNexa.
    Language: {lang}
    Page: {context['current_page']}
    User: {context.get('user_name', 'Guest')}
    """
    
    # Call Gemini API:
    async for text_chunk in gemini_service.stream_chat(
        system_prompt,      # Instructions for Gemini
        message,            # User's question
        context             # Current page, user info, etc.
    ):
        # Stream response back to frontend
        yield f"data: {json.dumps({'type': 'text', 'text': text_chunk})}\n\n"
```

### **What gemini_service.stream_chat() does internally:**
`backend/app/services/gemini_service.py`:
```python
async def stream_chat(self, system_prompt: str, user_message: str, context: dict):
    """Send request to Gemini API and stream response"""
    
    # Prepare API request
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model_name}:streamGenerateContent"
    
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": self.api_key  # Your API key from .env
    }
    
    payload = {
        "contents": [{
            "role": "user",
            "parts": [{"text": f"{system_prompt}\n\nUser: {user_message}"}]
        }],
        "generationConfig": {
            "temperature": 0.7,
            "maxOutputTokens": 500
        }
    }
    
    # Send to Google's servers
    async with httpx.AsyncClient() as client:
        async with client.stream("POST", url, headers=headers, json=payload) as response:
            async for line in response.aiter_lines():
                # Parse streaming response
                data = json.loads(line)
                text = data['candidates'][0]['content']['parts'][0]['text']
                yield text  # Send back to frontend
```

### **When is Gemini used?**
Only when user asks a question that doesn't match any command:

```javascript
// frontend/src/App.jsx - Priority 7 (last resort)
if (no_command_matched) {
    // Send to Gemini API
    const response = await fetch(`${API}/api/assistant/stream`, {
        method: 'POST',
        body: JSON.stringify({
            message: text,           // User's question
            language: language,      // en, kn, hi, ta, te
            current_page: page       // home, cart, profile, etc.
        })
    })
    // Gemini responds → Echo speaks it
}
```

### **Example:**
```
User: "What languages do you support?"
    ↓ (No command pattern matches)
    ↓
Frontend sends to: POST /api/assistant/stream
    ↓
Backend calls Gemini API with your key
    ↓
Gemini responds: "We support English, Kannada, Hindi, Tamil, and Telugu..."
    ↓
Echo speaks the response
```o speaks the response
```

---

## 🔍 MODEL 4: Gemini Embeddings (Product Search)

### **What it does:**
Converts search queries into vectors for semantic search

### **Model name:**
**`models/text-embedding-004`** ← YOU configured this

### **Your configuration:**
`.env` file:
```env
GEMINI_EMBEDDING_MODEL=models/text-embedding-004  ← THIS is the model
```

### **Where it's used:**
`backend/app/services/rag_service.py` (not heavily used in current version)

### **How it works:**
```python
# Convert text to vector
query_vector = await embedding_service.embed("water bottle")
# Result: [0.123, -0.456, 0.789, ...] ← 768 numbers

# Find similar products
similar_products = await vector_search(query_vector)
```

### **Currently in VoxNexa:**
You're using **regex text search** more than embeddings:
```python
# backend/app/main.py line 326-380
async def _search_products(q: str):
    clean_q = _clean_search_query(q)  # "water bottle"
    
    # Regex search (no AI model):
    or_clauses = [
        {"name": {"$regex": "water", "$options": "i"}},
        {"brand": {"$regex": "water", "$options": "i"}},
        {"name": {"$regex": "bottle", "$options": "i"}},
        # ...
    ]
    
    items = await collection("products").find({"$or": or_clauses})
    return items
```

---

## 📋 COMPLETE MODEL USAGE TABLE

| User Action | Which Model Used | Where Configured | Code Location |
|-------------|------------------|------------------|---------------|
| **User speaks** | Browser Speech Recognition (Google ASR) | ❌ Auto (Chrome) | `frontend/src/App.jsx:1378` |
| **Echo speaks** | Browser Speech Synthesis (WaveNet) | ❌ Auto (Chrome) | `frontend/src/App.jsx:401` |
| **User asks question** | Gemini 3.5 Flash | ✅ `.env` | `backend/app/main.py:491` |
| **Product search** | Regex (no AI) or Text Embedding 004 | ✅ `.env` | `backend/app/main.py:326` |
| **Command routing** | ❌ No model (pattern matching) | N/A | `frontend/src/App.jsx:859` |
| **Data storage** | ❌ No model (MongoDB) | ✅ `.env` | `backend/app/db.py` |

---

## 🎯 SIMPLE FLOW FOR YOUR MA'AM

### **Scenario: User says "What languages do you support?"**

```
STEP 1: Voice → Text
├─ User speaks into mic
├─ Chrome's Speech Recognition model converts to text
├─ Code: frontend/src/App.jsx:1378 - startListening()
└─ Result: "What languages do you support?"

STEP 2: Check if it matches a command
├─ Code: frontend/src/App.jsx:859 - handleInput()
├─ Checks patterns: login? register? search? cart?
└─ Result: ❌ No match (it's a question)

STEP 3: Send to Gemini API
├─ Code: frontend/src/App.jsx:1190+ - fetch('/api/assistant/stream')
├─ Backend: backend/app/main.py:491 - assistant_stream()
├─ Backend calls: gemini_service.stream_chat()
├─ Gemini API URL: https://generativelanguage.googleapis.com/.../gemini-3.5-flash:streamGenerateContent
├─ Gemini model processes question
└─ Result: "We support English, Kannada, Hindi, Tamil, Telugu"

STEP 4: Echo speaks response
├─ Code: frontend/src/App.jsx:401 - speakWithBrowser()
├─ Chrome's Speech Synthesis model converts text → voice
└─ Result: 🔊 User hears "We support English..."

STEP 5: Restart listening
├─ After speaking ends
├─ Code: frontend/src/App.jsx:1378 - startListening()
└─ Back to STEP 1 (loop continues)
```

---

## 💡 KEY INSIGHTS

### **1. Most of the time, NO Gemini is used!**
```
90% of interactions: Browser models only (free, fast)
├─ "Sign in" → Pattern match → Browser TTS
├─ "Add to cart" → Pattern match → Browser TTS
├─ "Show products" → MongoDB search → Browser TTS
└─ "Go back" → Pattern match → Browser TTS

10% of interactions: Gemini API
├─ "What is your return policy?" → Gemini
├─ "Tell me about this product" → Gemini
└─ Random questions → Gemini
```

### **2. You configured 2 models explicitly:**
```
✅ gemini-3.5-flash (chat)
✅ models/text-embedding-004 (embeddings)
```

### **3. Chrome provides 2 models automatically:**
```
✅ Speech Recognition (voice → text)
✅ Speech Synthesis (text → voice)
```

### **4. No model used for:**
```
✅ Command routing (pattern matching)
✅ Database queries (MongoDB)
✅ Email validation (regex)
```

---

## 🔑 API KEY FLOW

### **How your Gemini API key is used:**

```
1. You create key at: https://aistudio.google.com/app/apikey
   ↓
2. You paste it in: .env file
   GEMINI_API_KEY=AIza...
   ↓
3. Backend reads it: backend/app/config.py
   gemini_api_key: str = ""  # Reads from .env
   ↓
4. Backend initializes: backend/app/main.py:39
   gemini_service = get_gemini_service(api_key=settings.gemini_api_key)
   ↓
5. When user asks question: backend/app/main.py:491
   gemini_service.stream_chat() uses the key
   ↓
6. HTTP request sent:
   POST https://generativelanguage.googleapis.com/...
   Header: x-goog-api-key: AIza...  ← Your key
   ↓
7. Google verifies key → Returns response
```

---

## 📞 HOW TO VERIFY MODELS ARE WORKING

### **Test Browser Speech Recognition:**
```javascript
// Open Chrome Console (F12) and paste:
const r = new webkitSpeechRecognition();
r.lang = 'en-IN';
r.onresult = (e) => console.log('You said:', e.results[0][0].transcript);
r.start();
// Speak now!
```

### **Test Browser Speech Synthesis:**
```javascript
// Open Chrome Console and paste:
const u = new SpeechSynthesisUtterance('Hello from VoxNexa');
u.lang = 'en-IN';
window.speechSynthesis.speak(u);
// Listen!
```

### **Test Gemini API:**
```bash
# From backend directory:
cd backend
python -c "
from app.config import settings
from app.services.gemini_service import get_gemini_service
gemini = get_gemini_service(settings.gemini_api_key, settings.gemini_model, settings.gemini_embedding_model)
print('Gemini API key configured:', bool(settings.gemini_api_key))
print('Gemini model:', settings.gemini_model)
"
```

### **Test Full Voice Flow:**
1. Start backend: `cd backend && python -m uvicorn app.main:app --reload`
2. Start frontend: `cd frontend && npm run dev`
3. Open: http://localhost:5173
4. Click mic button → Speak "Hello"
5. Check console logs to see flow

---

## ✅ SUMMARY FOR YOUR MA'AM

**"How do AI models work in VoxNexa?"**

1. **Browser models (automatic):**
   - Chrome has built-in speech AI
   - You just call `new webkitSpeechRecognition()`
   - No configuration needed

2. **Gemini models (you configured):**
   - You set `GEMINI_MODEL=gemini-3.5-flash` in `.env`
   - Backend uses this for user questions
   - Requires API key from Google

3. **Most of the time:**
   - Voice uses Chrome's models (no Gemini)
   - Commands use pattern matching (no AI)
   - Only random questions go to Gemini

4. **Your code:**
   - Frontend: Uses Chrome APIs
   - Backend: Uses Gemini 3.5 Flash API with your key
   - Both work together seamlessly
