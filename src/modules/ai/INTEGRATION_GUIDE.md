# Udyora AI Co-Founder Module — Integration Guide (for Kaviya)

## 1. What Was Built
Everything for the AI Co-Founder module lives inside `src/modules/ai/`:
- `AiRoutes.jsx` — Module router & state wrapper for the 5 reserved routes
- `AiLayout.jsx` — Muted-green Udyora header, language selector, navigation tabs, and Action Plan renderer
- `AiChatPage.jsx` — `/ai/chat` (Chat, suggested questions, `localStorage` history, voice input & TTS)
- `IdeaAnalysisPage.jsx` — `/ai/idea-analysis` (Go / Fix First / Rethink assessment + assumptions)
- `BusinessPlanPage.jsx` — `/ai/business-plan` (8-section structured business plan + Markdown export)
- `ComplianceFundingPage.jsx` — `/ai/compliance` & `/ai/funding` (checklists, licences, GST, schemes, loan prep)
- `aiService.js` — Backend `/api/ai/*` client, `localStorage` helpers, and Web Speech API voice detection
- `aiContent.js` — Multilingual copy (`en`, `ta`, `te`, `kn`), verified portal references, and Demo Mode samples

> Note: `src/dev/` is only a local standalone dev harness. The main app mounts `<AiRoutes />` at `/ai/*` in `src/App.jsx`; do not copy `src/dev/` into the main app.

## 2. Routes
The AI module is mounted inside the authenticated app shell in `src/App.jsx`. It handles:
- `/ai/chat`
- `/ai/idea-analysis`
- `/ai/business-plan`
- `/ai/compliance`
- `/ai/funding`

## 3. Backend LLM Endpoint Setup (API Keys Stay on Server)
The frontend calls:
- `GET /api/ai/status` — Checks if a live LLM key is configured on the server
- `POST /api/ai/generate` — Generates responses for `chat`, `idea-analysis`, `business-plan`, and `compliance-guidance`

A ready-to-run reference server is provided at `server/aiServer.mjs` (runs on port `3001` by default).

### Running with a Live LLM API Key
Set **one** of these environment variables on your backend server (never in `VITE_*` frontend env vars):
- `GEMINI_API_KEY=...` (optional `GEMINI_MODEL=gemini-2.5-flash`)
- `OPENAI_API_KEY=...` (optional `OPENAI_MODEL=gpt-4o-mini`)

In `vite.config.js`, proxy `/api` requests to your backend server during local development:
```js
server: {
  proxy: {
    '/api': { target: 'http://localhost:3001', changeOrigin: true },
  },
}
```

### Demo Mode Fallback
If no backend API key is configured (or the backend is not started), the UI automatically displays an explicit **Demo Mode (Sample Responses)** banner and clearly labels sample responses so users are never misled into thinking demo output is live AI.
