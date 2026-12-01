# Orders Page Redesign and Voice Order Tracking

The Orders page has been redesigned with a clean, responsive layout that works across desktop, tablet, and mobile viewports. The layout moves from cramped, overlapping text to properly spaced cards with clear visual hierarchy. Simultaneously, voice support has been added for blind users: the page automatically announces orders on load, and users can query order status via voice commands that the backend processes and responds to with natural language.

**Watch for**: The voice announcement uses `useRef` to prevent duplicate announcements only on initial load; the `announcedRef` is never reset, so if a user navigates away and back, or if orders are updated, they won't hear the update. Additionally, the backend's order-query detection uses loose keyword matching and runs before the broader Gemini assistant logic, which could intercept queries that should flow through the LLM for more sophisticated reasoning. The `speechSynthesis.cancel()` call globally stops any in-progress speech, which means rapid clicks on the Listen button could cut off a previous announcement partway through.

**Verdict**: NEEDS_CHANGES

## High-level view

The Orders page layout is now organized into a header (back button, title, listen button) and a content section displaying order cards in a responsive grid. The cards use a consistent structure: icon, order number and date on top; status badge and total amount below. At tablet sizes (768px), the grid switches to single-column, and at mobile (480px), spacing and icon sizes shrink further. The CSS is well-structured with breakpoints for each viewport tier.

Voice support works in two modes. On page load, a `useEffect` captures the orders list and speaks a formatted summary once using the Web Speech API. Users can also click a Listen button to trigger the same announcement manually. The backend detects order-related keywords in user messages ('order', 'status', 'track', etc.) and routes them to dedicated order-query logic before invoking Gemini, returning pre-formatted responses with order details and status-based delivery predictions. The integration follows the existing conversation-streaming pattern: order queries yield their response as a text message and immediately close the stream.

## Issues

<details>
<summary>Issues (5)</summary>

1. **Voice announcement not refreshed on return** — The `useRef` flag `announcedRef.current` is set once and never reset. Users who navigate away from Orders and return won't hear updated order information if orders have been added or status changed. Consider resetting the flag when orders array changes (e.g., add `orders` to the dependency array) or implement a time-based refresh strategy.

2. **Loose keyword matching may intercept non-order queries** — The backend checks for order keywords before passing to Gemini, which means queries like "When did you create that?" (contains 'when') or "Track record of sales" (contains 'track') could be misrouted. Consider tightening the regex or requiring multiple keywords or more context (e.g., "order" + "when" together).

3. **Global speechSynthesis.cancel() affects all announcements** — The `speakText()` function calls `speechSynthesis.cancel()` before speaking, which stops any in-progress announcement. Rapid clicks on the Listen button will cut off a previous announcement mid-sentence rather than queueing or waiting for it to finish.

4. **Empty state announcement may not reach all users** — When orders are empty, the `announcedRef` condition `orders.length > 0` prevents the empty-state announcement from playing on page load. Only the manual Listen button speaks "You have no orders yet." Blind users visiting an empty Orders page won't get automatic feedback that the page loaded.

5. **Order index parsing is brittle and silent** — The backend regex `r'\b(?:order\s+)?(\d+|one|two|three|four|five)\b'` doesn't handle ordinal numbers ('first', '1st', '2nd') and silently defaults to index 0 on failure. A user asking "Show me my second order" won't be parsed correctly and will get the most recent order instead, with no indication that the request was misunderstood.

</details>

## Details

<details>
<summary>Details</summary>

### Layout and Responsive Design

The header contains a back button, centered title section, and listen button. On tablet and mobile, the header stacks to column layout. Order cards display an icon, ID, and date; below them, a 2-column grid shows status badge and total amount. At tablet and mobile sizes, the grid collapses to single-column.

Three CSS breakpoints handle viewport tiers: desktop (1200px+), tablet (768px–1199px), mobile (480px–767px). Padding and fonts scale downward at each tier (title: 32px desktop, 24px tablet, 20px mobile). Loading state uses a spinner animation; empty state uses centered icon and messaging. Touch targets are 44px minimum.

### Voice Announcement and Speech Synthesis

The `useEffect` hook (no dependency array) runs once on mount. It checks `announcedRef.current`, `orders.length > 0`, and `window` availability, then sets the flag and speaks a formatted summary. The `formatDate()` function converts ISO dates to readable format ("1 December"). The `speakText()` function creates a `SpeechSynthesisUtterance` and calls `speechSynthesis.cancel()` before `speak()`, ensuring only one announcement plays at a time but also interrupting any ongoing speech if the Listen button is clicked during auto-announcement.

### Backend Order Query Detection and Response

The assistant stream checks for order keywords in the user's message. If found and `user_id` is present, it fetches up to 10 user orders (sorted by recency). The backend attempts to parse an order number using regex `r'\b(?:order\s+)?(\d+|one|two|three|four|five)\b'`, which maps word numbers to integers; if it doesn't match, `order_index` defaults to 0 (most recent).

Response logic checks specific keywords: 'recent'/'latest' returns the most recent order; 'tell me about' or a parsed order number returns that order; 'when' + 'arrive' returns the most recent with delivery status; otherwise, if 'all' is present or there are ≤3 orders, returns a summary of all; else falls back to most recent.

Single-order response: "Your order [ID] was placed on [date]. Status: [status]. Total: ₹[amount]." with optional status-dependent delivery message. Multi-order response summarizes up to 5 orders in one message. No orders yields "You don't have any orders yet. Would you like to browse our products?" All responses stream as text and immediately close the stream.

</details>

---

## File map

<details>
<summary>Files changed</summary>

- **frontend/src/pages/OrdersPage.jsx** — Complete redesign from cramped layout to responsive card-based design. Added voice announcement on load (`useEffect`, `useRef` to track announcement), manual listen button, and proper semantic HTML with ARIA attributes.
- **frontend/src/accessible-commerce.css** — Added 600+ lines of responsive CSS for OrdersPage, including desktop/tablet/mobile breakpoints, card styling, header layout, loading and empty states, and button hover effects.
- **backend/app/main.py** — Added order-query detection (line 689–789) in the assistant_stream endpoint. Detects order keywords, fetches user's orders, parses order number from message, generates natural language response with delivery predictions, and returns via streaming JSON.
- **TEST_RESULTS.md** — Commit message documenting all test cases, accessibility features, and verification steps.

[Full diff](https://github.com/VOXNexa/VOXNexa/commit/3f55819)

</details>
