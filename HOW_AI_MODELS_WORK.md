# How AI Features Work in VoxNexa

This document describes what the current code does, distinguishing configured Gemini models from browser speech APIs and ordinary application logic.

## At a glance

| User action or feature | What VoxNexa uses |
|---|---|
| Speak to the assistant | Browser Speech Recognition API |
| Speak a response aloud | Browser Speech Synthesis API |
| Ask an open-ended assistant question | Google Gemini `gemini-3.5-flash` |
| Search the product catalog | Backend keyword/regex search; Gemini for conversational answers |
| Match commands (sign-in, go home, track order) | Frontend JavaScript pattern matching |
| Store users, products, and orders | MongoDB (database, not an AI model) |

---

## The voice and assistant flow

```text
User speaks
     |
     v
Browser Speech Recognition → text
     |
     v
Frontend checks for known commands (regex patterns)
     |
     +--> Known command → run its application flow
     |
     +--> Other message → POST /api/assistant/stream
                  |
                  v
          Backend searches product catalog
                  |
                  +--> Products found → return results
                  |
                  +--> Needs conversational answer → Gemini
     |
     v
Frontend speaks response via Browser Speech Synthesis
```

---

## 1. Voice Input — Browser Speech Recognition

- Uses `window.SpeechRecognition` or `window.webkitSpeechRecognition`
- Language: `en-IN` (Indian English)
- Always-on throughout the app — restarts automatically after each response
- VoxNexa does not configure the underlying model; the browser handles it

---

## 2. Voice Output — Browser Speech Synthesis

- Uses `SpeechSynthesisUtterance` and `window.speechSynthesis`
- Language: `en-IN`, rate: 0.95, pitch: 1.0
- Requests an `en-IN` voice when available
- VoxNexa does not select a specific named TTS model

---

## 3. Command Handling

Before calling Gemini, the frontend checks for known actions:
- Navigation (go home, open cart, my orders)
- Authentication (sign in, sign out)
- Checkout flow
- Order tracking

These use JavaScript regex patterns — not AI.

---

## 4. Conversational AI — Google Gemini

**Configured model:** `gemini-3.5-flash`

How it works:
1. Frontend sends user message to `/api/assistant/stream`
2. Backend adds conversation history and shopping context to the prompt
3. Gemini generates a response
4. Backend streams it back as Server-Sent Events (SSE)
5. Frontend speaks the response aloud

Relevant files:
- `backend/app/services/gemini_service.py`
- `backend/app/main.py`
- `frontend/src/App.jsx`

---

## What is and is not AI here

- **Gemini chat** — configured external LLM for conversational responses ✅
- **Browser speech APIs** — browser-handled voice input and output ✅
- **Pattern matching** — ordinary JavaScript code for known commands ✅
- **MongoDB** — application data storage, not AI ✅
- **Embeddings / semantic search** — not used in this project ❌

---

## Presentation summary

> "VoxNexa uses Google Gemini `gemini-3.5-flash` for conversational AI. The frontend uses browser speech APIs for voice input and spoken output. Known commands use pattern matching. No embeddings or custom ML models are used."
