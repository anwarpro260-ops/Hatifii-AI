import "dotenv/config";
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const MAX_BODY = 1024 * 1024;
const MIME = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml" };

function json(res, status, data) {
  res.writeHead(status, { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store" });
  res.end(JSON.stringify(data));
}
async function readBody(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_BODY) throw new Error("Request is too large.");
  }
  return JSON.parse(body || "{}");
}
function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 40) throw new Error("Send between 1 and 40 messages.");
  return messages.map((item) => {
    if (!item || !["user","assistant"].includes(item.role) || typeof item.content !== "string") throw new Error("Invalid message format.");
    return { role: item.role, content: item.content.slice(0, 20000) };
  });
}
async function askOpenAI(messages) {
  if (!process.env.OPENAI_API_KEY) throw new Error("OpenAI is not configured yet. Add OPENAI_API_KEY to the server environment.");
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method:"POST", headers:{ "Authorization":`Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type":"application/json" },
    body:JSON.stringify({ model:"gpt-4o-mini", messages, temperature:0.7 })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "OpenAI request failed.");
  return data.choices?.[0]?.message?.content || "";
}
async function askClaude(messages) {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("Claude is not configured yet. Add ANTHROPIC_API_KEY to the server environment.");
  const system = "You are HATIFII AI, a helpful multilingual assistant. Reply in the language used by the user.";
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method:"POST", headers:{ "x-api-key":process.env.ANTHROPIC_API_KEY, "anthropic-version":"2023-06-01", "Content-Type":"application/json" },
    body:JSON.stringify({ model:"claude-3-5-haiku-latest", max_tokens:2048, system, messages })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "Claude request failed.");
  return (data.content || []).filter((part) => part.type === "text").map((part) => part.text).join("\n");
}
async function askGemini(messages) {
  if (!process.env.GOOGLE_API_KEY) throw new Error("Gemini is not configured yet. Add GOOGLE_API_KEY to the server environment.");
  const contents = messages.map((message) => ({ role:message.role === "assistant" ? "model" : "user", parts:[{ text:message.content }] }));
  const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" + encodeURIComponent(process.env.GOOGLE_API_KEY);
  const response = await fetch(url, { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ contents }) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "Gemini request failed.");
  return (data.candidates?.[0]?.content?.parts || []).map((part) => part.text || "").join("\n");
}
async function askDeepSeek(messages) {
  if (!process.env.DEEPSEEK_API_KEY) throw new Error("DeepSeek is not configured yet. Add DEEPSEEK_API_KEY to the server environment.");
  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method:"POST", headers:{ "Authorization":`Bearer ${process.env.DEEPSEEK_API_KEY}`, "Content-Type":"application/json" },
    body:JSON.stringify({ model:"deepseek-chat", messages, temperature:0.7 })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "DeepSeek request failed.");
  return data.choices?.[0]?.message?.content || "";
}
const providers = { openai:askOpenAI, anthropic:askClaude, google:askGemini, deepseek:askDeepSeek };

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (req.method === "POST" && url.pathname === "/api/chat") {
      const body = await readBody(req);
      const provider = providers[body.provider];
      if (!provider) return json(res, 400, { error:"Choose a supported AI provider." });
      const messages = validateMessages(body.messages);
      const reply = await provider(messages);
      return json(res, 200, { reply });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { error:"Method not allowed." });
    const requested = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
    const safePath = path.resolve(ROOT, "." + requested);
    if (!safePath.startsWith(ROOT + path.sep)) return json(res, 403, { error:"Forbidden." });
    const content = await readFile(safePath);
    res.writeHead(200, { "Content-Type":MIME[path.extname(safePath)] || "application/octet-stream", "X-Content-Type-Options":"nosniff", "Referrer-Policy":"strict-origin-when-cross-origin" });
    if (req.method === "HEAD") return res.end();
    return res.end(content);
  } catch (error) {
    const status = error.message === "Request is too large." ? 413 : error instanceof SyntaxError ? 400 : 500;
    return json(res, status, { error:error.message || "Internal server error." });
  }
});
server.listen(PORT, () => console.log(`HATIFII AI running at http://localhost:${PORT}`));
