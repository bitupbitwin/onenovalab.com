import { readFile, writeFile, mkdir, cp, readdir, rm } from "node:fs/promises";
import { resolve, join, relative } from "node:path";
import { spawnSync } from "node:child_process";
const root = resolve(import.meta.dirname, "../..");
const upstream = join(root, ".cache/upstreams");
const pub = join(root, "apps/portal-web/public");
const mode = process.argv[2] || "all";
async function edit(path, transform) {
  const original = await readFile(path, "utf8");
  const next = transform(original);
  if (next !== original) await writeFile(path, next);
}
async function walk(dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...(await walk(path)));
    else result.push(path);
  }
  return result;
}
function tone(frequency = 500) {
  const length = 2205,
    buffer = Buffer.alloc(44 + length * 2);
  buffer.write("RIFF");
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(22050, 24);
  buffer.writeUInt32LE(44100, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(length * 2, 40);
  for (let i = 0; i < length; i++)
    buffer.writeInt16LE(
      Math.round(3000 * (1 - i / length) * Math.sin((2 * Math.PI * frequency * i) / 22050)),
      44 + i * 2,
    );
  return buffer;
}
if (mode === "all" || mode === "squoosh") {
  const src = join(upstream, "squoosh");
  await edit(join(src, "src/client/initial-app/index.tsx"), (s) =>
    s.includes("// Analytics")
      ? s.slice(0, s.indexOf("// Analytics")) +
        "// OneNova: telemetry removed. Calls elsewhere intentionally resolve to a local no-op.\nwindow.ga = (() => undefined) as any;\n"
      : s,
  );
  await edit(join(src, "lib/entry-data-plugin.js"), (s) =>
    s.replace(
      "return fileName.replace(/^static\\//, '/');",
      "return fileName.replace(/^static\\//, '/tools-static/squoosh/');",
    ),
  );
  await edit(join(src, "src/static-build/pages/index/index.tsx"), (s) =>
    s.replace('href="/manifest.json"', 'href="/tools-static/squoosh/manifest.json"'),
  );
  await edit(join(src, "src/client/initial-app/App/index.tsx"), (s) =>
    s
      .replace("const ROUTE_EDITOR = '/editor';", "const ROUTE_EDITOR = '/tools-static/squoosh/editor';")
      .replace(
        "history.replaceState('', '', '/');",
        "history.replaceState('', '', '/tools-static/squoosh/index.html');",
      )
      .replace("new URL(location.href).searchParams.has(\n      'share-target',\n    )", "false"),
  );
  // A sub-application must not delete the main site's CacheStorage or register
  // a root-oriented worker. This integration promises local processing, not PWA/offline installation.
  const marker = JSON.parse(await readFile(join(src, ".onenova-source.json"), "utf8"));
  const bridge = spawnSync(
    "tar",
    ["-xOf", join(upstream, "squoosh.tar.gz"), `squoosh-${marker.commit}/src/client/lazy-app/sw-bridge/index.ts`],
    { encoding: "utf8" },
  );
  if (bridge.status !== 0) throw Error("Cannot restore original Squoosh bridge");
  await writeFile(
    join(src, "src/client/lazy-app/sw-bridge/index.ts"),
    bridge.stdout
      .replace(
        "export async function offliner(showSnack: SnackBarElement['showSnackbar']) {",
        "export async function offliner(showSnack: SnackBarElement['showSnackbar']) {\n  if (document.documentElement.dataset.allowOffline !== 'true') return;",
      )
      .replace(
        "export async function mainAppLoaded() {",
        "export async function mainAppLoaded() {\n  if (document.documentElement.dataset.allowOffline !== 'true') return;",
      ),
  );
  await edit(join(src, "src/sw/index.ts"), (s) =>
    s
      .replace(
        "const versionedCache = 'static-' + VERSION;",
        "const versionedCache = 'onenova-squoosh-static-' + VERSION;",
      )
      .replace("const dynamicCache = 'dynamic';", "const dynamicCache = 'onenova-squoosh-dynamic';")
      .replace(
        "if (!expectedCaches.includes(cacheName))",
        "if (cacheName.startsWith('onenova-squoosh-') && !expectedCaches.includes(cacheName))",
      ),
  );
  const result = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "build"], {
    cwd: src,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) throw Error("Squoosh build failed");
  const target = join(pub, "tools-static/squoosh");
  if (resolve(target) !== resolve(root, "apps/portal-web/public/tools-static/squoosh"))
    throw Error("Unexpected generated output path");
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  await cp(join(src, "build"), target, { recursive: true });
  for (const file of await walk(target)) {
    if (/\.(js|html|json)$/.test(file)) {
      await edit(file, (s) =>
        s
          .replaceAll('"/c/', '"/tools-static/squoosh/c/')
          .replaceAll('"/manifest.json"', '"/tools-static/squoosh/manifest.json"')
          .replaceAll('"start_url":"/', '"start_url":"/tools-static/squoosh/')
          .replaceAll('"action":"/', '"action":"/tools-static/squoosh/'),
      );
    }
  }
  await cp(join(src, "LICENSE"), join(target, "LICENSE"));
  const codecNotices = join(target, "codec-licenses");
  await mkdir(codecNotices, { recursive: true });
  for (const file of await walk(join(src, "codecs")))
    if (/LICENSE/i.test(file) && !file.includes("node_modules"))
      await cp(file, join(codecNotices, relative(join(src, "codecs"), file).replaceAll(/[\\/]/g, "-")));
  console.log("Squoosh static build prepared");
}
if (mode === "all" || mode === "trust") {
  const src = join(upstream, "evolution-of-trust"),
    target = join(pub, "learn-modules/evolution-of-trust");
  await mkdir(target, { recursive: true });
  for (const dir of ["js", "css", "assets", "notes", "peeps", "social"])
    await cp(join(src, dir), join(target, dir), {
      recursive: true,
      filter: (path) => !path.endsWith(".ttf") && !path.includes(join("assets", "sounds")),
    });
  for (const file of ["index.html", "LICENSE", "README.md", "favicon.png"])
    await cp(join(src, file), join(target, file));
  await cp(join(root, "integrations/trust-zh-cn/words.html"), join(target, "words.html"));
  await edit(join(target, "words.html"), (s) => s.replaceAll("\u0008", ""));
  await cp(join(root, "integrations/trust-zh-cn/LICENSE"), join(target, "TRANSLATION-LICENSE"));
  for (const file of ["responsive.js", "responsive.css"])
    await cp(join(root, "integrations/trust-zh-cn", file), join(target, file));
  await edit(join(target, "css/slides.css"), (s) =>
    s
      .replace(/@font-face\s*\{[^}]*\}/g, "")
      .replaceAll("'FuturaHandwritten'", "system-ui, 'Microsoft YaHei', sans-serif"),
  );
  const soundDir = join(target, "assets/sounds");
  await mkdir(soundDir, { recursive: true });
  await cp(join(src, "assets/sounds/bg_music.mp3"), join(soundDir, "bg_music.mp3"));
  const generated = new Set();
  for (const file of await walk(join(target, "js"))) {
    if (!file.endsWith(".js")) continue;
    await edit(file, (s) =>
      s
        .replace(/assets\/sounds\/([a-z0-9_]+)\.mp3/g, (match, name) => {
          if (name === "bg_music") return match;
          generated.add(name);
          return "assets/sounds/" + name + ".wav";
        })
        .replaceAll('src.slice(-4)==".mp3"', "/\\.(mp3|wav)$/.test(src)")
        .replaceAll("FuturaHandwritten", "sans-serif"),
    );
  }
  let index = 0;
  for (const name of generated) await writeFile(join(soundDir, name + ".wav"), tone(300 + index++ * 65));
  // URL-based same-origin detection is wrong inside an opaque-origin sandbox.
  // Explicit anonymous CORS avoids tainted WebGL textures without giving the game site access.
  await edit(join(target, "js/core/Loader.js"), (s) =>
    s.replace("loader.add(key, src);", "loader.add(key, src, { crossOrigin: 'anonymous' });"),
  );
  await edit(join(target, "index.html"), (s) =>
    s
      .replace("<html>", '<html lang="zh-CN">')
      .replace("</head>", '<link rel="stylesheet" href="responsive.css"></head>')
      .replace("</body>", '<script src="responsive.js"></script></body>')
      .replace("<title>The Evolution of Trust</title>", "<title>信任的进化 · 非官方中文收录</title>")
      .replace('id="preloader">loading...', 'id="preloader">正在加载…')
      .replace('id="sound_on">ON', 'id="sound_on">开')
      .replace('id="sound_off">OFF', 'id="sound_off">关'),
  );
  await writeFile(
    join(target, "ONENOVA-NOTICE.txt"),
    "原作 Nicky Case，代码与主作品 CC0；中文翻译 dccxi/trust-zh-CN，吴桐、唐鳳，CC0。\nOneNova 改动：中文正文、系统字体；保留 Komiku 的 CC0 背景音乐，全部音效改为本脚本合成的 WAV，不分发原非商用/不明许可音效或 Futura 字体。\n原作与翻译的完整许可和致谢随目录保留。\n",
  );
  console.log("Trust Chinese static build prepared; " + generated.size + " effects synthesized");
}
if (mode === "all" || mode === "fonts") {
  const src = join(root, "apps/portal-web/node_modules/@excalidraw/excalidraw/dist/prod/fonts");
  const target = join(pub, "tools-static/excalidraw/fonts");
  await mkdir(target, { recursive: true });
  await cp(src, target, { recursive: true });
  console.log("Excalidraw fonts prepared");
}
const locks = JSON.parse(await readFile(join(root, "integrations/upstreams.lock.json"), "utf8"));
for (const project of locks.projects) {
  try {
    const marker = JSON.parse(await readFile(join(upstream, project.slug, ".onenova-source.json"), "utf8"));
    project.archiveSha256 = marker.archiveSha256;
  } catch {}
}
await writeFile(join(root, "integrations/upstreams.lock.json"), JSON.stringify(locks, null, 2) + "\n");
