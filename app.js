const STORAGE_KEY = "hatifii.conversations.v1";
const ACTIVE_KEY = "hatifii.activeConversation.v1";
const $ = (id) => document.getElementById(id);

const state = {
  conversations: loadConversations(),
  activeId: localStorage.getItem(ACTIVE_KEY) || null,
  busy: false
};

function loadConversations() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.conversations));
  if (state.activeId) localStorage.setItem(ACTIVE_KEY, state.activeId);
  else localStorage.removeItem(ACTIVE_KEY);
}
function makeId() {
  return globalThis.crypto?.randomUUID?.() || `chat-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
function activeConversation() {
  return state.conversations.find((item) => item.id === state.activeId) || null;
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
}
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2300);
}
function createConversation() {
  const conversation = { id: makeId(), title: "New conversation", createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
  state.conversations.unshift(conversation);
  state.activeId = conversation.id;
  persist();
  render();
  $("messageInput").focus();
}
function setActive(id) {
  state.activeId = id;
  persist();
  render();
  closeSidebar();
}
function deleteConversation(id) {
  state.conversations = state.conversations.filter((item) => item.id !== id);
  if (state.activeId === id) state.activeId = state.conversations[0]?.id || null;
  persist();
  render();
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
      <button class="delete-chat" data-delete="${escapeHTML(item.id)}" aria-label="Delete conversation" title="Delete">×</button>
    </div>`).join("") : `<div class="history-empty">${query ? "No matching conversations." : "Your conversations will appear here."}</div>`;
}
function renderMessages() {
  const conversation = activeConversation();
  const hasMessages = Boolean(conversation?.messages?.length);
  $("welcomeScreen").hidden = hasMessages;
  $("messages").hidden = !hasMessages;
  $("topbarTitle").textContent = conversation?.title || "New conversation";
  if (!hasMessages) { $("messages").innerHTML = ""; return; }
  $("messages").innerHTML = conversation.messages.map((message) => `
    <article class="message ${message.role === "user" ? "user" : "assistant"}">
      <div class="message-avatar">${message.role === "user" ? "Y" : "H"}</div>
      <div class="message-body"><div class="message-label">${message.role === "user" ? "You" : "HATIFII AI"}</div>
      <div class="message-content ${message.error ? "error" : ""}">${escapeHTML(message.content)}</div></div>
    </article>`).join("");
  $("chatScroll").scrollTop = $("chatScroll").scrollHeight;
}
function render() {
  renderHistory();
  renderMessages();
}
function openSidebar() {
  $("sidebar").classList.add("open");
  $("mobileOverlay").classList.add("show");
}
function closeSidebar() {
  $("sidebar").classList.remove("open");
  $("mobileOverlay").classList.remove("show");
}
async function sendMessage(text) {
  if (state.busy || !text.trim()) return;
  if (!activeConversation()) createConversation();
  const conversation = activeConversation();
  const userMessage = { role: "user", content: text.trim(), createdAt: Date.now() };
  conversation.messages.push(userMessage);
  renameFromFirstMessage(conversation);
  conversation.updatedAt = Date.now();
  state.conversations.sort((a, b) => b.updatedAt - a.updatedAt);
  persist();
  $("messageInput").value = "";
  resizeInput();
  render();

  state.busy = true;
  $("sendButton").disabled = true;
  const pending = document.createElement("article");
  pending.className = "message assistant";
  pending.id = "pendingReply";
  pending.innerHTML = '<div class="message-avatar">H</div><div class="message-body"><div class="message-label">HATIFII AI</div><div class="typing"><i></i><i></i><i></i></div></div>';
  $("messages").appendChild(pending);
  $("messages").hidden = false;
  $("welcomeScreen").hidden = true;
  $("chatScroll").scrollTop = $("chatScroll").scrollHeight;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider: $("providerSelect").value,
        messages: conversation.messages.map(({ role, content }) => ({ role, content }))
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The AI request failed.");
    conversation.messages.push({ role: "assistant", content: data.reply || "The provider returned an empty response.", createdAt: Date.now() });
  } catch (error) {
    conversation.messages.push({ role: "assistant", content: error.message || "Could not reach the AI server.", error: true, createdAt: Date.now() });
  } finally {
    state.busy = false;
    $("sendButton").disabled = false;
    conversation.updatedAt = Date.now();
    persist();
    render();
    $("messageInput").focus();
  }
}
function resizeInput() {
  const input = $("messageInput");
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 180) + "px";
}
$("newChatButton").addEventListener("click", createConversation);
$("newChatTop").addEventListener("click", createConversation);
$("openSidebar").addEventListener("click", openSidebar);
$("closeSidebar").addEventListener("click", closeSidebar);
$("mobileOverlay").addEventListener("click", closeSidebar);
$("searchConversations").addEventListener("input", renderHistory);
$("clearSearch").addEventListener("click", () => { $("searchConversations").value = ""; renderHistory(); });
$("historyList").addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete]");
  if (deleteButton) { event.stopPropagation(); deleteConversation(deleteButton.dataset.delete); return; }
  const item = event.target.closest("[data-id]");
  if (item) setActive(item.dataset.id);
});
$("chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage($("messageInput").value);
});
$("messageInput").addEventListener("input", resizeInput);
$("messageInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); $("chatForm").requestSubmit(); }
});
document.querySelectorAll("[data-prompt]").forEach((button) => button.addEventListener("click", () => {
  $("messageInput").value = button.dataset.prompt;
  resizeInput();
  $("messageInput").focus();
}));
$("aboutButton").addEventListener("click", () => showToast("No account required. Your chat history is stored on this device."));
const overlay = document.createElement("div");
overlay.id = "mobileOverlay";
overlay.className = "mobile-overlay";
document.body.appendChild(overlay);
overlay.addEventListener("click", closeSidebar);

if (!state.activeId || !state.conversations.some((item) => item.id === state.activeId)) {
  state.activeId = state.conversations[0]?.id || null;
}
render();
