// Draws the Turkish subtitle inside the YouTube player and keeps it in step with the video.
(() => {
  const { parseSrt, findCue, getVideoId } = globalThis.ScSubtitles;
  const RENDER_INTERVAL_MS = 100;
  const PLAYER_TIMEOUT_MS = 15000;
  const ACTIVE_ATTRIBUTE = "data-sc-subtitle-active";

  const settings = { enabled: true, fontScale: 1 };
  let currentVideoId = null;
  let status = "idle";
  let cues = [];
  let player = null;
  let overlay = null;
  let textBox = null;
  let button = null;
  let timer = null;

  const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

  async function waitForPlayer(videoId) {
    const deadline = Date.now() + PLAYER_TIMEOUT_MS;
    while (Date.now() < deadline && currentVideoId === videoId) {
      const candidate = document.querySelector("#movie_player");
      if (candidate?.querySelector("video") && candidate.querySelector(".ytp-right-controls")) return candidate;
      await delay(200);
    }
    return null;
  }

  function createOverlay() {
    overlay = document.createElement("div");
    overlay.className = "sc-subtitle-overlay";
    textBox = document.createElement("span");
    textBox.className = "sc-subtitle-text";
    textBox.lang = "tr";
    overlay.append(textBox);
    player.append(overlay);
  }

  function createButton() {
    button = document.createElement("button");
    button.type = "button";
    button.className = "ytp-button sc-subtitle-button";
    const label = document.createElement("span");
    label.textContent = "TR";
    button.append(label);
    button.addEventListener("click", () => chrome.storage.local.set({ enabled: !settings.enabled }));
    const nativeButton = player.querySelector(".ytp-right-controls .ytp-subtitles-button");
    if (nativeButton) nativeButton.before(button);
    else player.querySelector(".ytp-right-controls").prepend(button);
  }

  function applySettings() {
    if (!player || !overlay) return;
    player.toggleAttribute(ACTIVE_ATTRIBUTE, settings.enabled);
    overlay.style.setProperty("--sc-subtitle-scale", String(settings.fontScale));
    const title = settings.enabled ? "Türkçe altyazıyı kapat" : "Türkçe altyazıyı aç";
    button.title = title;
    button.setAttribute("aria-label", title);
    button.setAttribute("aria-pressed", String(settings.enabled));
    render();
  }

  function render() {
    const video = player?.querySelector("video");
    // The address changes before "yt-navigate-finish", so an old subtitle never shows on a new video.
    const isCurrentVideo = getVideoId(location.href) === currentVideoId;
    const visible = settings.enabled && video && isCurrentVideo && !player.classList.contains("ad-showing");
    const text = visible ? (findCue(cues, video.currentTime)?.text ?? "") : "";
    if (textBox.textContent !== text) textBox.textContent = text;
    overlay.hidden = text === "";
  }

  function clear() {
    clearInterval(timer);
    player?.removeAttribute(ACTIVE_ATTRIBUTE);
    overlay?.remove();
    button?.remove();
    cues = [];
    timer = player = overlay = textBox = button = null;
  }

  async function handlePage() {
    const videoId = getVideoId(location.href);
    if (videoId === currentVideoId) return;
    clear();
    currentVideoId = videoId;
    status = videoId ? "loading" : "idle";
    if (!videoId) return;

    const result = await chrome.runtime.sendMessage({ type: "getSubtitle", videoId }).catch(() => ({ status: "error" }));
    if (currentVideoId !== videoId) return;
    if (result?.status !== "found") {
      status = result?.status ?? "error";
      return;
    }
    const parsed = parseSrt(result.text);
    const readyPlayer = parsed.length > 0 ? await waitForPlayer(videoId) : null;
    if (currentVideoId !== videoId) return;
    if (!readyPlayer) {
      status = "error";
      return;
    }
    status = "found";
    cues = parsed;
    player = readyPlayer;
    createOverlay();
    createButton();
    applySettings();
    timer = setInterval(render, RENDER_INTERVAL_MS);
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const key of Object.keys(settings)) if (changes[key]) settings[key] = changes[key].newValue;
    applySettings();
  });
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === "getStatus") sendResponse({ status });
  });

  // YouTube swaps videos without loading a new page.
  document.addEventListener("yt-navigate-finish", handlePage);
  chrome.storage.local.get(settings).then((stored) => {
    Object.assign(settings, stored);
    handlePage();
  });
})();
