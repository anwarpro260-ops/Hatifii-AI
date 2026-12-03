const $ = (id) => document.getElementById(id);
const dialog = $("videoDialog");
const apiBase = (localStorage.getItem("hatifii.apiBaseUrl.v1") || "").trim().replace(/\\/+$/, "");
const apiUrl = (path) => apiBase ? apiBase + path : path;
const fileInput = $("videoFile");
const preview = $("videoPreview");
const promptInput = $("videoPrompt");
const runButton = $("runVideoEdit");
const progress = $("videoProgress");
let previewUrl = null;

$("openVideoStudio").addEventListener("click", () => dialog.showModal());
fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = file ? URL.createObjectURL(file) : null;
  preview.src = previewUrl || "";
  preview.hidden = !file;
  progress.textContent = "";
  progress.classList.remove("error");
});

function toBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read this video file."));
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.readAsDataURL(file);
  });
}

runButton.addEventListener("click", async () => {
  const file = fileInput.files?.[0];
  const prompt = promptInput.value.trim();
  if (!file) { progress.textContent = "Choose a video first."; progress.classList.add("error"); return; }
  if (!prompt) { progress.textContent = "Describe the edits you want."; progress.classList.add("error"); return; }
  if (file.size > 25 * 1024 * 1024) { progress.textContent = "The video is larger than 25 MB."; progress.classList.add("error"); return; }
  if (!["video/mp4","video/webm","video/quicktime"].includes(file.type)) { progress.textContent = "Use an MP4, MOV, or WebM video."; progress.classList.add("error"); return; }
  runButton.disabled = true;
  progress.classList.remove("error");
  progress.textContent = "Reading video and preparing your edit…";
  try {
    const video = await toBase64(file);
    progress.textContent = "AI is interpreting your instructions and editing the video. This may take a few minutes…";
    const response = await fetch(apiUrl("/api/video/edit"), {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({ provider:"hatifii", prompt, filename:file.name, video })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Video editing failed.");
    const bytes = Uint8Array.from(atob(data.video || ""), (char) => char.charCodeAt(0));
    const blob = new Blob([bytes], {type:"video/mp4"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = data.filename || "hatifii-edited-video.mp4";
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    progress.textContent = "Finished. Your edited video has been saved to your device.";
  } catch (error) {
    progress.textContent = error.message || "Could not edit this video.";
    progress.classList.add("error");
  } finally { runButton.disabled = false; }
});

dialog.addEventListener("close", () => {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null; preview.src = ""; preview.hidden = true;
  fileInput.value = ""; promptInput.value = ""; progress.textContent = "";
});
