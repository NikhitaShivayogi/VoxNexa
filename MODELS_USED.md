# VoxNexa - AI Models Used

This guide explains the AI models and voice features in simple terms. It lists
what VoxNexa is configured to use, what each item does, why it is used, and
what is known about its cost.

## Models and AI features at a glance

| Feature | Name in VoxNexa | What it does | Status |
|---|---|---|---|
| Shopping assistant chat | Google Gemini `gemini-3.5-flash` | Understands a customer's question and writes a reply | Configured as the chat model |
| Product meaning search | Google Gemini `models/text-embedding-004` | Turns product text into numbers that can be compared by meaning | Old model ID still in configuration; Google shut it down |
| Voice input | Browser Speech Recognition | Turns spoken words into text | Browser feature; no model ID is set by VoxNexa |
| Spoken reply | Browser Speech Synthesis | Reads text aloud | Browser feature; no model ID is set by VoxNexa |

The two Gemini model IDs have different jobs: one writes chat replies, and the
other was intended to support semantic product search. They are not two names
for the same model.

---

## 1. Shopping assistant chat - Gemini `gemini-3.5-flash`

### About the model

This is the Gemini model ID set for the VoxNexa assistant. In plain language,
it reads the user's message and generates a natural-language answer. Google
currently handles requests for this ID through automatic provider-side
routing; the model ID configured in this project remains `gemini-3.5-flash`.

### What it does in VoxNexa

When a customer asks the shopping assistant a question, the backend sends the
message and shopping context to Gemini. Gemini generates the answer, and the
frontend can display it or speak it aloud.

Examples include:

- Answering a customer's question in a conversational way.
- Responding to shopping requests that need natural-language understanding.
- Producing the assistant's spoken-response text.

Product matching, cart operations, and some other actions are handled by
VoxNexa's own code; Gemini does not perform every action in the application.

### Why VoxNexa uses it

Customers can ask questions in their own words rather than choosing from a
fixed list of commands. A chat model lets the assistant understand those
questions and produce a relevant response. The project uses this model for
chat, not for speech recognition.

### Pricing

As checked on **November 27, 2026**, Google's API pricing has:

- **Free tier:** eligible use may have no token charge, subject to Google's
  account eligibility and usage limits.
- **Paid standard tier:** **$0.75 USD per 1 million input tokens** and
  **$3.75 USD per 1 million output tokens** through December 31, 2026.

Input tokens are the message and context sent to the model. Output tokens are
the answer it generates. Prices can change, and actual cost depends on the
account tier and how much the assistant is used. It is not accurate to promise
that the service is always free.

---

## 2. Product meaning search - `models/text-embedding-004`

### About the model

An embedding model changes text into a list of numbers (a vector). Texts with
similar meanings should have vectors that are close to each other. This lets a
search find related products even when the words in the question are different
from the product description.

### What it was meant to do in VoxNexa

The project has code to:

1. Turn product information into an embedding and save it in MongoDB.
2. Turn a customer's search question into an embedding.
3. Use similarity between the vectors to find relevant product information.

This is called semantic search and is part of the project's RAG (Retrieval-
Augmented Generation) service. The relevant code is in
`backend/app/services/gemini_service.py` and
`backend/app/services/rag_service.py`.

### Important status and pricing

VoxNexa still has `models/text-embedding-004` in its configuration, but Google
shut this model down on **January 14, 2026**. That means it should be described
as a **legacy configured model**, not as a working model the project currently
uses successfully. There is no current price to quote for a shut-down model.

Google lists `gemini-embedding-2` as a current replacement option. VoxNexa has
**not** been changed to use it. If the project is migrated, Google's published
standard-tier price for text input is **$0.20 USD per 1 million tokens**;
free-tier use is subject to Google's limits.

### Why the project has this model setting

The setting and code were added to support meaning-based product search. The
model shutdown happened after that integration was written, so the setting
needs to be updated before new semantic embeddings can be relied on. The
current chat assistant also contains regular product-search code; that is
separate from the embedding/RAG feature.

---

## 3. Voice features - browser APIs, not selected Gemini models

### Speech Recognition (voice to text)

The frontend uses the browser's `SpeechRecognition` or
`webkitSpeechRecognition` API to turn a customer's speech into text. VoxNexa
does not select or name the underlying speech model; that depends on the
browser and operating system.

### Speech Synthesis (text to voice)

The frontend uses the browser's `speechSynthesis` API to read text aloud.
VoxNexa does not select a separate model ID for this feature; available voices
depend on the user's browser and operating system.

These are browser features, not additional models configured through the
VoxNexa Gemini API key.

---

## Where the settings and calls are in the code

| Item | Project location |
|---|---|
| Chat model default: `gemini-3.5-flash` | `backend/app/config.py` |
| Legacy embedding default: `models/text-embedding-004` | `backend/app/config.py` |
| Gemini service initialization | `backend/app/main.py` |
| Chat and embedding API calls | `backend/app/services/gemini_service.py` |
| Product embeddings and semantic search | `backend/app/services/rag_service.py` |
| Browser speech features | `frontend/src/App.jsx` |

The root `.env` values or operating-system environment variables can override
the code defaults. Gemini features also need a valid `GEMINI_API_KEY`.

## Simple explanation for a project presentation

> "VoxNexa uses Google Gemini `gemini-3.5-flash` for its shopping assistant's
> chat responses. The project also has an older embedding-model setting for
> semantic product search, but Google shut that model down, so that part needs
> an update. Voice input and spoken replies use browser speech features."

## Official references

- [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Gemini API model deprecations](https://ai.google.dev/gemini-api/docs/deprecations)
- [Gemini Embeddings guide](https://ai.google.dev/gemini-api/docs/embeddings)
- [Gemini Embedding 2 model and pricing](https://ai.google.dev/gemini-api/docs/models/gemini-embedding-2)
