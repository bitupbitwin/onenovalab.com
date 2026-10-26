import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const origin = process.env.INTEGRATION_SMOKE_ORIGIN || "http://127.0.0.1:4326";
for (const slug of ["markitdown", "auto-editor"]) {
  const result = await fetch(origin + "/tools/service-status?slug=" + slug);
  const state = await result.json();
  assert.equal(state.ready, true, slug + ": " + state.message);
}
const document = new FormData();
document.set("file", new Blob(["<h1>Real proxy test</h1><p>Document body.</p>"], { type: "text/html" }), "sample.html");
let response = await fetch(origin + "/tools/markitdown/process", {
  method: "POST",
  headers: { Origin: origin },
  body: document,
});
assert.equal(response.status, 200, await response.clone().text());
assert.match(await response.text(), /# Real proxy test/);
response = await fetch(origin + "/tools/markitdown/process", {
  method: "POST",
  headers: { Origin: "https://unrelated.invalid" },
  body: new FormData(),
});
assert.equal(response.status, 403);
const bad = new FormData();
bad.set("file", new Blob(["x"]), "sample.exe");
response = await fetch(origin + "/tools/markitdown/process", {
  method: "POST",
  headers: { Origin: origin },
  body: bad,
});
assert.equal(response.status, 415);
if (process.env.INTEGRATION_SMOKE_AUDIO) {
  const audio = new FormData();
  audio.set("file", new Blob([await readFile(process.env.INTEGRATION_SMOKE_AUDIO)]), "silence.wav");
  audio.set("threshold", "-30");
  audio.set("margin", "0.2");
  response = await fetch(origin + "/tools/auto-editor/process", {
    method: "POST",
    headers: { Origin: origin },
    body: audio,
  });
  assert.equal(response.status, 200, await response.clone().text());
  const result = Buffer.from(await response.arrayBuffer());
  assert.equal(result.toString("ascii", 4, 8), "ftyp");
  const mvhd = result.indexOf("mvhd") + 4;
  assert.equal(result[mvhd], 0);
  const duration = result.readUInt32BE(mvhd + 16) / result.readUInt32BE(mvhd + 12);
  assert.ok(duration > 1.9 && duration < 2.8, "Silence should shorten the 3-second audio: " + duration);
  console.log("Auto-Editor real upload -> MP4 proxy: PASS (" + duration + "s)");
}
if (process.env.INTEGRATION_SMOKE_VIDEO) {
  const input = await readFile(process.env.INTEGRATION_SMOKE_VIDEO);
  const video = new FormData();
  video.set("file", new Blob([input]), "sample.mp4");
  video.set("threshold", "-30");
  video.set("margin", "0.2");
  response = await fetch(origin + "/tools/auto-editor/process", {
    method: "POST",
    headers: { Origin: origin },
    body: video,
    signal: AbortSignal.timeout(150000),
  });
  assert.equal(response.status, 200, await response.clone().text());
  const result = Buffer.from(await response.arrayBuffer());
  assert.equal(result.toString("ascii", 4, 8), "ftyp");
  assert.ok(result.includes(Buffer.from("vide")), "Rendered output must contain a video track");
  const duration = (buffer) => {
    const i = buffer.indexOf("mvhd") + 4;
    assert.equal(buffer[i], 0);
    return buffer.readUInt32BE(i + 16) / buffer.readUInt32BE(i + 12);
  };
  assert.ok(duration(result) < duration(input), "The sample video must become shorter");
  console.log("Auto-Editor real MP4 video proxy: PASS (" + duration(input) + "s -> " + duration(result) + "s)");
}
for (const slug of ["actual-budget", "mealie"]) {
  const state = await (await fetch(origin + "/tools/service-status?slug=" + slug)).json();
  assert.equal(state.ready, false, "Unconfigured service must remain unavailable");
  const launch = await fetch(origin + "/tools/" + slug + "/launch", { redirect: "manual" });
  assert.equal(launch.status, 503);
}
console.log("Worker HTTP proxy, format restriction, origin protection, and unconfigured standalone services: PASS");
