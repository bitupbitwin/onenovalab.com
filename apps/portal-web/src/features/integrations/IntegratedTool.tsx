"use client";
import dynamic from "next/dynamic";
import { integrationDefinitions, type IntegrationSlug } from "./catalog";
const BabyBuddy = dynamic(() => import("./baby-buddy/BabyBuddyTool"), {
  loading: () => <p role="status">正在加载记录工具…</p>,
});
const Spliit = dynamic(() => import("./spliit/SpliitTool"), { loading: () => <p role="status">正在加载分账工具…</p> });
const OmniTools = dynamic(() => import("./omni-tools/OmniToolsTool"), {
  loading: () => <p role="status">正在加载文件工具…</p>,
});
const Excalidraw = dynamic(() => import("./excalidraw/ExcalidrawTool"), {
  ssr: false,
  loading: () => <p role="status">正在加载画布…</p>,
});
const ServiceTool = dynamic(() => import("./ServiceTool"));
export default function IntegratedTool({ slug }: { slug: IntegrationSlug }) {
  if (slug === "baby-buddy") return <BabyBuddy />;
  if (slug === "spliit") return <Spliit />;
  if (slug === "omni-tools") return <OmniTools />;
  if (slug === "excalidraw") return <Excalidraw />;
  if (slug === "squoosh")
    return (
      <div className="grid gap-4">
        <p className="text-muted text-sm">压缩器界面保留原作英文；图片在本机处理。建议在新窗口打开，以获得完整画布。</p>
        <a
          href="/tools-static/squoosh/index.html"
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand underline"
        >
          打开图片压缩器 ↗
        </a>
        <iframe
          title="Squoosh 图片压缩器"
          src="/tools-static/squoosh/index.html"
          className="border-line h-[75dvh] min-h-[520px] w-full rounded-xl border"
          loading="lazy"
          sandbox="allow-scripts allow-same-origin allow-downloads"
        />
      </div>
    );
  if (["markitdown", "auto-editor", "actual-budget", "mealie"].includes(slug))
    return <ServiceTool key={slug} slug={slug as "markitdown" | "auto-editor" | "actual-budget" | "mealie"} />;
  return <p>{integrationDefinitions.find((p) => p.slug === slug)?.displayName}</p>;
}
