#!/usr/bin/env python3
"""命令行入口：抓行情、判方向/形态、回测并落盘。"""

from __future__ import annotations

import argparse
import datetime as dt
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from structure_scanner.backtest import run_backtest  # noqa: E402
from structure_scanner.data import FetchError, fetch_market_data, load_csv, normalize_code  # noqa: E402
from structure_scanner.engine import analyze_series  # noqa: E402
from structure_scanner.models import MarketData, RuleConfig  # noqa: E402
from structure_scanner.report import render_markdown, save_report  # noqa: E402


def _date(value: str) -> dt.date:
    try:
        return dt.date.fromisoformat(value)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("日期格式应为 YYYY-MM-DD") from exc


def build_parser() -> argparse.ArgumentParser:
    today = dt.date.today()
    parser = argparse.ArgumentParser(description="A 股方向清晰度与结构节点分析")
    parser.add_argument("ticker", help="6 位股票代码，如 002916 或 688766.SH")
    parser.add_argument("--start-date", type=_date, default=today - dt.timedelta(days=3 * 365))
    parser.add_argument("--end-date", type=_date, default=today)
    parser.add_argument("--preset", choices=["sensitive", "balanced", "conservative"], default="balanced")
    parser.add_argument("--benchmark", default="000300.SH", help="超额收益基准；填 none 关闭")
    parser.add_argument("--csv", help="用本地 CSV 代替网络行情")
    parser.add_argument("--benchmark-csv", help="本地基准 CSV")
    parser.add_argument("--no-cache", action="store_true", help="禁用行情缓存")
    parser.add_argument("--no-backtest", action="store_true", help="只看当前，不做逐日回放")
    parser.add_argument("--output-dir", default=str(ROOT / "reports"))
    return parser


def _local_data(args: argparse.Namespace, code: str) -> MarketData:
    bars = load_csv(args.csv)
    bars = [bar for bar in bars if args.start_date <= bar.date <= args.end_date]
    return MarketData(
        code=code,
        name="",
        bars=bars,
        source=f"本地 CSV: {args.csv}",
        adjustment="用户提供",
        requested_start=args.start_date,
        requested_end=args.end_date,
        warnings=("本地 CSV 的复权口径由用户负责确认。",),
    )


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        code = normalize_code(args.ticker)
        config = RuleConfig.from_preset(args.preset)
        if args.csv:
            data = _local_data(args, code)
        else:
            data = fetch_market_data(
                code,
                args.start_date,
                args.end_date,
                cache_dir=ROOT / "data" / "cache",
                allow_cache=not args.no_cache,
            )
        result = analyze_series(data, config)

        backtest = None
        if not args.no_backtest:
            benchmark_bars = None
            if args.benchmark_csv:
                benchmark_bars = load_csv(args.benchmark_csv)
            elif args.benchmark.lower() != "none" and not args.csv:
                try:
                    benchmark = fetch_market_data(
                        args.benchmark,
                        args.start_date,
                        args.end_date,
                        cache_dir=ROOT / "data" / "cache",
                        allow_cache=not args.no_cache,
                    )
                    benchmark_bars = benchmark.bars
                except FetchError as exc:
                    print(f"警告：基准行情不可用，继续计算绝对收益：{exc}", file=sys.stderr)
            backtest = run_backtest(
                data.bars,
                config,
                code=data.code,
                benchmark_bars=benchmark_bars,
            )
        markdown_path, json_path = save_report(result, backtest, args.output_dir)
        print(render_markdown(result, backtest))
        print(f"已保存：{markdown_path}")
        print(f"机器可读：{json_path}")
        return 0
    except (ValueError, FetchError) as exc:
        print(f"分析失败：{exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
