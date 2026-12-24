// Downloads the subtitle index, matches videos locally and caches the results.
(() => {
  const INDEX_LIFETIME_MS = 10 * 60 * 1000;
  const MAX_CACHED_SUBTITLES = 100;
  const INDEX_KEY = "index";
  const SUBTITLE_PREFIX = "subtitle:";
  const FILE_PATTERN = /^subtitles\/[\w-]{11}\.tr\.srt$/;

  async function sha256(text) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  function createLoader({ baseUrl, fetch, storage, now }) {
    async function download(path) {
      const response = await fetch(baseUrl + path);
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
      return response;
    }

    async function getIndex() {
      const cached = (await storage.get(INDEX_KEY))[INDEX_KEY];
      if (cached && now() - cached.fetchedAt < INDEX_LIFETIME_MS) return cached.subtitles;
      try {
        const { subtitles } = await (await download("index.json")).json();
        if (typeof subtitles !== "object" || subtitles === null) throw new Error("Invalid index");
        await storage.set({ [INDEX_KEY]: { fetchedAt: now(), subtitles } });
        return subtitles;
      } catch (error) {
        if (cached) return cached.subtitles;
        throw error;
      }
    }

    async function pruneCache() {
      const entries = Object.entries(await storage.get(null)).filter(([key]) => key.startsWith(SUBTITLE_PREFIX));
      if (entries.length <= MAX_CACHED_SUBTITLES) return;
      entries.sort(([, a], [, b]) => b.savedAt - a.savedAt);
      await storage.remove(entries.slice(MAX_CACHED_SUBTITLES).map(([key]) => key));
    }

    async function getSubtitle(videoId) {
      try {
        const index = await getIndex();
        const entry = Object.hasOwn(index, videoId) ? index[videoId] : null;
        if (!entry || !FILE_PATTERN.test(entry.file)) return { status: "none" };

        const key = SUBTITLE_PREFIX + videoId;
        const cached = (await storage.get(key))[key];
        if (cached?.sha256 === entry.sha256) return { status: "found", text: cached.text };
        try {
          // The hash in the address avoids an outdated copy in the server's cache.
          const bytes = await (await download(`${entry.file}?v=${entry.sha256.slice(0, 12)}`)).arrayBuffer();
          const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
          if ((await sha256(text)) === entry.sha256) {
            await storage.set({ [key]: { sha256: entry.sha256, text, savedAt: now() } });
            await pruneCache();
          }
          return { status: "found", text };
        } catch (error) {
          if (cached) return { status: "found", text: cached.text };
          throw error;
        }
      } catch {
        return { status: "error" };
      }
    }

    return { getSubtitle };
  }

  globalThis.ScSubtitles = { ...globalThis.ScSubtitles, createLoader };
})();
