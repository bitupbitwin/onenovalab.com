import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import { resolve, join } from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
const root = resolve(import.meta.dirname, "../..");
const pins = JSON.parse(await readFile(join(root, "integrations/upstreams.lock.json"), "utf8"));
const wanted = process.argv.slice(2);
for (const item of pins.projects.filter((p) => !wanted.length || wanted.includes(p.slug))) {
  const dir = join(root, ".cache", "upstreams", item.slug);
  const marker = join(dir, ".onenova-source.json");
  try {
    const old = JSON.parse(await readFile(marker, "utf8"));
    if (old.commit === item.commit) {
      console.log(item.slug + ": cached");
      continue;
    }
    throw Error("Existing source differs: " + dir);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  await mkdir(dir, { recursive: true });
  const url = "https://codeload.github.com/" + item.repository + "/tar.gz/" + item.commit;
  const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
  if (!response.ok) throw Error(item.slug + ": HTTP " + response.status);
  const buffer = Buffer.from(await response.arrayBuffer());
  const digest = createHash("sha256").update(buffer).digest("hex");
  if (item.archiveSha256 && digest !== item.archiveSha256) throw Error("SHA256 mismatch: " + item.slug);
  const archive = join(root, ".cache", "upstreams", item.slug + ".tar.gz");
  await writeFile(archive, buffer);
  const listing = spawnSync("tar", ["-tzf", archive], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  if (listing.status !== 0) throw Error(listing.stderr);
  if (listing.stdout.split(/\r?\n/).some((p) => p.startsWith("/") || p.split("/").includes("..")))
    throw Error("Unsafe archive path");
  const extraction = spawnSync("tar", ["-xzf", archive, "--strip-components=1", "-C", dir], { encoding: "utf8" });
  if (extraction.status !== 0) throw Error(extraction.stderr);
  await writeFile(marker, JSON.stringify({ ...item, archiveSha256: digest }, null, 2) + "\n");
  console.log(item.slug + ": " + buffer.length + " bytes sha256:" + digest);
}
