import "./config.js";
import "./loader.js";

const loader = globalThis.ScSubtitles.createLoader({
  baseUrl: globalThis.SC_SUBTITLES_BASE_URL,
  fetch: (url) => fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" }),
  storage: chrome.storage.local,
  now: () => Date.now(),
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "getSubtitle" || typeof message.videoId !== "string") return false;
  loader.getSubtitle(message.videoId).then(sendResponse);
  return true;
});
