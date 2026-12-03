# HATIFII AI

A mobile-first, multi-provider AI chat workspace. The app opens directly into chat: no account or sign-in screen.

## Current foundation
- Chat-first interface with a conversation sidebar.
- Conversations are saved locally in the browser using localStorage.
- Create, rename, search, and delete conversations.
- Responsive layout for phones and desktop.
- Server-side provider proxy so API keys stay out of browser code.
- Provider adapter foundation for OpenAI, Anthropic Claude, Google Gemini, and DeepSeek.

## Run locally
Requires Node.js 18 or newer.

```bash
npm install
cp .env.example .env
# Add at least one provider key to .env
npm start
```

Open http://localhost:3000.

## Provider keys
Set keys only in the server environment:
- OPENAI_API_KEY
- ANTHROPIC_API_KEY
- GOOGLE_API_KEY
- DEEPSEEK_API_KEY

Never put provider keys in frontend files or commit a real .env file.

## Notes
This first version stores chat history in the current browser/device. It does not sync conversations across devices because there is deliberately no account system yet. AI responses require a configured provider key.
