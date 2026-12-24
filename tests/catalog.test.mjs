import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { validateSubtitle, buildIndex } from "../scripts/catalog.mjs";
const good = "1\n00:00:01,000 --> 00:00:02,000\nMerhaba\n";
const check = (name, text) => validateSubtitle(name, Buffer.from(text));

test("accepts a valid file", () => assert.deepEqual(check("m_tukTfU-pk.tr.srt", good), []));
test("rejects bad file names", () => {
  for (const name of ["video.tr.srt", "m_tukTfU-pk.srt", "m_tukTfU-pk.en.srt"]) assert.equal(check(name, good).length, 1, name);
});
test("rejects text that is not UTF-8", () => assert.match(validateSubtitle("m_tukTfU-pk.tr.srt", Buffer.from([0xfe, 0x31, 0xff]))[0], /UTF-8/));
test("rejects empty files and unreadable or backwards cues", () => {
  assert.equal(check("m_tukTfU-pk.tr.srt", "").length, 1);
  assert.equal(check("m_tukTfU-pk.tr.srt", good + "\n2\n00:00:05,000 --> 00:00:04,000\nx\n").length, 1);
});
test("rejects cues that are out of order", () => assert.equal(check("m_tukTfU-pk.tr.srt", "1\n00:00:05,000 --> 00:00:06,000\nb\n\n2\n00:00:01,000 --> 00:00:02,000\na\n").length, 1));
test("builds a sorted index and refuses invalid files", async () => {
  const directory = await mkdtemp(join(tmpdir(), "sc-index-"));
  try {
    await writeFile(join(directory, "zzzzzzzzzzz.tr.srt"), good);
    await writeFile(join(directory, "m_tukTfU-pk.tr.srt"), good);
    const index = await buildIndex(directory);
    assert.deepEqual(Object.keys(index.subtitles), ["m_tukTfU-pk", "zzzzzzzzzzz"]);
    assert.deepEqual(index.subtitles["m_tukTfU-pk"], { file: "subtitles/m_tukTfU-pk.tr.srt", sha256: createHash("sha256").update(good).digest("hex") });
    await writeFile(join(directory, "bad.srt"), good);
    await assert.rejects(buildIndex(directory), /bad\.srt/);
  } finally { await rm(directory, { recursive: true }); }
});
