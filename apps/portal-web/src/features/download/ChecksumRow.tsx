'use client';

import { useState } from 'react';
import { messages } from '@/messages/zh-CN';

/**
 * SHA-256 展示行。
 *
 * 校验值是下载中心的硬性字段（产品注册表 §5），但摆在那儿不给复制等于没用 ——
 * 64 位十六进制没人会手抄。所以配一键复制，并直接给出各平台的校验命令。
 *
 * 等宽 + tabular-nums 是必需的：换行位置固定，肉眼比对才对得上。
 */
export function ChecksumRow({ sha256, fileName }: { sha256: string; fileName: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(sha256);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* 剪贴板不可用时静默：值本身仍可手动选中 */
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <dt className="text-muted w-20 shrink-0">{messages.downloads.checksum}</dt>
        <dd className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
          <code className="on-numeric bg-subtle border-line rounded-[var(--radius-xs)] border px-2 py-1 break-all">
            {sha256}
          </code>
          <button
            type="button"
            onClick={() => void copy()}
            className="text-brand shrink-0 text-xs font-medium hover:underline"
          >
            {copied ? messages.downloads.checksumCopied : messages.downloads.copyChecksum}
          </button>
        </dd>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-3">
        <dt className="text-muted w-20 shrink-0">{messages.downloads.verifyCommandLabel}</dt>
        <dd className="on-numeric text-muted flex flex-col gap-0.5 break-all">
          <span>Windows: certutil -hashfile {fileName} SHA256</span>
          <span>macOS / Linux: shasum -a 256 {fileName}</span>
        </dd>
      </div>
    </>
  );
}
