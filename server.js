import "dotenv/config";
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const MAX_BODY = 512 * 1024;
const MAX_TOTAL_CHARS = 60000;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 20;
const rateBuckets = new Map();
const STATIC_FILES = new Set(["/","/index.html","/styles.css","/app.js","/manifest.webmanifest","/sw.js","/icon.svg"]);
const MIME = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".json":"application/json; charset=utf-8", ".webmanifest":"application/manifest+json; charset=utf-8", ".svg":"image/svg+xml" };

function json(res, status, data, extraHeaders = {}) {
  res.writeHead(status, { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", "X-Content-Type-Options":"nosniff", ...extraHeaders });
  res.end(JSON.stringify(data));
}
async function readBody(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk.toString("utf8");
    if (Buffer.byteLength(body, "utf8") > MAX_BODY) throw Object.assign(new Error("Request is too large."), { status:413 });
  }
  try { return JSON.parse(body || "{}"); }
  catch { throw Object.assign(new Error("Request body must be valid JSON."), { status:400 }); }
}
function rateLimit(req, res) {
  const ip = req.socket.remoteAddress || "unknown";
  const now = Date.now();
  let bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start >= RATE_WINDOW_MS) bucket = { start:now, count:0 };
  bucket.count += 1;
  rateBuckets.set(ip, bucket);
  if (rateBuckets.size > 5000) {
    for (const [key, value] of rateBuckets) if (now - value.start >= RATE_WINDOW_MS) rateBuckets.delete(key);
  }
  if (bucket.count > RATE_LIMIT) {
    const retry = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - bucket.start)) / 1000));
    json(res, 429, { error:"Too many requests. Please wait before trying again." }, { "Retry-After":String(retry) });
    return false;
  }
  return true;
}
function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 40) throw Object.assign(new Error("Send between 1 and 40 messages."), { status:400 });
  let total = 0;
  const clean = messages.map((item) => {
    if (!item || !["user","assistant"].includes(item.role) || typeof item.content !== "string" || !item.content.trim()) {
      throw Object.assign(new Error("Invalid message format."), { status:400 });
    }
    const content = item.content.slice(0, 16000);
    total += content.length;
    return { role:item.role, content };
  });
  if (total > MAX_TOTAL_CHARS) throw Object.assign(new Error("Conversation is too long. Start a new chat or shorten the history."), { status:413 });
  if (clean.at(-1).role !== "user") throw Object.assign(new Error("The last message must be from the user."), { status:400 });
  return clean;
}
async function providerFetch(url, options) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch(url, { ...options, signal:controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data.error?.message || data.message || "The AI provider request failed.";
      throw Object.assign(new Error(String(message).slice(0, 500)), { status:502 });
    }
    return data;
  } catch (error) {
    if (error.name === "AbortError") throw Object.assign(new Error("The AI provider took too long to respond. Try again."), { status:504 });
    throw error;
  } finally { clearTimeout(timeout); }
}
async function askOpenAI(messages, systemPrompt) {
  if (!process.env.OPENAI_API_KEY) throw Object.assign(new Error("OpenAI is not configured. Add OPENAI_API_KEY to the server environment."), { status:503 });
  const system = systemPrompt || "You are HATIFII AI, a helpful multilingual assistant. Reply in the language used by the user.";
  const data = await providerFetch("https://api.openai.com/v1/chat/completions", {
    method:"POST", headers:{ "Authorization":`Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type":"application/json" },
    body:JSON.stringify({ model:process.env.OPENAI_MODEL || "gpt-4o-mini", messages:[{ role:"system", content:system }, ...messages], temperature:0.7 })
  });
  return data.choices?.[0]?.message?.content || "";
}
async function askClaude(messages, systemPrompt) {
  if (!process.env.ANTHROPIC_API_KEY) throw Object.assign(new Error("Claude is not configured. Add ANTHROPIC_API_KEY to the server environment."), { status:503 });
  const data = await providerFetch("https://api.anthropic.com/v1/messages", {
    method:"POST", headers:{ "x-api-key":process.env.ANTHROPIC_API_KEY, "anthropic-version":"2023-06-01", "Content-Type":"application/json" },
    body:JSON.stringify({ model:process.env.ANTHROPIC_MODEL || "claude-3-5-haiku-latest", max_tokens:2048, system:systemPrompt || "You are HATIFII AI, a helpful multilingual assistant. Reply in the language used by the user.", messages })
  });
  return (data.content || []).filter((part) => part.type === "text").map((part) => part.text).join("\n");
}
async function askGemini(messages, systemPrompt) {
  if (!process.env.GOOGLE_API_KEY) throw Object.assign(new Error("Gemini is not configured. Add GOOGLE_API_KEY to the server environment."), { status:503 });
  const contents = messages.map((message) => ({ role:message.role === "assistant" ? "model" : "user", parts:[{ text:message.content }] }));
  const model = process.env.GOOGLE_MODEL || "gemini-2.0-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GOOGLE_API_KEY)}`;
  const data = await providerFetch(url, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({
    systemInstruction:{ parts:[{ text:systemPrompt || "You are HATIFII AI, a helpful multilingual assistant. Reply in the language used by the user." }] }, contents
  }) });
  return (data.candidates?.[0]?.content?.parts || []).map((part) => part.text || "").join("\n");
}
async function askDeepSeek(messages, systemPrompt) {
  if (!process.env.DEEPSEEK_API_KEY) throw Object.assign(new Error("DeepSeek is not configured. Add DEEPSEEK_API_KEY to the server environment."), { status:503 });
  const data = await providerFetch("https://api.deepseek.com/chat/completions", {
    method:"POST", headers:{ "Authorization":`Bearer ${process.env.DEEPSEEK_API_KEY}`, "Content-Type":"application/json" },
    body:JSON.stringify({ model:process.env.DEEPSEEK_MODEL || "deepseek-chat", messages:[{ role:"system", content:systemPrompt || "You are HATIFII AI, a helpful multilingual assistant. Reply in the language used by the user." }, ...messages], temperature:0.7 })
  });
  return data.choices?.[0]?.message?.content || "";
}
const providers = { openai:askOpenAI, anthropic:askClaude, google:askGemini, deepseek:askDeepSeek };

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (req.method === "GET" && url.pathname === "/api/health") {
      return json(res, 200, { status:"ok", providers:{
        openai:Boolean(process.env.OPENAI_API_KEY), anthropic:Boolean(process.env.ANTHROPIC_API_KEY),
        google:Boolean(process.env.GOOGLE_API_KEY), deepseek:Boolean(process.env.DEEPSEEK_API_KEY)
      } });
    }
    if (req.method === "POST" && url.pathname === "/api/chat") {
      if (!rateLimit(req, res)) return;
      const body = await readBody(req);
      const provider = providers[body.provider];
      if (!provider) return json(res, 400, { error:"Choose a supported AI provider." });
      const messages = validateMessages(body.messages);
      const systemPrompt = typeof body.systemPrompt === "string" ? body.systemPrompt.trim().slice(0, 3000) : "";
      const reply = await provider(messages, systemPrompt);
      return json(res, 200, { reply });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { error:"Method not allowed." });
    const requested = url.pathname;
    if (!STATIC_FILES.has(requested)) return json(res, 404, { error:"Not found." });
    const filePath = requested === "/" ? path.join(ROOT, "index.html") : path.join(ROOT, requested.slice(1));
    const content = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type":MIME[path.extname(filePath)] || "application/octet-stream",
      "X-Content-Type-Options":"nosniff",
      "Referrer-Policy":"strict-origin-when-cross-origin",
      "Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:",
      "Cache-Control":requested === "/" || requested === "/index.html" ? "no-cache" : "public, max-age=3600"
    });
    if (req.method === "HEAD") return res.end();
    return res.end(content);
  } catch (error) {
    const status = error.status || 500;
    const safeMessage = status >= 500 && status !== 502 && status !== 503 && status !== 504
      ? "Something went wrong on the server. Please try again." : (error.message || "Request failed.");
    return json(res, status, { error:safeMessage });
  }
});
server.listen(PORT, () => console.log(`HATIFII AI running at http://localhost:${PORT}`));
