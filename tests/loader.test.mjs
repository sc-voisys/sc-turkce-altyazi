import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import "../extension/src/loader.js";
const { createLoader } = globalThis.ScSubtitles;
const id = "m_tukTfU-pk", hash = (text) => createHash("sha256").update(text).digest("hex");

function setup(text = "v1") {
  const state = { text, sha256: hash(text), online: true, time: 0, requests: [], data: {} };
  const storage = {
    get: async (key) => (key === null ? structuredClone(state.data) : key in state.data ? { [key]: structuredClone(state.data[key]) } : {}),
    set: async (values) => void Object.assign(state.data, structuredClone(values)),
    remove: async (keys) => void [keys].flat().forEach((key) => delete state.data[key]),
  };
  const fetch = async (url) => {
    state.requests.push(url);
    if (!state.online) throw new TypeError("offline");
    if (url.includes("index.json")) return Response.json({ version: 1, subtitles: { [id]: { file: `subtitles/${id}.tr.srt`, sha256: state.sha256 } } });
    return new Response(state.text);
  };
  state.loader = createLoader({ baseUrl: "https://host/base/", fetch, storage, now: () => state.time });
  return state;
}
test("downloads a match once, then serves it from cache", async () => {
  const s = setup();
  assert.deepEqual(await s.loader.getSubtitle(id), { status: "found", text: "v1" });
  await s.loader.getSubtitle(id);
  assert.equal(s.requests.length, 2);
  assert.ok(s.requests[1].startsWith(`https://host/base/subtitles/${id}.tr.srt`));
});
test("never tells the server about videos without a subtitle", async () => {
  const s = setup();
  assert.deepEqual(await s.loader.getSubtitle("aaaaaaaaaaa"), { status: "none" });
  assert.deepEqual(await s.loader.getSubtitle("constructor"), { status: "none" });
  assert.equal(s.requests.length, 1);
  assert.ok(!s.requests.join().includes("aaaaaaaaaaa"));
});
test("picks up an updated subtitle after the index expires", async () => {
  const s = setup(); await s.loader.getSubtitle(id);
  s.text = "v2"; s.sha256 = hash("v2"); s.time = 11 * 60 * 1000;
  assert.equal((await s.loader.getSubtitle(id)).text, "v2");
});
test("uses the cache when the server is unreachable", async () => {
  const s = setup(); await s.loader.getSubtitle(id);
  s.online = false; s.time = 24 * 3600 * 1000;
  assert.deepEqual(await s.loader.getSubtitle(id), { status: "found", text: "v1" });
});
test("reports an error when offline with nothing cached", async () => {
  const s = setup(); s.online = false;
  assert.deepEqual(await s.loader.getSubtitle(id), { status: "error" });
});
test("does not keep a file whose content does not match the index yet", async () => {
  const s = setup(); s.text = "stale";
  assert.equal((await s.loader.getSubtitle(id)).text, "stale");
  s.text = "v1";
  assert.equal((await s.loader.getSubtitle(id)).text, "v1");
});
test("ignores index entries that point outside the subtitles folder", async () => {
  const s = setup();
  const loader = createLoader({ baseUrl: "https://host/base/", storage: { get: async () => ({}), set: async () => {}, remove: async () => {} }, now: () => 0,
    fetch: async (url) => { s.requests.push(url); return Response.json({ version: 1, subtitles: { [id]: { file: "https://evil/x", sha256: "0" } } }); } });
  assert.deepEqual(await loader.getSubtitle(id), { status: "none" });
  assert.equal(s.requests.length, 1);
});
