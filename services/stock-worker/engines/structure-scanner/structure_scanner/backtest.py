"""逐日回放、基准超额收益与 NO_RETEST 对照。"""

from __future__ import annotations

import random
import statistics
from dataclasses import dataclass
from typing import Any

from .engine import analyze_at, minimum_bars
from .models import Bar, RuleConfig


EVENT_STATES = {
    "BASE_FORMING",
    "READY_TO_BREAK",
    "BREAKOUT_CONFIRMED",
    "RETESTING",
    "RETEST_CONFIRMED",
    "NO_RETEST",
    "FAILED_BREAKOUT",
    "DOWNSIDE_BREAK",
}


@dataclass(frozen=True)
class BacktestResult:
    events: tuple[dict[str, Any], ...]
    summary: tuple[dict[str, Any], ...]
    score_buckets: tuple[dict[str, Any], ...]
    compare_kinds: tuple[dict[str, Any], ...]
    notes: tuple[str, ...]


def _mean(values: list[float]) -> float | None:
    return sum(values) / len(values) if values else None


def _median(values: list[float]) -> float | None:
    return statistics.median(values) if values else None


def _forward_return(bars: list[Bar], index: int, horizon: int) -> float | None:
    end = index + horizon
    if end >= len(bars) or bars[index].close <= 0:
        return None
    return (bars[end].close / bars[index].close - 1.0) * 100.0


def _max_drawdown(bars: list[Bar], index: int, horizon: int) -> float | None:
    """持有期内最大回撤，按**盘中**高低点算。

    只用收盘价会系统性低估风险：盘中跌 15% 又拉回平收的那天，收盘口径记 0。
    实测 002916 五年样本，收盘口径中位回撤 -20.9%，盘中口径 -24.7%，
    平均低估 2.8 个百分点——而这一列在页面上叫「最大回撤」，
    用户会当成最坏情况看，低估风险比高估更危险。
    """

    end = index + horizon
    if end >= len(bars):
        return None
    peak = bars[index].close
    worst = 0.0
    for bar in bars[index : end + 1]:
        peak = max(peak, bar.high)
        if peak > 0:
            worst = min(worst, (bar.low / peak - 1.0) * 100.0)
    return worst


def _benchmark_return(
    benchmark_by_date: dict[object, float], start_date: object, end_date: object
) -> float | None:
    start = benchmark_by_date.get(start_date)
    end = benchmark_by_date.get(end_date)
    if start is None or end is None or start <= 0:
        return None
    return (end / start - 1.0) * 100.0


def _bootstrap_ci(
    dated_values: list[tuple[object, float]], *, iterations: int = 800, block_days: int = 20
) -> tuple[float | None, float | None]:
    """按时间块重采样均值，避免把密集相邻信号当完全独立样本。"""

    if len(dated_values) < 5:
        return None, None
    blocks: dict[int, list[float]] = {}
    for date, value in dated_values:
        ordinal = date.toordinal()  # type: ignore[attr-defined]
        blocks.setdefault(ordinal // block_days, []).append(value)
    block_values = list(blocks.values())
    if len(block_values) < 3:
        return None, None
    rng = random.Random(20260913)
    means: list[float] = []
    for _ in range(iterations):
        sampled: list[float] = []
        for _ in block_values:
            sampled.extend(rng.choice(block_values))
        means.append(sum(sampled) / len(sampled))
    means.sort()
    low = means[int(iterations * 0.025)]
    high = means[min(iterations - 1, int(iterations * 0.975))]
    return low, high


def _summarize_events(events: list[dict[str, Any]], horizons: tuple[int, ...]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for state in sorted({str(event["state"]) for event in events}):
        group = [event for event in events if event["state"] == state]
        for horizon in horizons:
            returns = [float(item[f"return_{horizon}d"]) for item in group if item.get(f"return_{horizon}d") is not None]
            excess = [float(item[f"excess_{horizon}d"]) for item in group if item.get(f"excess_{horizon}d") is not None]
            drawdowns = [float(item[f"drawdown_{horizon}d"]) for item in group if item.get(f"drawdown_{horizon}d") is not None]
            dated_excess = [
                (item["date"], float(item[f"excess_{horizon}d"]))
                for item in group
                if item.get(f"excess_{horizon}d") is not None
            ]
            low, high = _bootstrap_ci(dated_excess)
            rows.append(
                {
                    "state": state,
                    "horizon": horizon,
                    "samples": len(returns),
                    "mean_return_pct": _mean(returns),
                    "median_return_pct": _median(returns),
                    "win_rate_pct": _mean([100.0 if value > 0 else 0.0 for value in returns]),
                    "mean_excess_pct": _mean(excess),
                    "excess_ci95_low": low,
                    "excess_ci95_high": high,
                    "median_max_drawdown_pct": _median(drawdowns),
                }
            )
    return rows


def _score_bucket(score: float) -> str:
    if score < 40:
        return "0-39"
    if score < 60:
        return "40-59"
    if score < 75:
        return "60-74"
    return "75-100"


def _score_bucket_test(
    daily: list[dict[str, Any]], horizon: int = 20
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for bucket in ("0-39", "40-59", "60-74", "75-100"):
        group = [item for item in daily if item["bucket"] == bucket and item["return"] is not None]
        returns = [float(item["return"]) for item in group]
        excess = [float(item["excess"]) for item in group if item["excess"] is not None]
        low, high = _bootstrap_ci([(item["date"], float(item["excess"])) for item in group if item["excess"] is not None])
        rows.append(
            {
                "score_bucket": bucket,
                "horizon": horizon,
                "observations": len(returns),
                "mean_return_pct": _mean(returns),
                "mean_excess_pct": _mean(excess),
                "excess_ci95_low": low,
                "excess_ci95_high": high,
            }
        )
    return rows


def _is_breakout(bars: list[Bar], index: int, config: RuleConfig) -> tuple[bool, float]:
    prior = bars[max(0, index - config.breakout_lookback) : index]
    volumes = bars[max(0, index - config.volume_ma_period) : index]
    if not prior or not volumes:
        return False, 0.0
    level = max(item.high for item in prior)
    volume_mean = sum(item.volume for item in volumes) / len(volumes)
    passed = (
        bars[index].close > level * (1 + config.breakout_buffer_pct / 100.0)
        and volume_mean > 0
        and bars[index].volume / volume_mean >= config.breakout_volume_ratio
    )
    return passed, level


def _breakout_cohorts(
    bars: list[Bar],
    config: RuleConfig,
    benchmark_by_date: dict[object, float],
    horizons: tuple[int, ...],
) -> list[dict[str, Any]]:
    cohorts: list[dict[str, Any]] = []
    start = minimum_bars(config) - 1
    next_allowed = start
    for index in range(start, len(bars)):
        if index < next_allowed:
            continue
        passed, level = _is_breakout(bars, index, config)
        if not passed:
            continue
        window_end = index + config.retest_window
        end = min(len(bars) - 1, window_end)
        if end <= index:
            continue
        kind = "NO_RETEST"
        classification_index = end
        touched = False
        for pos in range(index + 1, end + 1):
            candidate = bars[pos]
            if candidate.close < level * (1 - config.failure_pct / 100.0):
                kind = "FAILED_BREAKOUT"
                classification_index = pos
                break
            is_touch = (
                candidate.low <= level * (1 + config.retest_tolerance_pct / 100.0)
                and candidate.high >= level * (1 - config.retest_tolerance_pct / 100.0)
            )
            touched = touched or is_touch
            if (
                is_touch
                and candidate.close >= level
                and candidate.volume <= bars[index].volume * config.retest_volume_ratio
            ):
                kind = "RETEST_CONFIRMED"
                classification_index = pos
                break
        else:
            # 循环没有提前 break，说明"失败"和"回踩确认"都还没发生。这两个结论
            # 需要**整个观察窗口跑完**才成立——窗口还没走完就下结论，等于把"还没
            # 轮到回踩"说成"不回踩"。数据右端每次都会撞上这种情况，而
            # compare_kinds 恰恰是拿 RETEST_CONFIRMED 和 NO_RETEST 对打的，
            # 污染的正是这个工具最核心的那张表。引擎侧的实时判定要求
            # age > retest_window 才敢说 NO_RETEST，这里必须对齐。
            if window_end > len(bars) - 1:
                continue
            if touched:
                kind = "UNCONFIRMED_RETEST"

        row: dict[str, Any] = {
            "kind": kind,
            "breakout_date": bars[index].date,
            "classification_date": bars[classification_index].date,
        }
        for horizon in horizons:
            stock_return = _forward_return(bars, index, horizon)
            row[f"return_{horizon}d"] = stock_return
            if index + horizon < len(bars):
                benchmark_return = _benchmark_return(
                    benchmark_by_date, bars[index].date, bars[index + horizon].date
                )
            else:
                benchmark_return = None
            row[f"excess_{horizon}d"] = (
                stock_return - benchmark_return
                if stock_return is not None and benchmark_return is not None
                else None
            )
        cohorts.append(row)
        next_allowed = index + config.retest_window + 1
    return cohorts


def _compare_breakout_kinds(cohorts: list[dict[str, Any]], horizons: tuple[int, ...]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for kind in ("RETEST_CONFIRMED", "NO_RETEST", "UNCONFIRMED_RETEST", "FAILED_BREAKOUT"):
        group = [item for item in cohorts if item["kind"] == kind]
        for horizon in horizons:
            returns = [float(item[f"return_{horizon}d"]) for item in group if item.get(f"return_{horizon}d") is not None]
            excess = [float(item[f"excess_{horizon}d"]) for item in group if item.get(f"excess_{horizon}d") is not None]
            low, high = _bootstrap_ci(
                [(item["breakout_date"], float(item[f"excess_{horizon}d"])) for item in group if item.get(f"excess_{horizon}d") is not None]
            )
            rows.append(
                {
                    "kind": kind,
                    "horizon": horizon,
                    "breakout_samples": len(returns),
                    "mean_return_from_breakout_pct": _mean(returns),
                    "mean_excess_from_breakout_pct": _mean(excess),
                    "excess_ci95_low": low,
                    "excess_ci95_high": high,
                }
            )
    return rows


def run_backtest(
    bars: list[Bar],
    config: RuleConfig,
    *,
    code: str,
    benchmark_bars: list[Bar] | None = None,
    horizons: tuple[int, ...] = (5, 10, 20, 60),
) -> BacktestResult:
    """逐日只看当时可见数据，统计信号后的绝对/基准超额收益。"""

    start = minimum_bars(config) - 1
    if len(bars) <= start + min(horizons):
        return BacktestResult((), (), (), (), ("数据太短，无法形成可用回测样本。",))
    benchmark_by_date = {bar.date: bar.close for bar in (benchmark_bars or [])}
    events: list[dict[str, Any]] = []
    daily_scores: list[dict[str, Any]] = []
    last_state = ""
    last_event_index: dict[str, int] = {}
    for index in range(start, len(bars)):
        metrics, _, shape = analyze_at(bars, config, code=code, index=index)
        score = shape.score
        stock_20 = _forward_return(bars, index, 20)
        benchmark_20 = None
        if index + 20 < len(bars):
            benchmark_20 = _benchmark_return(
                benchmark_by_date, bars[index].date, bars[index + 20].date
            )
        daily_scores.append(
            {
                "date": bars[index].date,
                "bucket": _score_bucket(score),
                "return": stock_20,
                "excess": stock_20 - benchmark_20
                if stock_20 is not None and benchmark_20 is not None
                else None,
            }
        )
        should_record = (
            shape.state in EVENT_STATES
            and shape.state != last_state
            and index - last_event_index.get(shape.state, -999) >= 5
        )
        if should_record:
            event: dict[str, Any] = {
                "date": bars[index].date,
                "state": shape.state,
                "label": shape.label,
                "score": round(shape.score, 2),
                "close": bars[index].raw_close if bars[index].raw_close is not None else bars[index].close,
                "volume_ratio": round(metrics.volume_ratio, 3),
            }
            for horizon in horizons:
                stock_return = _forward_return(bars, index, horizon)
                event[f"return_{horizon}d"] = stock_return
                event[f"drawdown_{horizon}d"] = _max_drawdown(bars, index, horizon)
                benchmark_return = None
                if index + horizon < len(bars):
                    benchmark_return = _benchmark_return(
                        benchmark_by_date, bars[index].date, bars[index + horizon].date
                    )
                event[f"excess_{horizon}d"] = (
                    stock_return - benchmark_return
                    if stock_return is not None and benchmark_return is not None
                    else None
                )
            events.append(event)
            last_event_index[shape.state] = index
        last_state = shape.state

    cohorts = _breakout_cohorts(bars, config, benchmark_by_date, horizons)
    notes = [
        "所有信号均为 point-in-time 逐日回放，只使用信号日及以前数据。",
        "价格默认后复权；关键位展示为最新交易日原始报价口径。",
        "同一状态连续出现只记首次，且同状态至少间隔 5 个交易日。",
        "置信区间按 20 个自然日时间块 bootstrap；少于 5 个样本不显示区间。",
        "score 权重是待验证的启发式参数；只有分桶收益能稳定递增时，分数才有排序意义。",
        "compare_kinds 从共同的突破日计收益，专门检查“等回踩”是否漏掉 NO_RETEST 强势路径。",
    ]
    if not benchmark_bars:
        notes.append("未提供基准数据：绝对收益可算，超额收益和其置信区间为空。")
    return BacktestResult(
        events=tuple(events),
        summary=tuple(_summarize_events(events, horizons)),
        score_buckets=tuple(_score_bucket_test(daily_scores)),
        compare_kinds=tuple(_compare_breakout_kinds(cohorts, horizons)),
        notes=tuple(notes),
    )
