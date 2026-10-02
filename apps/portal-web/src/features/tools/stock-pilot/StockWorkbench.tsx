"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { clientEnv } from "@/lib/env";
import { renderReport } from "./report-render";

// [方法, 名称, 回答的问题, 成本标签]
const METHODS = [
  ["structure-scanner", "方向与形态节点分析", "方向还吵吗？什么时候算清楚？清楚后往哪走？", "纯规则 · 不调用大模型"],
  ["trading-agents", "过往涨跌原因分析", "为什么涨、为什么跌？多空各有什么理由？", "调用大模型 · 可能产生费用"],
  ["stock-analysis", "核心归因分析", "这次异动的证据是什么？哪些是事实、哪些只是解释？", "纯规则 · 不调用大模型"],
] as const;
const ERRORS: Record<string, string> = {
  owner_unconfigured: "私有访问密码尚未配置，请按部署清单在服务器完成初始化。",
  invalid_password: "密码不正确。",
  login_locked: "全站密码错误次数过多，登录已暂停 1 小时，请稍后再试。",
  worker_offline: "分析工作程序离线或尚未启动，请查看部署清单。",
  capacity_busy: "服务器当前可用资源不足，暂不领取新任务。可稍后重试或扩容。",
  method_unconfigured: "该方法尚未配置；大模型方法需要在服务器配置供应商、模型及密钥。",
  queue_full: "队列已满，最多同时保留 3 个运行中或排队任务。",
  daily_limit: "今日已达到 10 个任务上限（UTC 日期）。",
  llm_daily_limit: "今日已达到 2 个大模型任务上限（UTC 日期）。",
  request_conflict: "请求编号已用于不同任务，请刷新页面后再提交。",
  invalid_input: "请填写六位 A 股代码和有效的截止日期。",
  paid_confirmation_required: "请先确认大模型调用可能产生费用。",
  cannot_cancel: "任务已开始或已结束，不能取消。",
  engine_failed: "引擎未生成有效报告。可能是数据源不可达、配置错误或数据不足。",
  timeout: "分析超过 15 分钟，已停止。",
  out_of_memory: "分析进程被终止，可能达到内存上限，请检查资源或扩容。",
  worker_interrupted: "工作程序中断或任务心跳超时；没有自动重跑付费分析。",
  queue_expired: "排队超过 1 小时，任务已过期。",
  report_too_large: "报告超过 512 KiB 限制，未发布。",
  engine_unconfigured: "引擎环境尚未配置。",
};
type Job = {
  id: string;
  method: string;
  ticker: string;
  date: string;
  status: string;
  createdAt: string;
  errorCode: string | null;
};
type Queue = { workerOnline: boolean; methods: string[]; capacityAvailable: boolean; jobs: Job[] };
const STATUS: Record<string, string> = {
  queued: "排队中",
  running: "分析中",
  completed: "已完成",
  failed: "失败",
  cancelled: "已取消",
};
const BASE = clientEnv.NEXT_PUBLIC_API_BASE_URL.replace(/\/$/, "") + "/v1/stock";
async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(BASE + path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: body === undefined ? {} : { "Content-Type": "application/json", "X-Stock-Request": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 429) throw new Error(ERRORS[data?.error] ?? "请求过于频繁，请稍后重试。");
    if (response.status === 401 && !data?.error) throw new Error("登录已过期，请重新登录。");
    throw new Error(ERRORS[data?.error] ?? "服务暂不可用，请稍后重试；任务可能已被接收，可刷新任务列表确认。");
  }
  return data as T;
}
export function StockWorkbench() {
  const [session, setSession] = useState<{ configured: boolean; authenticated: boolean } | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [queue, setQueue] = useState<Queue | null>(null);
  const [busy, setBusy] = useState(false);
  // 登录后先选模块；null 表示还在选择页
  const [method, setMethod] = useState<string | null>(null);
  const [ticker, setTicker] = useState("");
  const [date, setDate] = useState("");
  const [paid, setPaid] = useState(false);
  const [report, setReport] = useState<{ text: string; name: string } | null>(null);
  // 报告正文经 renderReport 转义原始 HTML 后排版成卡片
  const reportHtml = useMemo(() => (report ? renderReport(report.text) : ""), [report]);
  const pending = useRef<{ signature: string; id: string } | null>(null);
  const refresh = useCallback(async () => {
    try {
      setQueue(await request<Queue>("/jobs"));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    request<{ configured: boolean; authenticated: boolean }>("/session")
      .then(setSession)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!session?.authenticated) return;
    void refresh();
    const timer = setInterval(() => {
      void refresh();
    }, 10000);
    return () => clearInterval(timer);
  }, [session?.authenticated, refresh]);
  const download = () => {
    if (!report) return;
    const url = URL.createObjectURL(new Blob([report.text], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = report.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section
      className="border-line bg-surface rounded-[var(--radius-lg)] border p-5 sm:p-6"
      aria-labelledby="stock-workbench-heading"
    >
      <h2 id="stock-workbench-heading" className="on-heading-cjk text-xl font-semibold">
        私有分析工作台
      </h2>
      <p className="text-muted mt-2 text-sm">
        输入 A 股代码和截止日期，在服务器生成新报告。仅本人登录后可用；任务串行执行，报告保留 30 天。
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {!session && !error && <p className="mt-4 text-sm">正在检查服务…</p>}
      {session && !session.authenticated && (
        <form
          className="mt-5 flex max-w-lg flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await request("/login", { password });
              setPassword("");
              setSession({ configured: true, authenticated: true });
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {!session.configured && (
            <p className="text-muted text-sm">工作台接口已接入，服务器尚未设置私有访问密码。请先完成部署初始化。</p>
          )}
          <label className="text-sm" htmlFor="stock-password">
            私有访问密码
          </label>
          <input
            id="stock-password"
            type="password"
            autoComplete="current-password"
            required
            minLength={6}
            maxLength={256}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="border-line rounded border px-3 py-2"
          />
          <button
            type="submit"
            disabled={busy || !session.configured}
            className="bg-impact text-impact-contrast rounded px-4 py-2 disabled:opacity-50"
          >
            {busy ? "登录中…" : "登录工作台"}
          </button>
        </form>
      )}
      {session?.authenticated && (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
            <p>
              {queue?.workerOnline
                ? queue.capacityAvailable
                  ? "工作程序在线 · 单任务并发"
                  : "工作程序在线 · 可用资源不足"
                : "工作程序离线或等待连接"}
            </p>
            <button
              type="button"
              onClick={async () => {
                try {
                  await request("/logout", {});
                  setSession({ configured: true, authenticated: false });
                  setQueue(null);
                  setReport(null);
                  setMethod(null);
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
              className="text-brand underline"
            >
              退出登录
            </button>
          </div>
          {method === null && (
            <div className="mt-5">
              <p className="text-sm font-semibold">选择分析模块</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {METHODS.map(([key, label, question, cost]) => {
                  // 工作程序在线时才知道哪些方法已配置；离线时照常可进，提交按钮会禁用
                  const unconfigured = !!queue?.workerOnline && !queue.methods.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={unconfigured}
                      onClick={() => {
                        setMethod(key);
                        setPaid(false);
                        setError("");
                      }}
                      className="border-line hover:border-brand-figure flex flex-col items-start gap-2 rounded-[var(--radius-md)] border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className="font-semibold">{label}</span>
                      <span className="text-muted text-sm">{question}</span>
                      <span className="text-muted mt-auto text-xs">{unconfigured ? "服务器尚未配置" : cost}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {method !== null && (
            <form
              className="mt-4 grid gap-4 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError("");
                const signature = JSON.stringify([method, ticker, date, paid]);
                if (pending.current?.signature !== signature) pending.current = { signature, id: crypto.randomUUID() };
                try {
                  await request("/jobs", { requestId: pending.current.id, method, ticker, date, confirmPaid: paid });
                  pending.current = null;
                  await refresh();
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <div className="flex flex-wrap items-center gap-3 text-sm sm:col-span-2">
                <p>
                  当前模块：<span className="font-semibold">{METHODS.find((m) => m[0] === method)?.[1]}</span>
                </p>
                <button type="button" onClick={() => setMethod(null)} className="text-brand underline">
                  切换模块
                </button>
              </div>
              <label className="flex flex-col gap-2 text-sm">
                A 股代码
                <input
                  required
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="例如 600519"
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value)}
                  className="border-line rounded border px-3 py-2"
                />
              </label>
              <label className="flex flex-col gap-2 text-sm">
                截止日期
                <input
                  required
                  type="date"
                  min="2000-01-01"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="border-line rounded border px-3 py-2"
                />
              </label>
              {method === "trading-agents" && (
                <label className="flex items-start gap-2 text-sm sm:col-span-2">
                  <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} required />
                  我确认使用服务器配置的大模型 API，可能产生费用；每天最多 2 个此类任务。
                </label>
              )}
              <p className="text-muted text-xs sm:col-span-2">
                截止日期可能不是交易日，报告中的实际行情日期和缺失项需要逐项查看。数据源中断或受限时可能无法完成分析。
              </p>
              <button
                type="submit"
                disabled={busy || !queue?.workerOnline || !queue.capacityAvailable || !queue.methods.includes(method)}
                className="bg-impact text-impact-contrast rounded px-4 py-2 disabled:opacity-50"
              >
                {busy ? "提交中…" : "生成新报告"}
              </button>
              <button
                type="button"
                onClick={() => {
                  void refresh();
                }}
                className="border-line rounded border px-4 py-2"
              >
                刷新任务
              </button>
            </form>
          )}
          <h3 className="mt-7 font-semibold">最近任务</h3>
          {queue?.jobs.length === 0 && <p className="text-muted mt-2 text-sm">还没有任务。</p>}
          <ul className="mt-3 flex flex-col gap-3">
            {queue?.jobs.map((job) => (
              <li key={job.id} className="border-line rounded border p-3 text-sm">
                <p className="font-medium">
                  {job.ticker} · {METHODS.find((m) => m[0] === job.method)?.[1]} · {STATUS[job.status] ?? job.status}
                </p>
                <p className="text-muted mt-1">
                  请求截止日：{job.date} · 提交于 {new Date(job.createdAt).toLocaleString("zh-CN")}
                </p>
                {job.errorCode && <p className="mt-2">{ERRORS[job.errorCode] ?? "任务未完成，请检查执行环境。"}</p>}
                {job.status === "completed" && (
                  <button
                    type="button"
                    className="text-brand mt-2 underline"
                    onClick={async () => {
                      try {
                        const data = await request<{ report: string }>("/jobs/" + job.id + "/report");
                        setReport({ text: data.report, name: job.ticker + "-" + job.method + "-" + job.date + ".md" });
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    查看报告
                  </button>
                )}
                {job.status === "queued" && (
                  <button
                    type="button"
                    className="text-brand mt-2 underline"
                    onClick={async () => {
                      try {
                        await request("/jobs/" + job.id + "/cancel", {});
                        await refresh();
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    取消排队
                  </button>
                )}
              </li>
            ))}
          </ul>
          {report && (
            <section className="mt-6" aria-label="本次生成的报告">
              <div className="flex flex-wrap items-center gap-4">
                <h3 className="font-semibold">报告</h3>
                <button type="button" onClick={download} className="text-brand underline">
                  下载 Markdown
                </button>
                <button type="button" onClick={() => setReport(null)} className="text-brand underline">
                  关闭
                </button>
              </div>
              <article className="on-report mt-3" dangerouslySetInnerHTML={{ __html: reportHtml }} />
            </section>
          )}
        </>
      )}
    </section>
  );
}
