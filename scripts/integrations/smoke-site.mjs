import assert from "node:assert/strict";
const base = process.env.INTEGRATION_SMOKE_ORIGIN || "http://127.0.0.1:4327";
const slugs = [
  "baby-buddy",
  "markitdown",
  "squoosh",
  "auto-editor",
  "excalidraw",
  "omni-tools",
  "spliit",
  "actual-budget",
  "mealie",
  "it-tools",
  "anki",
];
for (const slug of slugs) {
  for (const path of [
    "/tools/" + slug,
    "/products/" + slug,
    "/open-source/" + slug + "/NOTICE.txt",
    "/open-source/" + slug + "/LICENSE.txt",
  ]) {
    const r = await fetch(base + path);
    assert.equal(r.status, 200, path);
    assert.ok((await r.text()).length > 30, path);
  }
}
for (const path of [
  "/tools-static/local-tools.css",
  "/tools-static/mealie/recipes.js",
  "/tools-static/mealie/menu.css",
  ...["it-tools", "anki", "mealie"].flatMap((slug) =>
    ["index.html", "app.js", "model.js"].map((file) => "/tools-static/" + slug + "/" + file),
  ),
  "/learn/evolution-of-trust",
  "/learn-modules/evolution-of-trust/index.html",
  "/open-source/evolution-of-trust/NOTICE.txt",
])
  assert.equal((await fetch(base + path)).status, 200, path);
const words = await fetch(base + "/learn-modules/evolution-of-trust/words.html");
assert.equal(words.headers.get("access-control-allow-origin"), "*");
for (const path of ["/tools/not-selected", "/tools/not-selected/launch", "/tools/service-status?slug=not-selected"])
  assert.equal((await fetch(base + path)).status, 404, path);
const squoosh = await fetch(base + "/tools-static/squoosh/editor", { redirect: "manual" });
assert.equal(squoosh.status, 307);
assert.ok(squoosh.headers.get("location").endsWith("/tools-static/squoosh/index.html"));
if (process.env.INTEGRATION_EXPECT_DISABLED === "true") {
  const products = await (await fetch(base + "/products")).text();
  assert.ok(products.includes('href="/tools/mealie"'), "Local menu must be available without a server");
  for (const slug of ["markitdown", "auto-editor", "actual-budget"])
    assert.ok(!products.includes(`href="/tools/${slug}"`), slug + " must not advertise a live action");
}
console.log(
  `${slugs.length} product/tool/notice groups, static apps, Chinese Learn assets, sandbox CORS, unknown-route 404, Squoosh redirect and availability gates: PASS`,
);
