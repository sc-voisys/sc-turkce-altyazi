// Pure helpers shared by the content script, the repository scripts and the tests.
(() => {
  const TIME = String.raw`(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})`;
  const TIMING_LINE = new RegExp(String.raw`^\s*${TIME}\s*-->\s*${TIME}`);
  const FORMATTING = /<\/?(?:i|b|u|s|font|span)(?:\s[^>]*)?>|\{\\[^}]*\}/gi;
  const VIDEO_ID = /^[\w-]{11}$/;

  const toSeconds = ([hours, minutes, seconds, fraction]) =>
    Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(fraction.padEnd(3, "0")) / 1000;

  /** Parses SubRip text. Cues that cannot be read are skipped. */
  function parseSrt(text) {
    if (typeof text !== "string") return [];
    const cues = [];
    for (const block of text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").split(/\n[ \t]*\n+/)) {
      const lines = block.split("\n");
      const timingIndex = lines.findIndex((line) => TIMING_LINE.test(line));
      if (timingIndex === -1) continue;
      const parts = lines[timingIndex].match(TIMING_LINE).slice(1);
      const start = toSeconds(parts.slice(0, 4));
      const end = toSeconds(parts.slice(4));
      const content = lines.slice(timingIndex + 1).join("\n").replace(FORMATTING, "").trim();
      if (content && end > start) cues.push({ start, end, text: content });
    }
    return cues.sort((a, b) => a.start - b.start);
  }

  /** Returns the most recently started cue that is still active, or null. */
  function findCue(cues, seconds) {
    let low = 0;
    let high = cues.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (cues[middle].start <= seconds) low = middle + 1;
      else high = middle;
    }
    // Overlaps are short in practice, so only a few earlier cues need checking.
    for (let index = low - 1; index >= Math.max(0, low - 5); index--) {
      if (cues[index].end > seconds) return cues[index];
    }
    return null;
  }

  /** Reads the video id from a YouTube watch or live page address. */
  function getVideoId(address) {
    let url;
    try {
      url = new URL(address);
    } catch {
      return null;
    }
    if (url.hostname !== "www.youtube.com") return null;
    const [, page, liveId] = url.pathname.split("/");
    const id = page === "watch" ? url.searchParams.get("v") : page === "live" ? liveId : null;
    return id && VIDEO_ID.test(id) ? id : null;
  }

  globalThis.ScSubtitles = { ...globalThis.ScSubtitles, parseSrt, findCue, getVideoId };
})();
