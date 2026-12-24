import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import "../extension/src/core.js";

const { parseSrt } = globalThis.ScSubtitles;
const FILE_NAME = /^([\w-]{11})\.tr\.srt$/;
const MAX_BYTES = 1024 * 1024;

/** Returns the problems found in one subtitle file; an empty list means it is valid. */
export function validateSubtitle(fileName, bytes) {
  if (!FILE_NAME.test(fileName)) return ["Dosya adı <videoKimliği>.tr.srt biçiminde olmalı."];
  if (bytes.length > MAX_BYTES) return ["Dosya 1 MB'den büyük olamaz."];
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return ["Dosya UTF-8 olarak kaydedilmeli."];
  }
  const cues = parseSrt(text);
  const timingLines = (text.match(/-->/g) ?? []).length;
  if (cues.length === 0) return ["Okunabilir altyazı satırı yok."];
  if (cues.length !== timingLines) return [`${timingLines} zaman satırından yalnızca ${cues.length} tanesi okunabildi.`];
  const starts = [...text.matchAll(/^\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->/gm)]
    .map(([, hours, minutes, seconds, milliseconds]) => ((+hours * 60 + +minutes) * 60 + +seconds) * 1000 + +milliseconds);
  const firstOutOfOrder = starts.findIndex((start, position) => position > 0 && start < starts[position - 1]);
  return firstOutOfOrder === -1 ? [] : [`${firstOutOfOrder + 1}. altyazı zaman sırasını bozuyor.`];
}

export async function validateDirectory(directory) {
  const problems = [];
  const files = [];
  for (const fileName of (await readdir(directory)).sort()) {
    const bytes = await readFile(join(directory, fileName));
    problems.push(...validateSubtitle(fileName, bytes).map((problem) => `${fileName}: ${problem}`));
    files.push({ fileName, bytes });
  }
  return { problems, files };
}

export async function buildIndex(directory) {
  const { problems, files } = await validateDirectory(directory);
  if (problems.length > 0) throw new Error(problems.join("\n"));
  const entries = files
    .map(({ fileName, bytes }) => [fileName.match(FILE_NAME)[1], { file: `subtitles/${fileName}`, sha256: createHash("sha256").update(bytes).digest("hex") }])
    .sort(([a], [b]) => (a < b ? -1 : 1));
  return { version: 1, subtitles: Object.fromEntries(entries) };
}
