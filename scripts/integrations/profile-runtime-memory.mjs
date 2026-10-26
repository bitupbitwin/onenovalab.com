// Local preview instrumentation only. Never imported by the production application.
// Usage: node --max-old-space-size=256 --import ./scripts/integrations/profile-runtime-memory.mjs <standalone server.js>
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
const output = resolve(import.meta.dirname, "../../.cache/integration-qa/runtime-memory.json");
mkdirSync(dirname(output), { recursive: true });
let count = 0,
  peakRss = 0,
  peakHeap = 0;
const start = Date.now();
function sample() {
  const m = process.memoryUsage();
  count++;
  peakRss = Math.max(peakRss, m.rss);
  peakHeap = Math.max(peakHeap, m.heapUsed);
  const mb = (n) => Math.round((n / 1024 / 1024) * 10) / 10;
  writeFileSync(
    output,
    JSON.stringify(
      {
        environment: "Local Windows Node process; not a container or production measurement",
        elapsedSeconds: Math.round((Date.now() - start) / 1000),
        samples: count,
        peakRssMiB: mb(peakRss),
        peakHeapUsedMiB: mb(peakHeap),
        currentRssMiB: mb(m.rss),
        currentHeapUsedMiB: mb(m.heapUsed),
      },
      null,
      2,
    ) + "\n",
  );
}
sample();
setInterval(sample, 1000).unref();
process.once("exit", sample);
