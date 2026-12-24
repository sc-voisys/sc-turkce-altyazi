const STATUS_TEXT = {
  found: "Bu videonun Türkçe altyazısı var.",
  none: "Bu video için henüz Türkçe altyazı yok.",
  loading: "Altyazı aranıyor…",
  error: "Altyazı yüklenemedi. Bağlantını kontrol edip sayfayı yenile.",
  idle: "Bir YouTube videosu aç.",
};
const statusElement = document.querySelector("#status");
const enabledInput = document.querySelector("#enabled");
const fontScaleSelect = document.querySelector("#font-scale");

async function showStatus() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  // Pages without the content script reject the message.
  const response = await chrome.tabs.sendMessage(tab.id, { type: "getStatus" }).catch(() => null);
  statusElement.textContent = STATUS_TEXT[response?.status] ?? STATUS_TEXT.idle;
}

chrome.storage.local.get({ enabled: true, fontScale: 1 }).then(({ enabled, fontScale }) => {
  enabledInput.checked = enabled;
  fontScaleSelect.value = String(fontScale);
});
enabledInput.addEventListener("change", () => chrome.storage.local.set({ enabled: enabledInput.checked }));
fontScaleSelect.addEventListener("change", () => chrome.storage.local.set({ fontScale: Number(fontScaleSelect.value) }));
showStatus();
