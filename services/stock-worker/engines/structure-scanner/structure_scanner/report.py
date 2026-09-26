"""直白中文报告与 JSON 序列化。"""

from __future__ import annotations

import dataclasses
import datetime as dt
import json
from pathlib import Path
from typing import Any

from .backtest import BacktestResult
from .models import AnalysisResult


def _jsonable(value: Any) -> Any:
    if dataclasses.is_dataclass(value):
        return {field.name: _jsonable(getattr(value, field.name)) for field in dataclasses.fields(value)}
    if isinstance(value, (dt.date, dt.datetime)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(key): _jsonable(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_jsonable(item) for item in value]
    return value


def to_payload(result: AnalysisResult, backtest: BacktestResult | None = None) -> dict[str, Any]:
    payload = _jsonable(result)
    if backtest is not None:
        payload["backtest"] = _jsonable(backtest)
    return payload


def _fmt(value: Any, digits: int = 2) -> str:
    if value is None:
        return "样本不足"
    if isinstance(value, float):
        return f"{value:.{digits}f}"
    return str(value)


def _table(headers: list[str], rows: list[list[Any]]) -> list[str]:
    lines = ["| " + " | ".join(headers) + " |", "| " + " | ".join(["---"] * len(headers)) + " |"]
    lines.extend("| " + " | ".join(_fmt(cell) for cell in row) + " |" for row in rows)
    return lines


def render_markdown(result: AnalysisResult, backtest: BacktestResult | None = None) -> str:
    title = f"{result.name + ' ' if result.name else ''}{result.code} 方向与形态报告"
    lines = [
        f"# {title}",
        "",
        f"> 数据实际截止 **{result.as_of}**；请求截止 {result.requested_end}。来源：{result.source}；"
        f"口径：{result.adjustment}；共 {result.bar_count} 根日 K。",
        "",
        "## 最直白的答案",
        "",
        "### 1. 方向",
        "",
        f"- **(a) 当前方向是否还吵？** {result.direction.answer_now}",
        f"- **(b) 什么时候能清楚？** {result.direction.answer_when}",
        f"- **(c) 清楚之后是什么方向？** {result.direction.answer_after}",
        "",
        "### 2. 形态",
        "",
        f"- **(a) 当前是什么形态？** {result.shape.answer_now}",
        f"- **(b) 当前形态够清楚吗？** {result.shape.answer_clear}",
        f"- **(c) 清楚之后会是什么样？** {result.shape.answer_after}",
        "",
        "## 当前仪表盘",
        "",
        f"- 方向：**{result.direction.label}**（清晰度 {result.direction.clarity:.0f}/100，方向分 {result.direction.score:+.0f}）",
        f"- 形态：**{result.shape.label}**（结构分 {result.shape.score:.0f}/100，状态 `{result.shape.state}`）",
        f"- 最新收盘：**{result.metrics.display_close:.2f}**（当日 {result.metrics.change_pct:+.2f}%）",
        f"- 支撑 / 压力：**{result.metrics.display_support:.2f} / {result.metrics.display_resistance:.2f}**",
        f"- 近 {result.config.base_window} 日振幅：{result.metrics.range_pct:.2f}%",
        f"- ATR%：{result.metrics.atr_pct:.2f}%（近 60 日分位 {result.metrics.atr_percentile:.0%}）",
        f"- 当前量比：{result.metrics.volume_ratio:.2f}；5 日量 / 前20日均量：{result.metrics.volume_dry_ratio:.2f}",
        f"- 20 日收益：{result.metrics.return_20d_pct:+.2f}%；趋势效率：{result.direction.efficiency:.2f}；Choppiness：{result.direction.choppiness:.1f}",
        "",
        "## 下一节点（条件，不是假装知道日期）",
        "",
    ]
    lines.extend(f"- {item}" for item in result.next_triggers)
    if result.warnings:
        lines.extend(["", "## 数据与成交警告", ""])
        lines.extend(f"- {item}" for item in result.warnings)

    if backtest is not None:
        lines.extend(["", "## 历史逐日回放", ""])
        useful = [row for row in backtest.summary if row["horizon"] in (20, 60) and row["samples"]]
        if useful:
            lines.extend(
                _table(
                    ["形态", "周期", "样本", "均值%", "胜率%", "超额%", "超额95%CI", "回撤中位数%"],
                    [
                        [
                            row["state"],
                            row["horizon"],
                            row["samples"],
                            row["mean_return_pct"],
                            row["win_rate_pct"],
                            row["mean_excess_pct"],
                            f"{_fmt(row['excess_ci95_low'])} ~ {_fmt(row['excess_ci95_high'])}",
                            row["median_max_drawdown_pct"],
                        ]
                        for row in useful
                    ],
                )
            )
        else:
            lines.append("可用历史事件不足，暂不报告胜率。")

        lines.extend(["", "### RETEST_CONFIRMED vs NO_RETEST（统一从突破日计）", ""])
        compare = [
            row
            for row in backtest.compare_kinds
            if row["kind"] in {"RETEST_CONFIRMED", "NO_RETEST"} and row["horizon"] in (20, 60)
        ]
        lines.extend(
            _table(
                ["路径", "周期", "突破样本", "均值%", "超额%", "超额95%CI"],
                [
                    [
                        row["kind"],
                        row["horizon"],
                        row["breakout_samples"],
                        row["mean_return_from_breakout_pct"],
                        row["mean_excess_from_breakout_pct"],
                        f"{_fmt(row['excess_ci95_low'])} ~ {_fmt(row['excess_ci95_high'])}",
                    ]
                    for row in compare
                ],
            )
        )
        lines.extend(["", "### 回测口径", ""])
        lines.extend(f"- {note}" for note in backtest.notes)

    lines.extend(
        [
            "",
            "---",
            "规则模型只是在把“等结构”写成可复算条件，不保证预测有效。仅供研究，不构成投资建议。",
        ]
    )
    return "\n".join(lines) + "\n"


def save_report(
    result: AnalysisResult,
    backtest: BacktestResult | None,
    output_dir: str | Path,
) -> tuple[Path, Path]:
    directory = Path(output_dir)
    directory.mkdir(parents=True, exist_ok=True)
    stem = f"{result.code.replace('.', '-')}-{result.as_of}"
    markdown_path = directory / f"{stem}.md"
    json_path = directory / f"{stem}.json"
    markdown_path.write_text(render_markdown(result, backtest), encoding="utf-8")
    json_path.write_text(json.dumps(to_payload(result, backtest), ensure_ascii=False, indent=2), encoding="utf-8")
    return markdown_path, json_path

