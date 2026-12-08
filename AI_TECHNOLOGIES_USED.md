# AI Technologies Used in VOXNexa

## 1. Google Gemini — `gemini-3.5-flash`
**Type:** Large Language Model (LLM)
**Purpose:** Understands natural language voice commands and generates conversational responses.
**How:** User speaks → text sent to Gemini API → Gemini understands intent → returns a natural response → system speaks it aloud.

## 2. Speech Recognition (ASR — Automatic Speech Recognition)
**Type:** Speech to Text
**Technology:** Browser Web Speech API (`SpeechRecognition`)
**Purpose:** Converts the user's voice into text so the system can process it.
**Language:** `en-IN` (Indian English)

## 3. Speech Synthesis (TTS — Text to Speech)
**Type:** Text to Speech
**Technology:** Browser Speech Synthesis API (`SpeechSynthesisUtterance`)
**Purpose:** Speaks system responses aloud so blind users can hear everything.
**Language:** `en-IN`, rate: 0.95, pitch: 1.0

## 4. Intent Detection
**Type:** Natural Language Understanding (NLU)
**Technology:** Google Gemini `gemini-3.5-flash`
**Purpose:** Understands what the user wants from their spoken words and routes to the correct action.
**How:** User says "I want a walking stick" → Gemini detects intent as product search → backend searches products → returns results. User says "checkout" → Gemini detects checkout intent → starts checkout flow.
