"""三个现有股票项目的本地/服务器共用适配器。不会启动 Web 服务。
只通过参数数组调用现有引擎，不执行用户提供的 shell 字符串。
输出目录必须新建，失败不发布残缺报告。日志不回显，防止上游日志泄漏凭据。
"""
from __future__ import annotations
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import re
import subprocess
import sys

METHODS = ("structure-scanner", "trading-agents", "stock-analysis")
MAX_REPORT_BYTES = 2 * 1024 * 1024

def validate(method: str, ticker: str, date: str) -> None:
    if method not in METHODS:
        raise ValueError("不支持的分析方法")
    if not re.fullmatch(r"\d{6}", ticker, flags=re.ASCII):
        raise ValueError("首版只支持六位 A 股代码")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
        raise ValueError("日期格式应为 YYYY-MM-DD")
    parsed = dt.date.fromisoformat(date)
    if parsed > dt.date.today():
        raise ValueError("截止日期不能在未来")

def python_for(engine: Path) -> Path:
    candidates = (engine / ".venv/Scripts/python.exe", engine / ".venv/bin/python")
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    raise ValueError("引擎虚拟环境尚未准备好")

def command(method: str, engine: Path, ticker: str, date: str, output: Path, csv: Path | None = None) -> list[str]:
    validate(method, ticker, date)
    python = str(python_for(engine))
    if method == "structure-scanner":
        entry = engine / "analyze_structure.py"
        if not entry.is_file():
            raise ValueError("缺少 StructureScanner 入口")
        start = (dt.date.fromisoformat(date) - dt.timedelta(days=3 * 365)).isoformat()
        args = [python, str(entry), ticker, "--start-date", start, "--end-date", date,
                "--preset", "balanced", "--benchmark", "none", "--no-backtest", "--no-cache",
                "--output-dir", str(output)]
        if csv:
            args += ["--csv", str(csv.resolve(strict=True))]
        return args
    if method == "stock-analysis":
        # app.py 定义 run()；明确调用，不能假定 python -m 具有主入口。
        return [python, "-c", "from stock_analysis.app import run; run()",
                "--market", "price-move", "--symbol", ticker, "--depth", "standard",
                "--date", date.replace("-", ""), "--window-type", "single-session",
                "--external-evidence", "auto", "--workspace-dir", str(output / "workspace")]
    return [python, str(Path(__file__).resolve()), "--execute-trading",
            "--engine-dir", str(engine), "--ticker", ticker, "--date", date, "--out", str(output)]

def execute_trading(engine: Path, ticker: str, date: str, output: Path) -> None:
    sys.path.insert(0, str(engine))
    from dotenv import load_dotenv
    load_dotenv(engine / ".env", override=False)
    provider = os.getenv("STOCK_LLM_PROVIDER")
    model = os.getenv("STOCK_LLM_MODEL")
    if not provider or not model:
        raise ValueError("必须在执行机明确配置 STOCK_LLM_PROVIDER 和 STOCK_LLM_MODEL")
    from tradingagents.default_config import DEFAULT_CONFIG
    from tradingagents.graph.trading_graph import TradingAgentsGraph
    config = dict(DEFAULT_CONFIG)
    config.update({
        "llm_provider": provider,
        "quick_think_llm": model,
        "deep_think_llm": model,
        "backend_url": os.getenv("STOCK_LLM_BASE_URL"),
        "output_language": "Chinese",
        "max_debate_rounds": 1,
        "max_tokens": 2048,
        "max_recur_limit": 48,
        "max_risk_discuss_rounds": 1,
        "results_dir": str(output / "engine-results"),
        "data_cache_dir": str(output / "engine-cache"),
        "memory_log_path": str(output / "engine-memory.md"),
        "checkpoint_enabled": False,
        "data_vendors": {key: "a_stock" for key in (
            "core_stock_apis", "technical_indicators", "fundamental_data", "news_data", "signal_data")},
    })
    graph = TradingAgentsGraph(
        selected_analysts=["market", "social", "news", "fundamentals", "policy", "hot_money", "lockup"],
        debug=False, config=config)
    state, _ = graph.propagate(ticker, date)
    fields = {
        "market_report": "市场与结构", "sentiment_report": "舆情",
        "news_report": "新闻", "fundamentals_report": "基本面",
        "policy_report": "政策", "hot_money_report": "游资",
        "lockup_report": "解禁", "data_quality_summary": "数据质量",
        "final_trade_decision": "综合分析",
    }
    sections = [f"# {ticker} 多分析师研究\n\n请求截止日：{date}\n"]
    for key, title in fields.items():
        content = state.get(key)
        if isinstance(content, str) and content.strip():
            sections.append(f"## {title}\n\n{content.strip()}\n")
    if not state.get("final_trade_decision"):
        raise ValueError("引擎未返回最终报告")
    (output / "report.md").write_text("\n".join(sections), encoding="utf-8")

def run(method: str, engine: Path, ticker: str, date: str, output: Path,
        csv: Path | None = None, timeout: int = 900) -> dict:
    validate(method, ticker, date)
    engine = engine.resolve(strict=True)
    output = output.resolve()
    if csv and method != "structure-scanner":
        raise ValueError("CSV 离线模式只适用于方向形态分析")
    if not 1 <= timeout <= 1800:
        raise ValueError("超时需在 1–1800 秒之间")
    args = command(method, engine, ticker, date, output, csv)
    # 新目录隔离任务；拒绝复用以避免误把历史文件当作本次成功。
    output.mkdir(parents=True, exist_ok=False)
    env = dict(os.environ, PYTHONUTF8="1", PYTHONIOENCODING="utf-8")
    pending = output / "output.pending"
    try:
        with pending.open("wb") as sink:
            completed = subprocess.run(
                args, cwd=engine, env=env, stdin=subprocess.DEVNULL,
                stdout=sink if method == "stock-analysis" else subprocess.DEVNULL,
                stderr=subprocess.DEVNULL, timeout=timeout, check=False)
        if completed.returncode:
            raise RuntimeError("分析引擎运行失败；检查执行机配置和数据源")
        if method == "stock-analysis":
            report = pending
        elif method == "structure-scanner":
            reports = list(output.glob("*.md"))
            if len(reports) != 1:
                raise RuntimeError("分析引擎未生成唯一报告")
            report = reports[0]
        else:
            report = output / "report.md"
        if not report.is_file() or not 10 <= report.stat().st_size <= MAX_REPORT_BYTES:
            raise RuntimeError("报告为空或超出大小限制")
        content = report.read_text(encoding="utf-8").strip()
        if not content:
            raise RuntimeError("报告为空")
        # 报告文本不直接作为 HTML 执行；接入网站后按纯文本或经过清洗的 Markdown 展示。
        final = output / "report.md"
        if report != final:
            final.write_text(content + "\n", encoding="utf-8")
        result = {"method": method, "ticker": ticker, "requestedDate": date,
                  "status": "completed", "report": "report.md",
                  "dataMode": "local-csv" if csv else "live-provider",
                  "note": "请求截止日不等于已验证的数据实际日期，请阅读报告中的来源与缺失数据说明。"}
        (output / "result.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
        return result
    finally:
        pending.unlink(missing_ok=True)

def main() -> int:
    parser = argparse.ArgumentParser(description="OneNova Lab 股票引擎适配器")
    parser.add_argument("--method", choices=METHODS)
    parser.add_argument("--engine-dir", required=True, type=Path)
    parser.add_argument("--ticker", required=True)
    parser.add_argument("--date", required=True)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--csv", type=Path)
    parser.add_argument("--timeout", type=int, default=900)
    parser.add_argument("--execute-trading", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    try:
        if args.execute_trading:
            validate("trading-agents", args.ticker, args.date)
            execute_trading(args.engine_dir.resolve(strict=True), args.ticker, args.date, args.out)
            return 0
        result = run(args.method, args.engine_dir, args.ticker, args.date, args.out, args.csv, args.timeout)
        print(json.dumps(result, ensure_ascii=False))
        return 0
    except subprocess.TimeoutExpired:
        print(json.dumps({"status": "failed", "error": "分析超时"}, ensure_ascii=False))
        return 1
    except Exception:
        # 上游异常可能带 URL / 密钥；对外只返回分类后的固定消息。
        print(json.dumps({"status": "failed", "error": "引擎未完成。检查参数、执行环境、模型配置或数据源。"}, ensure_ascii=False))
        return 1

if __name__ == "__main__":
    raise SystemExit(main())
