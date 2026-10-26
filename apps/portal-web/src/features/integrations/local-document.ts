"use client";

import { useEffect, useState } from "react";
import type { ZodType } from "zod";

export function useLocalDocument<T>(key: string, schema: ZodType<T>, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const [writable, setWritable] = useState(false);
  const [issue, setIssue] = useState("");
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) setValue(schema.parse(JSON.parse(raw)));
      setWritable(true);
    } catch {
      setIssue("无法读取本机记录，原始数据未被覆盖。可以先导出浏览器数据或换一个可用的浏览器。");
    }
    setReady(true);
  }, [key, schema]);
  useEffect(() => {
    if (!ready || !writable) return;
    if (!schema.safeParse(value).success) {
      setIssue("有未完成或无效内容，最近一次有效备份仍保留在本机。请检查输入。");
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(value));
      setIssue("");
    } catch {
      setIssue("本机保存失败：请导出备份后再关闭页面，检查浏览器存储空间与隐私设置。");
    }
  }, [key, value, ready, writable, schema]);
  return { value, setValue, ready, issue };
}

export function downloadFile(content: BlobPart, name: string, type = "application/json") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readJson(file: File): Promise<unknown> {
  if (file.size > 2 * 1024 * 1024) throw new Error("备份不能超过 2 MB。");
  return JSON.parse(await file.text());
}
