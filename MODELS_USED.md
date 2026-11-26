# VoxNexa - Explicit AI Models Used

## Overview
VoxNexa uses **Google Gemini** models for AI functionality. These are explicitly configured in the `.env` file.

---

## 1️⃣ CHAT MODEL (Conversational AI)

### **Model Name:** `gemini-3.5-flash`

**Location in code:**
- `.env` → `GEMINI_MODEL=gemini-3.5-flash`
- `backend/app/config.py` → `gemini_model: str = "gemini-3.5-flash"`
- `backend/app/main.py` → Used to initialize `gemini_service`

**Purpose:**
- Real-time conversational AI responses
- User questions & answers ("What languages do you support?")
- Product recommendations
- Natural language understanding

**API Endpoint:**
```
POST https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent
```

**Example usage in backend:**
```python
# backend/app/main.py line 59-64
gemini_service = get_gemini_service(
    api_key=settings.gemini_api_key,
    model_name=settings.gemini_model,  # ← gemini-3.5-flash
    embedding_model=settings.gemini_embedding_model
)
```

**Where it's called:**
- `/api/assistant/stream` endpoint - Streams AI responses word-by-word
- User asks question → Gemini generates natural language reply

---

## 2️⃣ EMBEDDING MODEL (Vector Search)

### **Model Name:** `models/text-embedding-004`

**Location in code:**
- `.env` → `GEMINI_EMBEDDING_MODEL=models/text-embedding-004`
- `backend/app/config.py` → `gemini_embedding_model: str = "models/text-embedding-004"`

**Purpose:**
- Convert text into vector embeddings (numbers)
- RAG (Retrieval-Augmented Generation) - finding relevant product info
- Semantic search - understanding meaning, not just keywords

**API Endpoint:**
```
POST https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent
```

**Example:**
```
Input:  "water bottle"
Output: [0.123, -0.456, 0.789, ...] ← 768 numbers representing meaning
```

**Where it's used:**
- Product search with semantic understanding
- Finding similar products
- Context retrieval for AI responses

---

## 3️⃣ BROWSER SPEECH APIs (No External Model)

### **Speech Recognition API** (Speech-to-Text)
- **Provider:** Browser built-in (Chrome, Edge, Safari)
- **Language:** `en-IN`, `kn-IN`, `hi-IN`, `ta-IN`, `te-IN`
- **Purpose:** Convert user's voice → text
- **Location:** `frontend/src/App.jsx` → `startListening()` function

```javascript
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
const recognition = new SpeechRecognition()
recognition.lang = 'en-IN'  // Indian English
```

### **Speech Synthesis API** (Text-to-Speech)
- **Provider:** Browser built-in
- **Language:** `en-IN`, `kn-IN`, `hi-IN`, `ta-IN`, `te-IN`
- **Purpose:** Echo speaks responses back to user
- **Location:** `frontend/src/App.jsx` → `speakWithBrowser()` function

```javascript
const utt = new SpeechSynthesisUtterance(text)
utt.lang = 'en-IN'
window.speechSynthesis.speak(utt)
```

---

## 4️⃣ DATABASE (MongoDB)

### **Model:** MongoDB (NoSQL Document Database)
- **Version:** MongoDB 6.0+ (local instance)
- **Connection:** `mongodb://localhost:27017`
- **Database Name:** `voxnexa`
- **Driver:** Motor (async Python MongoDB driver)

**Location in code:**
- `.env` → `MONGODB_URI=mongodb://localhost:27017`
- `backend/app/db.py` → Motor AsyncIOMotorClient
- `backend/app/config.py` → `echo_mongodb_db: str = "voxnexa"`

**Collections:**
- `users` - User accounts
- `products` - Product catalog
- `carts` - Shopping carts
- `orders` - Order history
- `conversations` - Chat history
- `rag_index` - Vector embeddings for search

---

## Configuration Files

### **1. `.env` file (Root directory)**
```env
GEMINI_MODEL=gemini-3.5-flash               ← CHAT MODEL
GEMINI_EMBEDDING_MODEL=models/text-embedding-004  ← EMBEDDING MODEL
GEMINI_API_KEY=AIza...                      ← Your API key
MONGODB_URI=mongodb://localhost:27017       ← Database
```

### **2. `backend/app/config.py`**
```python
class Settings(BaseSettings):
    gemini_model: str = "gemini-3.5-flash"
    gemini_embedding_model: str = "models/text-embedding-004"
    mongodb_uri: str = "mongodb://localhost:27017"
```

### **3. `backend/app/main.py` (Initialization)**
```python
gemini_service = get_gemini_service(
    api_key=settings.gemini_api_key,
    model_name=settings.gemini_model,        # gemini-3.5-flash
    embedding_model=settings.gemini_embedding_model  # text-embedding-004
)
```

---

## Model Costs & Limits

### **Google Gemini 3.5 Flash**
- **Cost:** ✅ **FREE forever** (up to 1500 requests/day)
- **Rate Limit:** 15 RPM (requests per minute)
- **Context Window:** 1M tokens input
- **Output:** 8K tokens

### **Text Embedding 004**
- **Cost:** ✅ **FREE forever**
- **Rate Limit:** 1500 requests/day
- **Dimensions:** 768 (vector size)

### **MongoDB**
- **Cost:** ✅ **FREE** (local installation)
- **Limit:** Only limited by your disk space

### **Browser Speech APIs**
- **Cost:** ✅ **FREE** (no API key needed)
- **Limit:** Unlimited (runs in browser)

---

## Summary Table

| Component | Model/Version | Provider | Cost | Purpose |
|-----------|--------------|----------|------|---------|
| **Chat AI** | `gemini-3.5-flash` | Google Gemini | FREE | Conversational responses |
| **Embeddings** | `text-embedding-004` | Google Gemini | FREE | Semantic search |
| **Speech-to-Text** | Browser API | Chrome/Edge/Safari | FREE | Voice input |
| **Text-to-Speech** | Browser API | Chrome/Edge/Safari | FREE | Voice output |
| **Database** | MongoDB 6.0+ | MongoDB Inc. | FREE | Data storage |

---

## How to Verify Models in Your Project

### **Check .env file:**
```bash
cat .env | grep GEMINI
```
Output:
```
GEMINI_MODEL=gemini-3.5-flash
GEMINI_EMBEDDING_MODEL=models/text-embedding-004
```

### **Check backend config:**
```bash
python -c "from backend.app.config import settings; print(f'Chat: {settings.gemini_model}'); print(f'Embedding: {settings.gemini_embedding_model}')"
```

### **Check running service:**
1. Start backend: `cd backend && python -m uvicorn app.main:app --reload`
2. Look for startup log: `✅ gemini_service initialized: gemini-3.5-flash`

---

## Why These Models?

1. **Gemini 3.5 Flash** - Fast, accurate, FREE, multilingual (supports 5 Indian languages)
2. **Text Embedding 004** - Latest Google embedding model, high quality semantic understanding
3. **Browser Speech APIs** - No server needed, works offline, privacy-first (voice stays in browser)
4. **MongoDB** - Flexible schema, vector search capability, easy to scale

---

## Tell Your Ma'am:

**"We are using Google Gemini 3.5 Flash for AI chat and Text Embedding 004 for semantic search. Both are FREE models from Google. The voice features use the browser's built-in Speech Recognition and Speech Synthesis APIs (no external API needed). Database is MongoDB running locally."**

✅ **All models are explicitly configured in `.env` and `backend/app/config.py`**
