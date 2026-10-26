"use client";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/features/shared/Button";
import { Field, inputClass, ToolPanel } from "./ToolPanel";
import { downloadFile } from "./local-document";

type Slug = "markitdown" | "auto-editor" | "actual-budget" | "mealie";
export default function ServiceTool({ slug }: { slug: Slug }) {
  const [status, setStatus] = useState<{ ready: boolean; message: string }>({ ready: false, message: "正在检查服务…" });
  const [file, setFile] = useState<File>(),
    [threshold, setThreshold] = useState("-30"),
    [margin, setMargin] = useState("0.2"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [output, setOutput] = useState("");
  const check = useCallback(async () => {
    try {
      const r = await fetch("/tools/service-status?slug=" + slug, { cache: "no-store" });
      if (!r.ok) throw Error();
      setStatus(await r.json());
    } catch {
      setStatus({ ready: false, message: "暂时无法检查服务，请稍后重试。" });
    }
  }, [slug]);
  useEffect(() => {
    void check();
  }, [check]);
  const external = slug === "actual-budget" || slug === "mealie";
  async function process() {
    if (!file) return;
    setBusy(true);
    setError("");
    setOutput("");
    try {
      if (file.size > (slug === "markitdown" ? 1500000 : 20000000))
        throw Error(slug === "markitdown" ? "文档不能超过 1.5 MB。" : "视频或音频不能超过 20 MB。");
      const form = new FormData();
      form.set("file", file);
      form.set("threshold", threshold);
      form.set("margin", margin);
      const response = await fetch("/tools/" + slug + "/process", {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(170000),
      });
      if (!response.ok) {
        const data = await response.json();
        throw Error(data.message || "文件处理失败。");
      }
      const blob = await response.blob();
      if (slug === "markitdown") setOutput(await blob.text());
      else {
        downloadFile(blob, "edited.mp4", "video/mp4");
        setOutput("已生成去静音视频，请查看浏览器下载。");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "处理失败，请稍后重试。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-5">
      <ToolPanel title="服务状态">
        <p role="status">{status.message}</p>
        <div className="mt-3">
          <Button size="sm" disabled={busy} onClick={check}>
            重新检查
          </Button>
        </div>
        {!status.ready && (
          <p className="text-muted mt-3 text-sm">
            {external
              ? "此工具需要独立服务，部署完成后才会开放使用；不会共用本站站长账号。"
              : "上传入口当前关闭，接通转换服务后才可以选择文件。"}
          </p>
        )}
      </ToolPanel>
      {external ? (
        <ToolPanel title={slug === "actual-budget" ? "家庭预算与信封记账" : "一周菜单与购物清单"}>
          <p className="text-muted">
            {slug === "actual-budget"
              ? "使用完整的 Actual Budget，管理账户、分类与每月预算。首次使用需在独立服务中创建预算并设置自己的密码。"
              : "使用完整的 Mealie，收藏食谱、安排一周菜单并生成购物清单。账号与数据由独立服务管理。"}
          </p>
          {status.ready && (
            <a
              href={"/tools/" + slug + "/launch"}
              target="_blank"
              rel="noopener noreferrer"
              className="border-line-strong mt-4 inline-flex min-h-11 items-center rounded-lg border px-5"
            >
              打开{slug === "actual-budget" ? "预算工具" : "菜单工具"} ↗
            </a>
          )}
        </ToolPanel>
      ) : (
        <ToolPanel title={slug === "markitdown" ? "文档转 Markdown" : "自动剪掉静音片段"}>
          <div className="grid gap-4">
            <p className="text-muted text-sm">
              {slug === "markitdown"
                ? "支持 PDF、DOCX、PPTX、XLSX 和文本文件，单份最多 1.5 MB。文件将上传到本站转换服务，完成或失败后删除临时文件。不含扫描件 OCR，也不保证原文档版式。"
                : "支持常见视频或音频，单份最多 20 MB。文件将上传到本站剪辑服务，完成或失败后删除临时文件；按音量识别静音，结果为 MP4。"}
            </p>
            <Field title="选择文件">
              <input
                className={inputClass}
                disabled={!status.ready || busy}
                type="file"
                accept={
                  slug === "markitdown"
                    ? ".pdf,.docx,.pptx,.xlsx,.txt,.csv,.json,.html"
                    : ".mp4,.mov,.mkv,.webm,.wav,.mp3"
                }
                onChange={(e) => {
                  setFile(e.target.files?.[0]);
                  setOutput("");
                  setError("");
                }}
              />
            </Field>
            {slug === "auto-editor" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field title="静音阈值（dB，越低保留越多声音）">
                  <input
                    className={inputClass}
                    disabled={busy}
                    type="number"
                    min="-60"
                    max="-5"
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                  />
                </Field>
                <Field title="片段前后保留（秒）">
                  <input
                    className={inputClass}
                    disabled={busy}
                    type="number"
                    min="0"
                    max="2"
                    step="0.1"
                    value={margin}
                    onChange={(e) => setMargin(e.target.value)}
                  />
                </Field>
              </div>
            )}
            <div>
              <Button variant="primary" disabled={!status.ready || !file || busy} onClick={process}>
                {busy ? "正在处理，请稍候…" : "上传并处理"}
              </Button>
            </div>
            {error && (
              <p className="text-red-700" role="alert">
                {error}
              </p>
            )}
            {output &&
              (slug === "markitdown" ? (
                <>
                  <Field title="Markdown 结果">
                    <textarea readOnly className={inputClass + " min-h-80 font-mono"} value={output} />
                  </Field>
                  <div>
                    <Button onClick={() => downloadFile(output, "document.md", "text/markdown;charset=utf-8")}>
                      下载 Markdown
                    </Button>
                  </div>
                </>
              ) : (
                <p role="status">{output}</p>
              ))}
          </div>
        </ToolPanel>
      )}
    </div>
  );
}
