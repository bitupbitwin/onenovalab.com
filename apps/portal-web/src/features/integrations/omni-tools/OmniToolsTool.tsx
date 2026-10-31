"use client";
import { useState } from "react";
import { Button } from "@/features/shared/Button";
import { Field, inputClass, ToolPanel } from "../ToolPanel";
import { downloadFile } from "../local-document";
import { csvToJson, extractPdf, imagesToPdf, jsonToCsv, mergePdf } from "./files";

type Mode = "merge" | "extract" | "images" | "resize" | "json" | "csv-json" | "json-csv";
const modes: Record<Mode, string> = {
  merge: "合并 PDF",
  extract: "提取 PDF 页面",
  images: "图片转 PDF",
  resize: "调整图片尺寸",
  json: "格式化 JSON",
  "csv-json": "CSV 转 JSON",
  "json-csv": "JSON 转 CSV",
};
export default function OmniToolsTool() {
  const [mode, setMode] = useState<Mode>("merge"),
    [files, setFiles] = useState<File[]>([]),
    [range, setRange] = useState(""),
    [width, setWidth] = useState("1200"),
    [text, setText] = useState(""),
    [result, setResult] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const isText = ["json", "csv-json", "json-csv"].includes(mode);
  async function run() {
    setError("");
    setBusy(true);
    setResult("");
    try {
      if (isText) {
        if (text.length > 2000000) throw new Error("文本不能超过 200 万字符。");
        await new Promise((resolve) => setTimeout(resolve, 0));
        setResult(
          mode === "json"
            ? JSON.stringify(JSON.parse(text), null, 2)
            : mode === "csv-json"
              ? csvToJson(text)
              : jsonToCsv(text),
        );
        return;
      }
      if (!files.length) throw new Error("请先选择文件。");
      if (
        files.length > 20 ||
        files.reduce((n, f) => n + f.size, 0) > 30 * 1024 * 1024 ||
        files.some((f) => f.size > 10 * 1024 * 1024)
      )
        throw new Error("最多 20 个文件，每个不超过 10 MB，总计不超过 30 MB。");
      if (mode === "resize") {
        if (!["image/jpeg", "image/png"].includes(files[0]!.type))
          throw new Error("调整图片尺寸只接受 PNG 或 JPEG。");
        const pixels = Number(width);
        if (!Number.isInteger(pixels) || pixels < 1 || pixels > 4096) throw new Error("目标宽度应为 1–4096 像素。");
        const bitmap = await createImageBitmap(files[0]!);
        try {
          if (bitmap.width * bitmap.height > 25000000) throw new Error("原图超过 2500 万像素，请先选择较小图片。");
          const canvas = document.createElement("canvas");
          canvas.width = pixels;
          canvas.height = Math.max(1, Math.round((bitmap.height * pixels) / bitmap.width));
          if (canvas.width * canvas.height > 16000000) throw new Error("输出尺寸过大，请调小宽度。");
          const context = canvas.getContext("2d");
          if (!context) throw new Error("浏览器不支持图片绘制。");
          context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          const outType = files[0]!.type === "image/jpeg" ? "image/jpeg" : "image/png";
          const outName = outType === "image/jpeg" ? "resized.jpg" : "resized.png";
          const blob = await new Promise<Blob>((resolve, reject) =>
            canvas.toBlob(
              (b) => (b ? resolve(b) : reject(new Error("图片生成失败。"))),
              outType,
              outType === "image/jpeg" ? 0.92 : undefined,
            ),
          );
          downloadFile(blob, outName, outType);
          setResult("图片已生成，请在下载中查看。");
        } finally {
          bitmap.close();
        }
      } else {
        if (mode === "images" && files.some((f) => !["image/jpeg", "image/png"].includes(f.type)))
          throw new Error("图片转 PDF 只接受 PNG 或 JPEG。");
        const bytes =
          mode === "merge"
            ? await mergePdf(files)
            : mode === "extract"
              ? await extractPdf(files[0]!, range)
              : await imagesToPdf(files);
        downloadFile(
          bytes.buffer as ArrayBuffer,
          mode === "merge" ? "merged.pdf" : mode === "extract" ? "extracted.pdf" : "images.pdf",
          "application/pdf",
        );
        setResult("PDF 已生成，请在下载中查看。");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "处理失败。加密、损坏或浏览器不支持的文件无法处理。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-6">
      <p className="text-muted text-sm">
        精简版只包含下列功能，文件在本设备处理，不上传。未收录抠图、OCR 或视频转码模块。
      </p>
      <ToolPanel title="选择工具">
        <div className="flex flex-wrap gap-2">
          {Object.entries(modes).map(([key, label]) => (
            <Button
              key={key}
              aria-pressed={mode === key}
              variant={mode === key ? "primary" : "secondary"}
              disabled={busy}
              onClick={() => {
                setMode(key as Mode);
                setFiles([]);
                setResult("");
                setError("");
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      </ToolPanel>
      <ToolPanel title={modes[mode]}>
        <div className="grid gap-4">
          {isText ? (
            <Field title="粘贴需要处理的文本">
              <textarea
                className={inputClass + " min-h-60 font-mono"}
                maxLength={2000000}
                spellCheck={false}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </Field>
          ) : (
            <>
              <Field title={mode === "merge" || mode === "images" ? "选择文件（按下面顺序处理）" : "选择一个文件"}>
                <input
                  key={mode}
                  className={inputClass}
                  type="file"
                  multiple={mode === "merge" || mode === "images"}
                  accept={mode === "images" || mode === "resize" ? "image/jpeg,image/png" : ".pdf,application/pdf"}
                  onChange={(e) => {
                    setFiles(Array.from(e.target.files || []));
                    setResult("");
                  }}
                />
              </Field>
              {!!files.length && (
                <ol className="grid gap-2">
                  {files.map((file, i) => (
                    <li key={i} className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="min-w-0 flex-1 break-all text-sm">
                        {i + 1}. {file.name}
                      </span>
                      {i > 0 && (
                        <Button
                          size="sm"
                          onClick={() =>
                            setFiles((previous) => {
                              const next = [...previous];
                              [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
                              return next;
                            })
                          }
                        >
                          上移
                        </Button>
                      )}
                      <Button
                        size="sm"
                        onClick={() => setFiles((previous) => previous.filter((_, index) => index !== i))}
                      >
                        移除
                      </Button>
                    </li>
                  ))}
                </ol>
              )}
              {mode === "extract" && (
                <Field title="页码（如 1,3-5；留空提取全部）">
                  <input className={inputClass} value={range} onChange={(e) => setRange(e.target.value)} />
                </Field>
              )}
              {mode === "resize" && (
                <Field title="目标宽度（像素，等比缩放）">
                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    max="4096"
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                  />
                </Field>
              )}
            </>
          )}
          <div>
            <Button variant="primary" disabled={busy} onClick={run}>
              {busy ? "处理中…" : "开始处理"}
            </Button>
          </div>
          {error && (
            <p role="alert" className="break-words text-red-700">
              {error}
            </p>
          )}
          {result &&
            (isText ? (
              <>
                <Field title="处理结果">
                  <textarea className={inputClass + " min-h-60 font-mono"} readOnly value={result} />
                </Field>
                <div>
                  <Button
                    onClick={() =>
                      downloadFile(
                        result,
                        mode === "json-csv" ? "converted.csv" : "formatted.json",
                        mode === "json-csv" ? "text/csv;charset=utf-8" : "application/json",
                      )
                    }
                  >
                    下载结果
                  </Button>
                </div>
              </>
            ) : (
              <p role="status">{result}</p>
            ))}
          {mode === "json-csv" && (
            <p className="text-muted text-sm">可能被表格软件识别为公式的单元格会添加前导单引号。</p>
          )}
        </div>
      </ToolPanel>
    </div>
  );
}
