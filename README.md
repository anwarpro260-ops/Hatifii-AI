# HATIFII AI

HATIFII AI is a mobile-first, chat-first AI workspace. Its primary model is **self-hosted by the project operator** through an OpenAI-compatible inference endpoint (Ollama, vLLM, or another compatible server). External AI providers remain optional fallbacks, not the core requirement.

## Included features
- Chat-first responsive interface; no login screen.
- Local conversation history, search, rename, delete, import and export.
- HATIFII self-hosted model as the default provider.
- Optional ChatGPT (through the OpenAI API), Claude, Gemini and DeepSeek adapters.
- Server-side model calls; credentials are never sent to browser JavaScript.
- Rate limiting, request-size limits, provider timeouts, security headers and static-file allowlist.
- Installable PWA shell.
- Video Studio for limited FFmpeg edits (trim, aspect crop, mute, speed, brightness, contrast and saturation).

## Optional external AI providers

The provider menu also includes **ChatGPT (OpenAI API)**, Claude, Gemini and DeepSeek. To enable ChatGPT, set `OPENAI_API_KEY` and optionally `OPENAI_MODEL` on the server. This uses the OpenAI developer API, **not** a ChatGPT account login or ChatGPT Plus subscription; API usage is billed separately by OpenAI. Keep the key only in server environment variables and never place it in browser code or commit it to GitHub.

## Run your own model with Ollama (Docker)
Requirements: Docker + Docker Compose, and enough RAM/compute for the model. A 7B model can be slow on CPU; a GPU server is recommended.

1. Start the app and Ollama:
   ```bash
   docker compose up -d --build
   ```
2. Download the model into Ollama:
   ```bash
   docker compose exec ollama ollama pull qwen2.5:7b
   ```
3. Open `http://localhost:3000`. The provider selector defaults to **HATIFII AI**.

The model runs on infrastructure you control. HATIFII does not call Gemini for its main chat responses.

## Use a remote GPU inference server
Set these server-side environment variables:
- `HATIFII_AI_BASE_URL`: base URL ending in `/v1`, e.g. `https://your-inference-host.example/v1`.
- `HATIFII_AI_MODEL`: exact model identifier served by your inference engine.
- `HATIFII_AI_API_KEY`: optional server-side bearer token.

The inference server must implement OpenAI-compatible `POST /chat/completions`. Keep it private or protected by authentication and network controls. Never expose an unauthenticated model server publicly.

## Run without Docker
Requires Node.js 18+ and a running compatible inference endpoint:
```bash
npm install
cp .env.example .env
# Set HATIFII_AI_BASE_URL and HATIFII_AI_MODEL in .env
npm run check
npm start
``
Open `http://localhost:3000`.

## Video Studio
Requires FFmpeg installed on the app server/container and a configured AI endpoint. Accepts MP4, MOV and WebM up to 25 MB and returns a new MP4 without overwriting the original. This is a constrained editor, not generative video creation or object-level editing.

## Data and privacy
- Conversations and custom instructions are stored in this browser on this device; they do not sync between devices.
- The server does not save chat history by default; messages are sent to the selected inference endpoint.
- Clearing browser storage can erase conversations. Export backups regularly.
- For public production, add authentication, HTTPS, persistent/distributed rate limiting, abuse monitoring, quotas, backups and monitoring.

## Model ownership: important distinction
This deployment gives HATIFII its own **self-hosted inference service** and control over its model endpoint. It does not mean a new foundation model was trained from scratch. Fine-tuning (such as LoRA) requires a curated dataset, evaluation and separate training compute; it is not included yet.

## Install on a phone
Deploy over HTTPS, open in a supported mobile browser, then choose “Add to Home screen” or “Install app”. A native Android APK has not been built yet. The PWA shell can open offline, but AI requests require internet and a running model server.
