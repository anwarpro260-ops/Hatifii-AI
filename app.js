const STORAGE_KEY = "hatifii.conversations.v1";
const ACTIVE_KEY = "hatifii.activeConversation.v1";
const PROMPT_KEY = "hatifii.systemPrompt.v1";
const API_BASE_KEY = "hatifii.apiBaseUrl.v1";
function apiUrl(path) {
  const base = (localStorage.getItem(API_BASE_KEY) || "").trim().replace(/\/+$/, "");
  return base ? base + path : path;
}
const $ = (id) => document.getElementById(id);

const state = {
  conversations: loadConversations(),
  activeId: localStorage.getItem(ACTIVE_KEY) || null,
  busy: false,
  systemPrompt: localStorage.getItem(PROMPT_KEY) || ""
};

function loadConversations() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item) => item && typeof item.id === "string" && typeof item.title === "string" && Array.isArray(item.messages))
      .map((item) => ({
        id: item.id.slice(0, 100), title: item.title.slice(0, 120),
        createdAt: Number(item.createdAt) || Date.now(), updatedAt: Number(item.updatedAt) || Date.now(),
        messages: item.messages.filter((m) => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
          .slice(-200).map((m) => ({ role: m.role, content: m.content.slice(0, 20000), createdAt: Number(m.createdAt) || Date.now(), error: Boolean(m.error) }))
      }));
  } catch { return []; }
}
function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.conversations));
    if (state.activeId) localStorage.setItem(ACTIVE_KEY, state.activeId);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    showToast("Storage is full. Export a backup and remove old chats.");
  }
}
function makeId() {
  return globalThis.crypto?.randomUUID?.() || `chat-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
function activeConversation() { return state.conversations.find((item) => item.id === state.activeId) || null; }
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
}
function renderMarkdown(value) {
  const codeBlocks = [];
  let source = escapeHTML(value).replace(/\r\n?/g, "\n");
  const fencePattern = new RegExp("\\x60{3}([a-zA-Z0-9_+-]*)\\n?([\\s\\S]*?)\\x60{3}", "g");
  source = source.replace(fencePattern, (_, language, code) => {
    const index = codeBlocks.push('<pre class="answer-code"><code class="language-' + (language || "text") + '">' + code.replace(/\n$/, "") + "</code></pre>") - 1;
    return "\u0000CODE" + index + "\u0000";
  });
  const inline = (line) => line
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(new RegExp("\\x60([^\\x60]+)\\x60", "g"), "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
  const lines = source.split("\n");
  const html = [];
  let paragraph = [];
  let listType = "";
  const flushParagraph = () => { if (paragraph.length) { html.push("<p>" + paragraph.map(inline).join("<br>") + "</p>"); paragraph = []; } };
  const closeList = () => { if (listType) { html.push("</" + listType + ">"); listType = ""; } };
  for (const line of lines) {
    const trimmed = line.trim();
    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    const bullet = trimmed.match(/^[-*]\s+(.+)$/);
    const numbered = trimmed.match(/^\d+[.)]\s+(.+)$/);
    const quote = trimmed.match(/^>\s?(.*)$/);
    if (!trimmed) { flushParagraph(); closeList(); continue; }
    if (heading) { flushParagraph(); closeList(); const level = heading[1].length + 1; html.push("<h" + level + ">" + inline(heading[2]) + "</h" + level + ">"); continue; }
    if (bullet || numbered) {
      flushParagraph();
      const nextType = bullet ? "ul" : "ol";
      if (listType !== nextType) { closeList(); listType = nextType; html.push("<" + listType + ">"); }
      html.push("<li>" + inline((bullet || numbered)[1]) + "</li>");
      continue;
    }
    if (quote) { flushParagraph(); closeList(); html.push("<blockquote>" + inline(quote[1]) + "</blockquote>"); continue; }
    if (/^---+$/.test(trimmed)) { flushParagraph(); closeList(); html.push("<hr>"); continue; }
    closeList(); paragraph.push(trimmed);
  }
  flushParagraph(); closeList();
  return html.join("").replace(/\u0000CODE(\d+)\u0000/g, (_, index) => codeBlocks[Number(index)] || "");
}
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}
function createConversation() {
  if (state.busy) { showToast("Wait for the current reply to finish first."); return; }
  const conversation = { id: makeId(), title: "New conversation", createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
  state.conversations.unshift(conversation);
  state.activeId = conversation.id;
  persist(); render(); $("messageInput").focus(); closeSidebar();
}
function setActive(id) {
  if (state.busy) { showToast("Wait for the current reply to finish first."); return; }
  state.activeId = id; persist(); render(); closeSidebar();
}
function deleteConversation(id) {
  if (state.busy && state.activeId === id) { showToast("Wait for the current reply to finish first."); return; }
  const conversation = state.conversations.find((item) => item.id === id);
  if (!conversation || !confirm(`Delete "${conversation.title}"?`)) return;
  state.conversations = state.conversations.filter((item) => item.id !== id);
  if (state.activeId === id) state.activeId = state.conversations[0]?.id || null;
  persist(); render();
}
function renameConversation(id) {
  const conversation = state.conversations.find((item) => item.id === id);
  if (!conversation) return;
  const title = prompt("Conversation name:", conversation.title);
  if (title === null) return;
  const clean = title.trim().replace(/\s+/g, " ").slice(0, 80);
  if (!clean) { showToast("Name cannot be empty."); return; }
  conversation.title = clean; conversation.updatedAt = Date.now(); persist(); render();
}
function renameFromFirstMessage(conversation) {
  if (conversation.title !== "New conversation") return;
  const first = conversation.messages.find((message) => message.role === "user")?.content || "";
  if (first) conversation.title = first.trim().replace(/\s+/g, " ").slice(0, 42) + (first.length > 42 ? "…" : "");
}
function renderHistory() {
  const query = $("searchConversations").value.trim().toLowerCase();
  const items = state.conversations.filter((item) => item.title.toLowerCase().includes(query));
  $("historyList").innerHTML = items.length ? items.map((item) => `
    <div class="history-item ${item.id === state.activeId ? "active" : ""}" data-id="${escapeHTML(item.id)}">
      <span class="history-symbol">◷</span><span class="history-title">${escapeHTML(item.title)}</span>
      <button class="rename-chat" data-rename="${escapeHTML(item.id)}" aria-label="Rename conversation" title="Rename">✎</button>
      <button class="delete-chat" data-delete="${escapeHTML(item.id)}" aria-label="Delete conversation" title="Delete">×</button>
    </div>`).join("") : `<div class="history-empty">${query ? "No matching conversations." : "Your conversations will appear here."}</div>`;
}
function renderMessages() {
  const conversation = activeConversation();
  const hasMessages = Boolean(conversation?.messages?.length);
  $("welcomeScreen").hidden = hasMessages;
  $("messages").hidden = !hasMessages;
  $("topbarTitle").textContent = conversation?.title || "New conversation";
  $("exportChatButton").disabled = !hasMessages;
  if (!hasMessages) { $("messages").innerHTML = ""; return; }
  $("messages").innerHTML = conversation.messages.map((message, index) => `
    <article class="message ${message.role === "user" ? "user" : "assistant"}">
      <div class="message-avatar">${message.role === "user" ? "Y" : "H"}</div>
      <div class="message-body"><div class="message-label">${message.role === "user" ? "You" : "HATIFII AI"}</div>
      <div class="message-content ${message.error ? "error" : ""}">${message.error ? escapeHTML(message.content) : renderMarkdown(message.content)}</div>${message.role === "assistant" && /```(?:html|HTML)\s+[\s\S]*?```/.test(message.content) ? `<button class="subtle-button artifact-download" type="button" data-download-html="${index}">↓ Download HTML file</button>` : ""}</div>
    </article>`).join("");
  $("chatScroll").scrollTop = $("chatScroll").scrollHeight;
}
function downloadHtmlArtifact(index) {
  const conversation = activeConversation();
  const message = conversation?.messages?.[index];
  const match = message?.content?.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (!match) { showToast("No HTML code block found in this answer."); return; }
  const blob = new Blob([match[1].trim()], { type:"text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = "hatifii-created-project.html";
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function render() { renderHistory(); renderMessages(); }
function openSidebar() { $("sidebar").classList.add("open"); $("mobileOverlay").classList.add("show"); }
function closeSidebar() { $("sidebar").classList.remove("open"); $("mobileOverlay").classList.remove("show"); }
function downloadJSON(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportCurrentChat() {
  const conversation = activeConversation();
  if (!conversation?.messages.length) { showToast("This conversation is empty."); return; }
  downloadJSON(`hatifii-chat-${new Date().toISOString().slice(0,10)}.json`, { format: "hatifii-chat", version: 1, conversation });
}
function exportAllChats() {
  downloadJSON(`hatifii-backup-${new Date().toISOString().slice(0,10)}.json`, {
    format: "hatifii-backup", version: 1, exportedAt: new Date().toISOString(), conversations: state.conversations
  });
  showToast("Backup exported.");
}
async function importBackup(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { showToast("Backup is too large (maximum 5 MB)."); return; }
  try {
    const data = JSON.parse(await file.text());
    const imported = data.format === "hatifii-chat" ? [data.conversation] : data.conversations;
    if (!Array.isArray(imported) || imported.length > 500) throw new Error("This is not a valid HATIFII backup.");
    const safe = imported.filter((item) => item && typeof item.title === "string" && Array.isArray(item.messages))
      .map((item) => ({
        id: makeId(), title: item.title.trim().slice(0, 80) || "Imported chat",
        createdAt: Number(item.createdAt) || Date.now(), updatedAt: Number(item.updatedAt) || Date.now(),
        messages: item.messages.filter((m) => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
          .slice(-200).map((m) => ({ role: m.role, content: m.content.slice(0, 20000), createdAt: Number(m.createdAt) || Date.now() }))
      }));
    if (!safe.length) throw new Error("No valid conversations were found in this file.");
    state.conversations = [...safe, ...state.conversations].slice(0, 500);
    state.activeId = safe[0].id; persist(); render();
    showToast(`Imported ${safe.length} conversation(s).`);
  } catch (error) { showToast(error.message || "Could not import this backup."); }
  finally { $("importFile").value = ""; }
}
async function sendMessage(text) {
  if (state.busy || !text.trim()) return;
  if (!activeConversation()) createConversation();
  const conversation = activeConversation();
  conversation.messages.push({ role: "user", content: text.trim(), createdAt: Date.now() });
  renameFromFirstMessage(conversation);
  conversation.updatedAt = Date.now();
  state.conversations.sort((a, b) => b.updatedAt - a.updatedAt);
  persist(); $("messageInput").value = ""; resizeInput(); render();

  state.busy = true; $("sendButton").disabled = true;
  const pending = document.createElement("article");
  pending.className = "message assistant"; pending.id = "pendingReply";
  pending.innerHTML = '<div class="message-avatar">H</div><div class="message-body"><div class="message-label">HATIFII AI</div><div class="typing"><i></i><i></i><i></i></div></div>';
  $("messages").appendChild(pending); $("messages").hidden = false; $("welcomeScreen").hidden = true;
  $("chatScroll").scrollTop = $("chatScroll").scrollHeight;

  try {
    const response = await fetch(apiUrl("/api/chat"), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider: "hatifii",
        systemPrompt: state.systemPrompt,
        messages: conversation.messages.map(({ role, content }) => ({ role, content }))
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The AI request failed.");
    conversation.messages.push({ role: "assistant", content: data.reply || "The provider returned an empty response.", createdAt: Date.now() });
  } catch (error) {
    conversation.messages.push({ role: "assistant", content: error.message || "Could not reach the AI server.", error: true, createdAt: Date.now() });
  } finally {
    state.busy = false; $("sendButton").disabled = false;
    conversation.updatedAt = Date.now(); persist(); render(); $("messageInput").focus();
  }
}
function resizeInput() {
  const input = $("messageInput");
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 180) + "px";
}
async function checkServices() {
  try {
    const response = await fetch(apiUrl("/api/health"), { cache: "no-store" });
    const data = await response.json();
    const providers = data.providers || {};
    const selected = "hatifii";
    const available = Boolean(providers[selected]);
    $("serviceIndicator").classList.toggle("service-offline", !available);
    $("serviceIndicator").title = available
      ? "HATIFII AI model endpoint is configured"
      : "HATIFII AI model is not configured on the server";
    $("serviceIndicator").setAttribute("aria-label", available ? "Selected AI endpoint configured" : "Selected AI endpoint not configured");
  } catch {
    $("serviceIndicator").classList.add("service-offline");
    $("serviceIndicator").title = "Cannot reach the HATIFII server";
  }
}

$("messages").addEventListener("click", (event) => {
  const button = event.target.closest("[data-download-html]");
  if (button) downloadHtmlArtifact(Number(button.dataset.downloadHtml));
});
$("newChatButton").addEventListener("click", createConversation);
$("newChatTop").addEventListener("click", createConversation);
$("openSidebar").addEventListener("click", openSidebar);
$("closeSidebar").addEventListener("click", closeSidebar);
$("searchConversations").addEventListener("input", renderHistory);
$("clearSearch").addEventListener("click", () => { $("searchConversations").value = ""; renderHistory(); });
$("historyList").addEventListener("click", (event) => {
  const renameButton = event.target.closest("[data-rename]");
  if (renameButton) { event.stopPropagation(); renameConversation(renameButton.dataset.rename); return; }
  const deleteButton = event.target.closest("[data-delete]");
  if (deleteButton) { event.stopPropagation(); deleteConversation(deleteButton.dataset.delete); return; }
  const item = event.target.closest("[data-id]");
  if (item) setActive(item.dataset.id);
});
$("chatForm").addEventListener("submit", (event) => { event.preventDefault(); sendMessage($("messageInput").value); });
$("messageInput").addEventListener("input", resizeInput);
$("messageInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); $("chatForm").requestSubmit(); }
});
document.querySelectorAll("[data-prompt]").forEach((button) => button.addEventListener("click", () => {
  $("messageInput").value = button.dataset.prompt; resizeInput(); $("messageInput").focus();
}));
$("exportChatButton").addEventListener("click", exportCurrentChat);
$("backupButton").addEventListener("click", exportAllChats);
$("exportAllButton").addEventListener("click", exportAllChats);
$("importButton").addEventListener("click", () => $("importFile").click());
$("importFile").addEventListener("change", (event) => importBackup(event.target.files?.[0]));
$("settingsButton").addEventListener("click", () => {
  $("systemPrompt").value = state.systemPrompt;
  $("apiServerUrl").value = localStorage.getItem(API_BASE_KEY) || "";
  $("settingsDialog").showModal();
});
$("saveSettingsButton").addEventListener("click", () => {
  state.systemPrompt = $("systemPrompt").value.trim().slice(0, 3000);
  localStorage.setItem(PROMPT_KEY, state.systemPrompt);
  const apiBase = $("apiServerUrl").value.trim().replace(/\/+$/, "");
  if (apiBase && !/^https:\/\//i.test(apiBase)) { showToast("Use a secure HTTPS server URL."); return; }
  localStorage.setItem(API_BASE_KEY, apiBase);
  $("settingsDialog").close(); checkServices(); showToast("Settings saved on this device.");
});
const overlay = document.createElement("div");
overlay.id = "mobileOverlay"; overlay.className = "mobile-overlay"; document.body.appendChild(overlay);
overlay.addEventListener("click", closeSidebar);

if (!state.activeId || !state.conversations.some((item) => item.id === state.activeId)) state.activeId = state.conversations[0]?.id || null;
render(); checkServices();
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
