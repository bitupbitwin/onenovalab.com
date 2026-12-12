"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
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

// These self-contained documents ship as readable source. Keep the portal
// scroll and theme consistent without passing user input through the parent.
function LocalToolFrame({ slug }: { slug: "it-tools" | "anki" | "mealie" }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const element = frame.current!;
    const root = document.documentElement;
    const syncTheme = () => {
      // During client navigation the new frame can exist before its document root.
      const frameRoot = element.contentDocument?.documentElement;
      if (frameRoot) frameRoot.dataset.theme = root.dataset.theme ?? "";
    };
    const theme = new MutationObserver(syncTheme);
    theme.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    const size = new ResizeObserver(([entry]) => {
      if (entry) element.style.height = Math.ceil(entry.target.getBoundingClientRect().height) + "px";
    });
    function attach() {
      size.disconnect();
      const body = element.contentDocument?.body;
      if (body) size.observe(body);
      syncTheme();
    }
    element.addEventListener("load", attach);
    attach();
    return () => {
      element.removeEventListener("load", attach);
      size.disconnect();
      theme.disconnect();
    };
  }, []);
  return (
    <iframe
      ref={frame}
      src={`/tools-static/${slug}/index.html`}
      title={integrationDefinitions.find((p) => p.slug === slug)?.displayName}
      className="block h-[480px] w-full border-0"
    />
  );
}
export default function IntegratedTool({ slug }: { slug: IntegrationSlug }) {
  if (slug === "mealie")
    return (
      <>
        <LocalToolFrame slug="mealie" />
        {process.env.NEXT_PUBLIC_MEALIE_READY === "true" && (
          <details className="mt-6">
            <summary className="mb-4 cursor-pointer">另行访问独立版 Mealie（单独账号，不同步本机菜单）</summary>
            <ServiceTool slug="mealie" />
          </details>
        )}
      </>
    );
  if (slug === "anki" || slug === "it-tools") return <LocalToolFrame key={slug} slug={slug} />;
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
  if (slug === "markitdown" || slug === "auto-editor" || slug === "actual-budget")
    return <ServiceTool key={slug} slug={slug} />;
  return <p>{integrationDefinitions.find((p) => p.slug === slug)?.displayName}</p>;
}
