import { readFile, writeFile, mkdir, cp } from "node:fs/promises";
import { resolve, join } from "node:path";
const root = resolve(import.meta.dirname, "../..");
const pub = join(root, "apps/portal-web/public");
const lock = JSON.parse(await readFile(join(root, "integrations/upstreams.lock.json"), "utf8"));
const changes = {
  "baby-buddy":
    "BSD-2-Clause. Adapted event validation and daily summaries from core/models.py. OneNova React UI, local JSON storage, Beijing calendar-day summaries. Feeding, sleep and diaper only; not the full Django application. No upstream logos or product endorsement.",
  markitdown:
    "MIT. Runs the pinned Python package in a bounded private worker. Added file-type/size restrictions, process timeout and temporary-file cleanup. No plugins, AI, URL imports or OCR. Runtime dependency licenses remain in the installed Python packages.",
  squoosh:
    "Apache-2.0, plus codec licenses in codec-licenses/. Built from pinned source. Removed Google Analytics, rewrote static paths/history for /tools-static/squoosh/. Disabled upstream service worker and OS share target; no offline/PWA promise or deletion of other site caches. Original app and codec attribution retained.",
  "auto-editor":
    "Unlicense for Auto-Editor source. Uses the official pinned executable, SHA-256 checked during installation. OneNova adds a bounded upload wrapper; no arbitrary CLI arguments. The executable includes third-party media libraries with their own licenses: see THIRD-PARTY.txt. This is not a relicensing of those libraries.",
  excalidraw:
    "MIT for the editor, separate font licenses in fonts/. Embedded official npm component 0.18.1, Chinese UI, self-hosted unmodified fonts, local-only scene persistence. No collaboration or cloud saving. Font metadata/copyright records are preserved alongside the font license texts.",
  "omni-tools":
    "MIT. Adapted PDF merge/extract/image-to-PDF and JSON/CSV conversion concepts and code from src/pages/tools/. Uses pdf-lib 1.17.1 (MIT). Added input limits and strict page ranges. Only the listed local tools are included; no background removal, OCR or FFmpeg packages.",
  spliit:
    "MIT. Adapted expense allocation and settlements from src/lib/balances.ts. Hamilton rounding and rotating remainder allocation preserved; integer cents throughout. OneNova local-only UI/JSON storage, equal or weighted shares. No PostgreSQL, public sharing links or upstream hosted service.",
  "actual-budget":
    "MIT. Standalone official image ghcr.io/actualbudget/actual:26.10.0. OneNova provides an optional Compose profile, validated launch URL and catalog/status page. No source modifications, shared login or bank sync configuration. Not enabled until independently deployed and checked.",
  mealie:
    `AGPL-3.0. OneNova Lab browser adaptation, 2026-12-12. Recipe portions and shopping item fields adapted from mealie/schema/recipe/recipe.py and mealie/schema/household/group_shopping_list.py. Original Chinese UI, sample recipes, weekly planning, quantity aggregation and local backups. No server, registration, telemetry, remote storage or sync. The optional official service is separate and not required.

Complete editable source (no build step or external dependencies):
/tools-static/mealie/index.html
/tools-static/mealie/app.js
/tools-static/mealie/model.js
/tools-static/mealie/recipes.js
/tools-static/mealie/menu.css
/tools-static/local-tools.css
Download from the footer, preserve the directory layout and serve the parent folder over HTTPS or localhost. License: /open-source/mealie/LICENSE.txt. Offered without warranty.`,
  "evolution-of-trust":
    "Main work/source by Nicky Case: CC0. Chinese translation by 吴桐 and 唐鳳 from dccxi/trust-zh-CN (pinned below): CC0. Background music by Komiku: CC0, as credited by upstream. OneNova uses system fonts and synthesized WAV sound effects instead of distributing original noncommercial/unclear-license sound effects or Futura. Third-party engine license headers remain in js/lib/. The English notes/credits are retained. No account/progress sync.",
};
for (const [slug, description] of Object.entries(changes)) {
  const p = lock.projects.find((p) => p.slug === slug);
  const target = join(pub, "open-source", slug);
  await mkdir(target, { recursive: true });
  const source = `https://github.com/${p.repository}/tree/${p.commit}`;
  await writeFile(
    join(target, "NOTICE.txt"),
    `OneNova open-source integration · ${slug === "mealie" ? "2026-12-12" : "2026-10-26"}\n\n${p.repository}\nVersion/ref: ${p.ref}\nCommit: ${p.commit}\nCorresponding upstream source: ${source}\n\n${description}\n\nLocal integration sources and reproducible scripts: integrations/, scripts/integrations/, services/tool-worker/, apps/portal-web/src/features/integrations/ in this website repository.\nIntegration changes are offered under the upstream code license for the respective adapted module.\nThis integration is not an official upstream release or endorsement.\n`,
  );
  const local = join(root, "integrations/licenses", slug + ".txt");
  const cached = join(root, ".cache/upstreams", slug, "LICENSE");
  await cp(
    ["baby-buddy", "squoosh", "spliit", "omni-tools", "evolution-of-trust"].includes(slug) ? cached : local,
    join(target, "LICENSE.txt"),
  );
}
const ex = join(pub, "open-source/excalidraw");
await cp(join(root, "integrations/licenses/fonts"), join(ex, "fonts"), { recursive: true });
const metadata = JSON.parse(await readFile(join(root, "integrations/licenses/excalidraw-font-metadata.json"), "utf8"));
await writeFile(join(ex, "fonts/EMBEDDED-METADATA.json"), JSON.stringify(metadata, null, 2) + "\n");
await writeFile(join(ex, "fonts/Virgil.txt"), Object.values(metadata.Virgil).flat().join("\n\n") + "\n");
// Xiaolai's embedded notice refers to OFL 1.1; include the complete OFL text too.
await cp(join(ex, "fonts/Lilita.txt"), join(ex, "fonts/OFL-1.1.txt"));
await cp(join(ex, "fonts"), join(pub, "tools-static/excalidraw/font-licenses"), { recursive: true });
await cp(
  join(root, "apps/portal-web/node_modules/pdf-lib/LICENSE.md"),
  join(pub, "open-source/omni-tools/PDF-LIB-LICENSE.txt"),
);
await cp(join(pub, "tools-static/squoosh/codec-licenses"), join(pub, "open-source/squoosh/codec-licenses"), {
  recursive: true,
});
await cp(
  join(root, "integrations/trust-zh-cn/LICENSE"),
  join(pub, "open-source/evolution-of-trust/TRANSLATION-LICENSE.txt"),
);
const translation = lock.projects.find((p) => p.slug === "trust-zh-cn");
await writeFile(
  join(pub, "open-source/evolution-of-trust/TRANSLATION-SOURCE.txt"),
  `https://github.com/${translation.repository}/tree/${translation.commit}\n`,
);
console.log("Prepared notices for " + Object.keys(changes).length + " integrations.");
await cp(
  join(root, "integrations/licenses/auto-editor-third-party.txt"),
  join(pub, "open-source/auto-editor/THIRD-PARTY.txt"),
);
await cp(join(root, ".cache/upstreams/auto-editor/ae.nimble"), join(pub, "open-source/auto-editor/BUILD-RECIPE.txt"));
