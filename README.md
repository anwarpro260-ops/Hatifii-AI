# HATIFII AI

> **Current research direction:** build HATIFII's own language model from random initialization. See [HATIFII Core v0](core/README.md). This is an isolated experiment on `research/hatifii-core-v1`; it does not yet power the Android app. The existing Node app and its API-backed model adapters are legacy scaffolding only; they are not part of the new Core and should not be mistaken for our independent model.

HATIFII AI is a mobile-first, chat-first AI workspace. Its primary model is **self-hosted by the project operator** through an OpenAI-compatible inference endpoint (Ollama, vLLM, or another compatible server). The chat always runs through HATIFII's own model endpoint; it does not switch to Gemini, ChatGPT, Claude or DeepSeek. HATIFII can call its built-in web-search tool when needed and return links to sources.

## Included features
- Chat-first responsive interface; no login screen.
- Local conversation history, search, rename, delete, import and export.
- HATIFII self-hosted model as the only assistant.
- Server-side calls to HATIFII's own model; inference credentials are never sent to browser JavaScript.
- Built-in web-search tool: HATIFII can request web results during a conversation when current information or sources are needed.
- HTML project delivery: when HATIFII replies with a complete fenced HTML file, the chat provides a download action so you can open the result on your phone or computer.
- Rate limiting, request-size limits, model timeouts, security headers and static-file allowlist.
- Installable PWA shell.
- Video Studio for limited FFmpeg edits (trim, aspect crop, mute, speed, brightness, contrast and saturation).

## Test HATIFII with GPT-6.2 Astra

For a high-quality evaluation, configure the server to use OpenAI's GPT-6.2 Astra through the Responses API:

```env
HATIFII_PROVIDER=openai
OPENAI_API_KEY=your-private-api-key
OPENAI_MODEL=gpt-6.2-astra
OPENAI_REASONING_EFFORT=medium
```

Restart the server after setting these variables. The API key must stay on the server and must never be placed in the Android app, browser JavaScript, GitHub commits, or a public repository. GPT-6.2 Astra uses the Responses API and its built-in web search tool. Set `HATIFII_PROVIDER=ollama` to switch back to the self-hosted Qwen endpoint.

**Billing note:** OpenAI API usage is separate from a ChatGPT subscription and is charged by API token usage; web-search tool calls may also have separate charges. Review current pricing and set an API usage limit before testing. The project cannot use a ChatGPT subscription as an API key.

## Run HATIFII with GPT-6.2 Astra (Docker)

Requirements: Docker + Docker Compose and an OpenAI API key with API billing enabled.

1. Copy `.env.example` to `.env`.
2. Add your private API key to `OPENAI_API_KEY` and set a long random `SEARXNG_SECRET`.
3. Start HATIFII:
   ```bash
   docker compose up -d --build
   ```
   This starts the HATIFII server and private SearXNG service. GPT-6.2 Astra is accessed securely from the server through the OpenAI Responses API; the key is never sent to the app.
4. Open `http://localhost:3000` and start chatting. The app uses HATIFII's backend, configured with GPT-6.2 Astra as its reasoning engine.

## Use the self-hosted Qwen model instead

For a local model, set `HATIFII_PROVIDER=ollama` in `.env`, then start the local-model profile:
```bash
docker compose --profile local-model up -d --build
```
This starts Ollama, downloads the configured Qwen model (several GB), and runs HATIFII with that self-hosted model. A 7B model can be slow on CPU; a GPU server is recommended.

The repository ZIP is source code, not an Android APK, and the AI cannot run on a phone by itself without a hosted model server.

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
Requires FFmpeg installed on the app server/container and the HATIFII model endpoint. Accepts MP4, MOV and WebM up to 25 MB and returns a new MP4 without overwriting the original. This is a constrained editor, not generative video creation or object-level editing.

## Data and privacy
- Conversations and custom instructions are stored in this browser on this device; they do not sync between devices.
- The server does not save chat history by default; messages are sent only to your configured HATIFII model endpoint.
- Clearing browser storage can erase conversations. Export backups regularly.
- For public production, add authentication, HTTPS, persistent/distributed rate limiting, abuse monitoring, quotas, backups and monitoring.

## Model ownership: important distinction
This deployment gives HATIFII its own **self-hosted inference service** and control over its model endpoint. It does not mean a new foundation model was trained from scratch. Fine-tuning (such as LoRA) requires a curated dataset, evaluation and separate training compute; it is not included yet.

## Android APK
Every push to `main` triggers the **Build HATIFII Android APK** workflow. Open the repository's Actions tab, select the latest successful run, and download the `HATIFII-AI-debug-apk` artifact. Extract the ZIP to get `app-debug.apk` and install it on Android. The workflow can also be started manually with **Run workflow**.

The APK bundles the HATIFII interface. It still needs a running HATIFII backend/model server: open Settings in the app and enter the server's HTTPS URL. AI requests require internet access. Do not expose an unprotected model server publicly.
