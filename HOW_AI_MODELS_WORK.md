# How AI Features Work in VoxNexa

This guide describes what the current code does. It distinguishes configured
Gemini models from browser speech APIs and ordinary application logic.

## At a glance

| User action or feature | What VoxNexa uses |
|---|---|
| Speak to the assistant | Browser Speech Recognition API |
| Speak a response aloud | Browser Speech Synthesis API |
| Ask an open-ended assistant question | Google Gemini, configured as `gemini-3.5-flash` |
| Search the product catalog in the assistant | Backend keyword/regex search; some requests can also be answered by Gemini |
| Search by meaning (semantic/RAG search) | Embedding code is present, but its configured model `models/text-embedding-004` was shut down by Google |
| Match commands such as sign-in or go home | Frontend JavaScript pattern matching |
| Store users, products, and orders | MongoDB; it is a database, not an AI model |

The chat model ID configured in this project is `gemini-3.5-flash`. The
embedding model ID is a separate setting with a different purpose. Browser
speech APIs do not expose a model ID selected by VoxNexa.

## The voice and assistant flow

```text
User speaks or types
        |
        v
Browser speech recognition turns voice into text (voice input only)
        |
        v
Frontend handles known commands with application code
        |
        +--> Known command: run its application flow
        |
        +--> Other message: POST /api/assistant/stream
                     |
                     v
             Backend checks for product-search intent
                     |
                     +--> Matching products: return product results
                     |
                     +--> Otherwise: ask Gemini for a response
        |
        v
Frontend displays the response and may read it aloud
```

Typed text follows the same frontend command handling without the speech
recognition step.

## 1. Voice input: Browser Speech Recognition

The frontend uses `window.SpeechRecognition` or
`window.webkitSpeechRecognition` when the user speaks. It sets the recognition
language to `en-IN`, waits for a final result, then passes the recognized text
to the frontend's `handleInput()` function.

VoxNexa does not name or configure the underlying speech-recognition model.
The browser and operating system determine how the browser implements the API
and where recognition is processed. It is not accurate to identify it as a
specific Google model based only on this project code.

If the browser does not support the API or microphone permission is denied,
the voice-input flow cannot proceed. Users can still type into the app.

## 2. Voice output: Browser Speech Synthesis

The frontend uses `SpeechSynthesisUtterance` and `window.speechSynthesis` to
read text aloud. It requests an `en-IN` voice when one is available; the actual
voice depends on the browser and operating system.

VoxNexa does not select a Google WaveNet model or another named text-to-speech
model. This browser feature is separate from the Gemini chat request.

## 3. Command handling and product search

Before calling the assistant API, the frontend checks for supported actions
such as navigation, sign-in, registration, and other guided flows. These
checks use ordinary JavaScript patterns and are not AI model calls.

For other messages, the frontend sends a request to
`POST /api/assistant/stream`. The backend may identify a product-search
request and search the MongoDB product catalog using keyword/regex matching.
When products match, it can return those results without asking Gemini to
generate the answer. If Gemini is needed, the backend adds the relevant
conversation and shopping context to the prompt.

Therefore, not every voice command or product search uses Gemini, and product
matching is not always semantic search.

## 4. Conversational assistant: Google Gemini

### Configured model

The chat model ID configured by VoxNexa is **`gemini-3.5-flash`**. The backend
reads the `GEMINI_MODEL` setting and passes it to the Gemini service. A
`GEMINI_MODEL` operating-system environment variable can override the value in
`.env` and the code default.

The backend also needs a valid `GEMINI_API_KEY`. If the key is missing, the
Gemini service is not initialized, so requests that need a Gemini response
cannot be completed by that model.

### How the request works

1. The frontend sends the user's message to `/api/assistant/stream`.
2. The FastAPI route checks context and product-search intent.
3. If it needs a generated answer, it calls
   `gemini_service.stream_chat()`.
4. The service uses the installed `google-generativeai` Python SDK and calls
   `GenerativeModel.generate_content()`.
5. The backend sends response text to the browser as Server-Sent Events (SSE).
   The frontend reads those events and updates the assistant message.

**Important:** The endpoint response is streamed to the browser, but the
Gemini SDK call in `stream_chat()` first obtains a generated response and then
the application splits that text into word-sized chunks. The current code does
not use Google's model-token streaming API.

Relevant files:

- Configuration: `backend/app/config.py`
- Service initialization and assistant route: `backend/app/main.py`
- Gemini SDK calls: `backend/app/services/gemini_service.py`
- Frontend request and SSE handling: `frontend/src/App.jsx`

For current pricing and model availability, see
[`MODELS_USED.md`](./MODELS_USED.md) and Google's linked pricing information.
Pricing depends on the Google API account and usage; do not assume the API is
always free.

## 5. Embeddings and semantic search (currently needs an update)

The project configuration still names **`models/text-embedding-004`** for
embeddings. Embeddings turn text into vectors so a search system can find
related meanings, not just matching words.

The RAG service contains code intended to embed product text, save vectors in
MongoDB, and compare a query vector with stored product vectors. However,
Google shut down `text-embedding-004` on **January 14, 2026**. The project has
not migrated this setting to a supported replacement, so do not describe this
embedding model as currently working.

There is an additional behavior to know: the embedding helper catches API
errors and returns a zero vector. As a result, a failed request may not appear
as a raised error at the call site and semantic-search results may be
unreliable. The assistant's ordinary product search uses keyword/regex code
instead and does not depend on embeddings.

Relevant files:

- Embedding setting and API call: `backend/app/config.py` and
  `backend/app/services/gemini_service.py`
- Product embedding and semantic search: `backend/app/services/rag_service.py`

## A simple example

If a user says **"Show me a laptop"**:

1. The browser may convert the speech to text.
2. Frontend command handling decides how to process the text.
3. The backend searches product names and related fields using the catalog
   search logic.
4. If products match, the backend can return those products without Gemini.
   For a message that needs a conversational answer, it calls the configured
   Gemini chat model.
5. The frontend displays the response and can speak it with the browser's
   speech-synthesis API.

If a user asks an open-ended question, such as **"What makes this product
useful?"**, the request can go to the Gemini chat flow. The exact response
depends on the prompt, available context, API configuration, and model output.

## What is and is not an AI model here

- **Gemini chat:** a configured external model for generating conversational
  responses.
- **Embedding model:** an old model ID remains in configuration, but Google has
  shut it down; the feature needs migration.
- **Browser speech:** APIs used by the browser; VoxNexa does not configure the
  underlying speech models.
- **Pattern matching:** ordinary frontend/backend code for commands and product
  matching.
- **MongoDB:** application data storage, not an AI model.

## Presentation summary

> "VoxNexa uses Google Gemini `gemini-3.5-flash` for conversational answers.
> The frontend uses browser speech APIs for voice input and spoken output.
> Known commands and regular product search use application code. The project
> also contains an older embedding setting for semantic search, but that model
> was shut down and needs to be updated."

## References

- Project model details and pricing: [`MODELS_USED.md`](./MODELS_USED.md)
- [Google Gemini API model deprecations](https://ai.google.dev/gemini-api/docs/deprecations)
- [Google Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
