"use client";
import { useEffect, useRef, useState } from "react";
import type { ExcalidrawProps } from "@excalidraw/excalidraw/types";
import type { ComponentType } from "react";
import "@excalidraw/excalidraw/index.css";
type Library = typeof import("@excalidraw/excalidraw");
declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH?: string;
  }
}
const KEY = "onenova-excalidraw:v1";
export default function ExcalidrawTool() {
  const [library, setLibrary] = useState<Library>(),
    [initial, setInitial] = useState<ExcalidrawProps["initialData"]>(),
    [issue, setIssue] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const canSave = useRef(true);
  const pending = useRef<string | undefined>(undefined);
  function flush() {
    if (!canSave.current || !pending.current) return;
    localStorage.setItem(KEY, pending.current);
    pending.current = undefined;
  }
  useEffect(() => {
    let active = true;
    const onHide = () => {
      try {
        flush();
      } catch {
        /* Keep export available. */
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") onHide();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    window.EXCALIDRAW_ASSET_PATH = "/tools-static/excalidraw/";
    import("@excalidraw/excalidraw")
      .then(async (lib) => {
        let data: ExcalidrawProps["initialData"];
        try {
          const raw = localStorage.getItem(KEY);
          if (raw) data = await lib.loadFromBlob(new Blob([raw], { type: "application/json" }), null, null);
        } catch {
          canSave.current = false;
          if (active) setIssue("本机画布读取失败，旧数据未覆盖。可通过菜单导入已有 .excalidraw 备份。");
        }
        if (active) {
          setInitial(data);
          setLibrary(lib);
        }
      })
      .catch(() => {
        if (active) setIssue("画图组件加载失败，请刷新后重试。");
      });
    return () => {
      active = false;
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
      clearTimeout(timer.current);
      try {
        flush();
      } catch {
        /* The editor's export remains available. */
      }
    };
  }, []);
  const Editor = library?.Excalidraw as ComponentType<ExcalidrawProps> | undefined;
  // Persist is debounced by Excalidraw's changes below; its scene format includes embedded files.
  const save: ExcalidrawProps["onChange"] = (elements, appState, files) => {
    if (!library) return;
    if (!canSave.current) return;
    pending.current = library.serializeAsJSON(elements, appState, files, "local");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try {
        flush();
      } catch {
        setIssue("自动保存失败，可能是浏览器空间不足。请从画布菜单导出文件备份。");
      }
    }, 700);
  };
  return (
    <div className="grid gap-3">
      <p className="text-muted text-sm">
        单人本地画布。使用左上角菜单导入、保存文件或导出图片；未接入多人协作。自动保存只保留在此浏览器。
      </p>
      {issue && (
        <p role="alert" className="text-red-700">
          {issue}
        </p>
      )}
      <div className="border-line h-[75dvh] min-h-[480px] overflow-hidden rounded-xl border">
        {Editor ? (
          <Editor
            langCode="zh-CN"
            initialData={initial}
            onChange={save}
            UIOptions={{
              canvasActions: {
                loadScene: true,
                saveToActiveFile: true,
                export: { saveFileToDisk: true },
                toggleTheme: true,
              },
            }}
          />
        ) : (
          <p className="p-6" role="status">
            正在加载画图工具…
          </p>
        )}
      </div>
    </div>
  );
}
