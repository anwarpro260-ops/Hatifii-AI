# HATIFII AI

A mobile-first AI chat workspace that opens directly into chat. No account or sign-in screen.

## Features
- Responsive chat interface for phones and desktop.
- Local conversation history, search, rename, and delete.
- Export one conversation or back up all conversations as JSON.
- Import HATIFII JSON backups.
- Custom assistant instructions saved on the current device.
- Provider selector for OpenAI, Claude, Gemini, and DeepSeek.
- Server-side provider calls; API keys are never sent to the browser.
- Basic API rate limiting, request size limits, provider timeouts, and a static-file allowlist.
- Installable PWA shell with offline access to the app interface.
- Video Studio: upload MP4/MOV/WebM and describe edits in natural language; AI converts supported requests into a constrained edit plan, then FFmpeg renders a new MP4.
- Supported video edits: trim, 9:16 / 16:9 / square crop, mute, playback speed, brightness, contrast, and saturation.

## Run locally
Requires Node.js 18 or newer.

```bash
npm install
cp .env.example .env
# Add at least one provider key to .env
npm run check
npm start
```

Open http://localhost:3000.

## Provider configuration
Set keys only in the server environment:
- OPENAI_API_KEY
- ANTHROPIC_API_KEY
- GOOGLE_API_KEY
- DEEPSEEK_API_KEY

Optional model overrides:
- OPENAI_MODEL
- ANTHROPIC_MODEL
- GOOGLE_MODEL
- DEEPSEEK_MODEL

Never put provider keys in frontend files or commit a real .env file. The sample model defaults may need updating as providers retire or rename models; use the provider's current model ID in the corresponding environment variable.

## Video Studio setup
Video editing requires FFmpeg installed on the server and at least one configured AI provider key. Set `FFMPEG_PATH` only if the executable is not available as `ffmpeg` on the server. The editor accepts videos up to 25 MB and returns a new MP4; it never overwrites the uploaded original. The first version intentionally supports a limited set of edits rather than arbitrary AI video generation or object-level edits.

Install FFmpeg using the official instructions for your server operating system: https://ffmpeg.org/download.html

## Install on a phone
Deploy the app over HTTPS, open it in a supported mobile browser, then use the browser's "Add to Home screen" or "Install app" action. The PWA caches only the app shell; AI requests still require an internet connection.

## Important limitations
- Conversations and custom instructions are stored in local browser storage on this device. They do not sync across devices.
- Clearing browser storage can erase conversations. Export backups regularly.
- AI responses require a configured provider key and may incur provider charges.
- The included in-memory rate limit is a starter safeguard, not a replacement for production infrastructure such as a reverse proxy, distributed rate limiting, abuse monitoring, and usage quotas.
- This project is not yet an Android APK. A later packaging step can use a trusted Android WebView/TWA workflow.
