import { test } from "node:test";
import assert from "node:assert/strict";
import "../extension/src/core.js";
const { parseSrt, findCue, getVideoId } = globalThis.ScSubtitles;

test("parses cues with BOM, CRLF, multiple lines and Turkish text", () => {
  const cues = parseSrt("\ufeff1\r\n00:00:01,500 --> 00:00:03,000\r\nİlk satır\r\nğüşöç\r\n\r\n2\r\n01:00:00.000 --> 01:00:01.250\r\nSon\r\n");
  assert.deepEqual(cues, [{ start: 1.5, end: 3, text: "İlk satır\nğüşöç" }, { start: 3600, end: 3601.25, text: "Son" }]);
});
test("skips malformed cues and keeps the rest", () => {
  const cues = parseSrt("1\nnot a time\nx\n\n2\n00:00:05,000 --> 00:00:04,000\nbackwards\n\n3\n00:00:06,000 --> 00:00:07,000\nok\n\n4\n00:00:08,000 --> 00:00:09,000\n\n");
  assert.deepEqual(cues.map((cue) => cue.text), ["ok"]);
});
test("removes formatting tags but keeps ordinary angle brackets", () => {
  const [cue] = parseSrt("1\n00:00:01,000 --> 00:00:02,000\n{\\an8}<i>a</i> <b>b</b> <font color=\"red\">c</font> 3 < 5\n");
  assert.equal(cue.text, "a b c 3 < 5");
});
test("returns no cues for empty or non-text input", () => {
  assert.deepEqual(parseSrt(""), []);
  assert.deepEqual(parseSrt(undefined), []);
});
test("finds the active cue at boundaries, gaps and overlaps", () => {
  const cues = [{ start: 1, end: 2, text: "a" }, { start: 3, end: 9, text: "b" }, { start: 4, end: 5, text: "c" }];
  assert.equal(findCue(cues, 0.9), null);
  assert.equal(findCue(cues, 1).text, "a");
  assert.equal(findCue(cues, 2), null);
  assert.equal(findCue(cues, 4.5).text, "c");
  assert.equal(findCue(cues, 6).text, "b");
  assert.equal(findCue([], 1), null);
});
test("reads the video id only from watch and live pages", () => {
  assert.equal(getVideoId("https://www.youtube.com/watch?v=m_tukTfU-pk&t=30s"), "m_tukTfU-pk");
  assert.equal(getVideoId("https://www.youtube.com/watch?list=x&v=m_tukTfU-pk"), "m_tukTfU-pk");
  assert.equal(getVideoId("https://www.youtube.com/live/m_tukTfU-pk?si=1"), "m_tukTfU-pk");
  for (const url of ["https://www.youtube.com/", "https://www.youtube.com/shorts/m_tukTfU-pk", "https://www.youtube.com/watch?v=../../evil1", "https://example.com/watch?v=m_tukTfU-pk", "nonsense"])
    assert.equal(getVideoId(url), null, url);
});
