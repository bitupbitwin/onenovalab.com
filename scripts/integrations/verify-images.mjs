// Read-only, anonymous registry lookup. Never reads the user's Docker credentials.
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const images = [
  {
    image: "ghcr.io/actualbudget/actual:26.10.0",
    host: "ghcr.io",
    repo: "actualbudget/actual",
    tag: "26.10.0",
    auth: "https://ghcr.io/token?service=ghcr.io&scope=repository:actualbudget/actual:pull",
  },
  {
    image: "ghcr.io/mealie-recipes/mealie:v3.29.0",
    host: "ghcr.io",
    repo: "mealie-recipes/mealie",
    tag: "v3.29.0",
    auth: "https://ghcr.io/token?service=ghcr.io&scope=repository:mealie-recipes/mealie:pull",
  },
  {
    image: "python:3.11.17-slim-trixie",
    host: "registry-1.docker.io",
    repo: "library/python",
    tag: "3.11.17-slim-trixie",
    auth: "https://auth.docker.io/token?service=registry.docker.io&scope=repository:library/python:pull",
  },
];
const results = [];
for (const p of images) {
  const auth = await fetch(p.auth, { signal: AbortSignal.timeout(30000) });
  if (!auth.ok) throw Error(p.image + ": anonymous token lookup HTTP " + auth.status);
  const token = await auth.json();
  const response = await fetch(`https://${p.host}/v2/${p.repo}/manifests/${p.tag}`, {
    signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: "Bearer " + (token.token || token.access_token),
      Accept:
        "application/vnd.oci.image.index.v1+json,application/vnd.docker.distribution.manifest.list.v2+json,application/vnd.oci.image.manifest.v1+json,application/vnd.docker.distribution.manifest.v2+json",
    },
  });
  if (!response.ok) throw Error(p.image + ": manifest HTTP " + response.status);
  const data = await response.json();
  const digest = response.headers.get("docker-content-digest");
  if (!/^sha256:[a-f0-9]{64}$/.test(digest || "")) throw Error("Missing content digest");
  const amd64 = data.manifests?.find((p) => p.platform?.os === "linux" && p.platform.architecture === "amd64")?.digest;
  const record = { image: p.image, digest, ...(amd64 ? { linuxAmd64: amd64 } : {}) };
  results.push(record);
  console.log(JSON.stringify(record));
}
if (process.argv.includes("--write"))
  await writeFile(
    resolve(import.meta.dirname, "../../integrations/images.lock.json"),
    JSON.stringify({ checkedOn: "2026-10-26", images: results }, null, 2) + "\n",
  );
