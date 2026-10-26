import Link from "next/link";
import { integrationInfo, integrationIsReady } from "./catalog";

export function IntegrationCredit({ slug, showGuide = false }: { slug: string; showGuide?: boolean }) {
  const info = integrationInfo(slug);
  if (!info) return null;
  const source = "https://github.com/" + info.source.repository;
  const ready = slug === "evolution-of-trust" || integrationIsReady(slug as Parameters<typeof integrationIsReady>[0]);
  return (
    <aside className="border-line text-muted mt-6 rounded-xl border p-4 text-sm leading-relaxed">
      <p>
        开源改编 / 接入：
        <a href={source} target="_blank" rel="noopener noreferrer" className="text-brand underline">
          {info.name}
        </a>{" "}
        · {info.source.ref} · {info.license}
      </p>
      <p className="mt-1">
        <a
          href={source + "/tree/" + info.source.commit}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand underline"
        >
          查看所用源码
        </a>{" "}
        ·{" "}
        <a
          href={"/open-source/" + slug + "/NOTICE.txt"}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand underline"
        >
          改动与许可说明
        </a>
      </p>
      {showGuide && slug !== "evolution-of-trust" && (
        <p className="mt-2">
          <Link href={"/tools/" + slug} className="text-brand underline">
            {ready ? "打开工具" : "查看接入状态与使用说明"}
          </Link>
          {!ready && "；当前尚未开放处理，完成服务部署与验证后启用。"}
        </p>
      )}
    </aside>
  );
}
