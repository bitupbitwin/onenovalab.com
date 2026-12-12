import { readFile, readdir, writeFile } from "node:fs/promises";
import { resolve, join, relative } from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const root = resolve(import.meta.dirname, "../.."),
  pub = join(root, "apps/portal-web/public");
const folders = [
  "tools-static/squoosh",
  "tools-static/excalidraw",
  "tools-static/anki",
  "tools-static/mealie",
  "tools-static/it-tools",
  "learn-modules/evolution-of-trust",
  "open-source",
];
const manifest = {};
async function walk(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) await walk(path);
    else {
      await record(path);
    }
  }
}
async function record(path) {
  const bytes = await readFile(path);
  manifest[relative(pub, path).replaceAll("\\", "/")] = {
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}
for (const folder of folders) await walk(join(pub, folder));
await record(join(pub, "tools-static/local-tools.css"));
for (const slug of ["it-tools", "anki", "mealie"]) {
  const entry = await readFile(join(pub, "tools-static", slug, "index.html"), "utf8");
  const extras = slug === "mealie" ? ["recipes.js", "menu.css"] : [];
  for (const file of ["index.html", "app.js", "model.js", "../local-tools.css", ...extras]) {
    assert.ok(manifest[join("tools-static", slug, file).replaceAll("\\", "/")], "Missing file: " + file);
    assert.ok(entry.includes(`download href="${file}"`), "Missing source download: " + slug + "/" + file);
  }
}
const lock = JSON.parse(await readFile(join(root, "integrations/upstreams.lock.json"), "utf8"));
for (const p of lock.projects.filter((p) => p.slug !== "trust-zh-cn")) {
  const notice = await readFile(join(pub, "open-source", p.slug, "NOTICE.txt"), "utf8");
  assert.ok(notice.includes(p.commit), "Notice commit mismatch: " + p.slug);
  assert.ok(manifest[`open-source/${p.slug}/LICENSE.txt`], "Missing license: " + p.slug);
}
const trust = await readFile(join(pub, "learn-modules/evolution-of-trust/index.html"), "utf8");
for (const match of trust.matchAll(/<script[^>]+src="([^"?]+)[^"]*"/g))
  assert.ok(manifest["learn-modules/evolution-of-trust/" + match[1]], "Missing game script: " + match[1]);
const loader = await readFile(join(pub, "learn-modules/evolution-of-trust/js/core/Loader.js"), "utf8");
assert.ok(loader.includes("crossOrigin: 'anonymous'"), "Sandbox WebGL CORS adaptation missing");
assert.ok(
  !Object.keys(manifest).some((p) => p.startsWith("learn-modules/evolution-of-trust/") && p.endsWith(".ttf")),
  "Unreviewed original game font",
);
const music = Object.keys(manifest).filter(
  (p) => p.startsWith("learn-modules/evolution-of-trust/assets/sounds/") && p.endsWith(".mp3"),
);
assert.deepEqual(music, ["learn-modules/evolution-of-trust/assets/sounds/bg_music.mp3"]);
const squoosh = await readFile(join(pub, "tools-static/squoosh/index.html"), "utf8");
assert.ok(!/google-analytics\.com|googletagmanager\.com/.test(squoosh), "Squoosh analytics must remain removed");
assert.ok(squoosh.includes("/tools-static/squoosh/"), "Squoosh base path missing");
const ordered = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b, "en")));
const target = join(root, "integrations/static-assets.manifest.json");
if (process.argv.includes("--write")) await writeFile(target, JSON.stringify(ordered, null, 2) + "\n");
else
  assert.deepEqual(
    ordered,
    JSON.parse(await readFile(target, "utf8")),
    "Static assets differ; review and regenerate manifest",
  );
console.log(
  `${Object.keys(ordered).length} static/notice files, ${Object.values(ordered).reduce((n, x) => n + x.bytes, 0)} bytes: verified.`,
);
