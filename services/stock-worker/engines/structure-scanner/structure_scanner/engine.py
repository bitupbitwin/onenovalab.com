"""方向清晰度、形态状态机与下一触发条件。"""

from __future__ import annotations

import math
import statistics
from dataclasses import dataclass, replace

from .models import (
    AnalysisMetrics,
    AnalysisResult,
    Bar,
    DirectionAssessment,
    MarketData,
    RuleConfig,
    ShapeAssessment,
)


def _mean(values: list[float]) -> float:
    return sum(values) / len(values) if values else 0.0


def _clip(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def _pct_change(current: float, previous: float) -> float:
    return (current / previous - 1.0) * 100.0 if previous else 0.0


def _moving_average(bars: list[Bar], index: int, period: int, field: str = "close") -> float:
    start = max(0, index - period + 1)
    return _mean([float(getattr(item, field)) for item in bars[start : index + 1]])


def _true_range(bars: list[Bar], index: int) -> float:
    bar = bars[index]
    if index == 0:
        return bar.high - bar.low
    previous = bars[index - 1]
    return max(bar.high - bar.low, abs(bar.high - previous.close), abs(bar.low - previous.close))


def _atr_pct_at(bars: list[Bar], index: int, period: int) -> float:
    start = max(0, index - period + 1)
    atr = _mean([_true_range(bars, pos) for pos in range(start, index + 1)])
    return atr / bars[index].close * 100.0 if bars[index].close else 0.0


def _percentile_rank(values: list[float], value: float) -> float:
    if not values:
        return 0.5
    return sum(1 for item in values if item <= value) / len(values)


def _range_pct(bars: list[Bar], start: int, end: int, denominator: float) -> float:
    window = bars[max(0, start) : end + 1]
    if not window or denominator <= 0:
        return 0.0
    return (max(item.high for item in window) - min(item.low for item in window)) / denominator * 100.0


def _efficiency_ratio(bars: list[Bar], index: int, period: int) -> float:
    start = max(0, index - period)
    direction = abs(bars[index].close - bars[start].close)
    noise = sum(abs(bars[pos].close - bars[pos - 1].close) for pos in range(start + 1, index + 1))
    return direction / noise if noise else 0.0


def _choppiness(bars: list[Bar], index: int, period: int) -> float:
    start = max(1, index - period + 1)
    window = bars[start : index + 1]
    if len(window) < 2:
        return 50.0
    tr_sum = sum(_true_range(bars, pos) for pos in range(start, index + 1))
    price_range = max(item.high for item in window) - min(item.low for item in window)
    if tr_sum <= 0 or price_range <= 0:
        return 50.0
    value = 100.0 * math.log10(tr_sum / price_range) / math.log10(len(window))
    return _clip(value, 0.0, 100.0)


def _volume_reference(bars: list[Bar], index: int, period: int) -> float:
    window = bars[max(0, index - period) : index]
    return _mean([item.volume for item in window])


def _resistance_at(bars: list[Bar], index: int, lookback: int) -> float:
    window = bars[max(0, index - lookback) : index]
    return max((item.high for item in window), default=bars[index].high)


def _support_at(bars: list[Bar], index: int, lookback: int) -> float:
    window = bars[max(0, index - lookback) : index]
    return min((item.low for item in window), default=bars[index].low)


def _suspected_limit_up(code: str, change_pct: float) -> bool:
    digits = code.split(".")[0]
    if digits.startswith(("300", "301", "688", "689")):
        return change_pct >= 19.5
    if code.endswith(".BJ") or digits.startswith(("4", "8")):
        return change_pct >= 29.0
    return change_pct >= 9.5


def minimum_bars(config: RuleConfig) -> int:
    return max(
        config.long_ma_period + 6,
        config.breakout_lookback + config.volume_ma_period + 2,
        config.atr_period + 60,
        config.base_window * 2 + 2,
    )


def _compute_metrics(bars: list[Bar], index: int, config: RuleConfig, code: str) -> AnalysisMetrics:
    bar = bars[index]
    previous = bars[index - 1]
    ma20 = _moving_average(bars, index, 20)
    ma60 = _moving_average(bars, index, config.long_ma_period)
    atr_pct = _atr_pct_at(bars, index, config.atr_period)
    history_start = max(config.atr_period, index - 60)
    atr_history = [_atr_pct_at(bars, pos, config.atr_period) for pos in range(history_start, index)]
    atr_percentile = _percentile_rank(atr_history, atr_pct)

    recent_start = index - config.base_window + 1
    prior_end = recent_start - 1
    prior_start = prior_end - config.base_window + 1
    range_pct = _range_pct(bars, recent_start, index, bar.close)
    prior_denominator = bars[prior_end].close if prior_end >= 0 else bar.close
    prior_range_pct = _range_pct(bars, prior_start, prior_end, prior_denominator)

    volume_reference = _volume_reference(bars, index, config.volume_ma_period)
    volume_ratio = bar.volume / volume_reference if volume_reference else 0.0
    short_volume = _mean([item.volume for item in bars[max(0, index - 4) : index + 1]])
    volume_dry_ratio = short_volume / volume_reference if volume_reference else 0.0

    resistance = _resistance_at(bars, index, config.breakout_lookback)
    support = _support_at(bars, index, config.support_lookback)
    lookback_start = max(0, index - config.breakout_lookback)
    high = max(item.high for item in bars[lookback_start : index + 1])
    low = min(item.low for item in bars[lookback_start : index + 1])
    range_position = (bar.close - low) / (high - low) if high > low else 0.5
    return_20d_pct = _pct_change(bar.close, bars[max(0, index - 20)].close)
    # 当日涨跌幅用**原始价**算。后复权在除权日会把分红加回去，算出来的涨幅
    # 和券商软件对不上（实测 002916 除权日最多差 1.2 个百分点），而这个数字
    # 正好和原始价 display_close 并排显示；涨跌停判定也依赖它，用复权价会在
    # 除权日误标涨停。涨跌停规则本来就是针对报价的，不是针对总回报的。
    if bar.raw_close is not None and previous.raw_close is not None:
        change_pct = _pct_change(bar.raw_close, previous.raw_close)
    else:
        change_pct = _pct_change(bar.close, previous.close)
    factor = bar.display_factor()

    evidence = {
        "波动收缩": range_pct <= config.base_max_range_pct and atr_percentile <= 0.50,
        "成交量收缩": volume_dry_ratio <= config.volume_dry_ratio,
        "趋势向上": bar.close >= ma20 >= ma60,
        "接近压力位": -0.5 <= (resistance - bar.close) / bar.close * 100.0 <= config.ready_distance_pct,
        "放量突破": bar.close > resistance * (1 + config.breakout_buffer_pct / 100.0)
        and volume_ratio >= config.breakout_volume_ratio,
    }
    return AnalysisMetrics(
        close=bar.close,
        display_close=bar.raw_close if bar.raw_close is not None else bar.close,
        change_pct=change_pct,
        ma20=ma20,
        ma60=ma60,
        atr_pct=atr_pct,
        atr_percentile=atr_percentile,
        range_pct=range_pct,
        prior_range_pct=prior_range_pct,
        volume_ratio=volume_ratio,
        volume_dry_ratio=volume_dry_ratio,
        resistance=resistance,
        support=support,
        display_resistance=resistance * factor,
        display_support=support * factor,
        distance_to_resistance_pct=(resistance - bar.close) / bar.close * 100.0,
        return_20d_pct=return_20d_pct,
        range_position=range_position,
        suspected_limit_up=_suspected_limit_up(code, change_pct),
        evidence=evidence,
    )


@dataclass(frozen=True)
class _DirectionCore:
    status: str
    label: str
    direction: str
    score: float
    clarity: float
    efficiency: float
    choppiness: float


def _direction_core(
    bars: list[Bar], index: int, config: RuleConfig, metrics: AnalysisMetrics
) -> _DirectionCore:
    bar = bars[index]
    prior_ma20 = _moving_average(bars, max(0, index - 5), 20)
    slope_pct = _pct_change(metrics.ma20, prior_ma20)
    score = 0.0
    score += 20.0 if bar.close > metrics.ma20 else -20.0
    score += 25.0 if metrics.ma20 > metrics.ma60 else -25.0
    score += _clip(slope_pct / 2.0, -1.0, 1.0) * 20.0
    score += _clip(metrics.return_20d_pct / 10.0, -1.0, 1.0) * 20.0
    score += (metrics.range_position - 0.5) * 30.0
    score = _clip(score, -100.0, 100.0)

    efficiency = _efficiency_ratio(bars, index, config.efficiency_period)
    choppiness = _choppiness(bars, index, config.efficiency_period)
    clarity = 0.55 * abs(score) + 0.30 * efficiency * 100.0 + 0.15 * (100.0 - choppiness)
    clarity = _clip(clarity, 0.0, 100.0)

    if clarity >= config.clarity_threshold and score >= 45.0:
        return _DirectionCore("CLEAR_UP", "方向清楚 · 向上", "UP", score, clarity, efficiency, choppiness)
    if clarity >= config.clarity_threshold and score <= -45.0:
        return _DirectionCore("CLEAR_DOWN", "方向清楚 · 向下", "DOWN", score, clarity, efficiency, choppiness)
    if clarity >= config.warming_threshold and abs(score) >= 25.0:
        direction = "UP" if score > 0 else "DOWN"
        label = "正在变清楚 · 偏上" if direction == "UP" else "正在变清楚 · 偏下"
        return _DirectionCore("WARMING", label, direction, score, clarity, efficiency, choppiness)
    return _DirectionCore("NOISY", "方向还吵", "NONE", score, clarity, efficiency, choppiness)


def _is_breakout(
    bars: list[Bar], index: int, config: RuleConfig
) -> tuple[bool, float, float]:
    if index < max(config.breakout_lookback, config.volume_ma_period):
        return False, 0.0, 0.0
    resistance = _resistance_at(bars, index, config.breakout_lookback)
    volume_reference = _volume_reference(bars, index, config.volume_ma_period)
    ratio = bars[index].volume / volume_reference if volume_reference else 0.0
    passed = (
        bars[index].close > resistance * (1 + config.breakout_buffer_pct / 100.0)
        and ratio >= config.breakout_volume_ratio
    )
    return passed, resistance, ratio


def _is_breakdown(bars: list[Bar], index: int, config: RuleConfig) -> tuple[bool, float]:
    support = _support_at(bars, index, config.support_lookback)
    volume_reference = _volume_reference(bars, index, config.volume_ma_period)
    ratio = bars[index].volume / volume_reference if volume_reference else 0.0
    passed = (
        bars[index].close < support * (1 - config.breakout_buffer_pct / 100.0)
        and ratio >= config.breakdown_volume_ratio
    )
    return passed, support


def _base_score(metrics: AnalysisMetrics, config: RuleConfig) -> tuple[float, dict[str, bool]]:
    checks = {
        "range": metrics.range_pct <= config.base_max_range_pct,
        "atr": metrics.atr_percentile <= 0.50,
        "volume": metrics.volume_dry_ratio <= config.volume_dry_ratio,
        "contraction": metrics.prior_range_pct > 0
        and metrics.range_pct <= metrics.prior_range_pct * 0.90,
        "near": -0.5 <= metrics.distance_to_resistance_pct <= config.ready_distance_pct,
        "trend": metrics.close >= metrics.ma20 >= metrics.ma60,
    }
    weights = {"range": 25, "atr": 20, "volume": 15, "contraction": 15, "near": 15, "trend": 10}
    return float(sum(weights[key] for key, ok in checks.items() if ok)), checks


def _assess_shape(
    bars: list[Bar], index: int, config: RuleConfig, metrics: AnalysisMetrics
) -> ShapeAssessment:
    bar = bars[index]
    factor = bar.display_factor()
    base_score, checks = _base_score(metrics, config)

    breakout, breakout_level, _ = _is_breakout(bars, index, config)
    if breakout:
        level = breakout_level * factor
        return ShapeAssessment(
            state="BREAKOUT_CONFIRMED",
            label="放量突破",
            score=max(base_score, 82.0),
            is_clear=True,
            description="收盘越过前期压力，且成交量达到确认阈值；方向信号已经出现，但追高风险也同步上升。",
            answer_now="当前是放量突破，不再是单纯搭台。",
            answer_clear="形态已清楚，但“突破清楚”不等于“适合立刻追”。",
            answer_after=f"接下来更健康的样子是：回踩 {level:.2f} 附近、量缩、收盘重新站稳；也可能直接走成 NO_RETEST。",
            breakout_date=bar.date,
            breakout_level=level,
        )

    search_start = max(
        max(config.breakout_lookback, config.volume_ma_period),
        index - config.retest_window * 2 - 2,
    )
    recent_breakout: tuple[int, float] | None = None
    for pos in range(search_start, index):
        passed, level, _ = _is_breakout(bars, pos, config)
        if passed:
            recent_breakout = (pos, level)

    if recent_breakout:
        breakout_index, level = recent_breakout
        breakout_bar = bars[breakout_index]
        since = bars[breakout_index + 1 : index + 1]
        failure_level = level * (1 - config.failure_pct / 100.0)
        if any(item.close < failure_level for item in since):
            return ShapeAssessment(
                state="FAILED_BREAKOUT",
                label="假突破 / 结构失效",
                score=min(base_score, 30.0),
                is_clear=True,
                description="此前出现放量突破，但随后收盘跌破允许的失败线。",
                answer_now="当前是突破失败，不是有效回踩确认。",
                answer_clear="形态已经清楚：原突破结构已失效。",
                answer_after=f"要修复，至少先重新站回 {level * factor:.2f}，再观察量价是否配合。",
                breakout_date=breakout_bar.date,
                breakout_level=level * factor,
            )

        confirmed_at: int | None = None
        ever_touched = False
        for pos in range(breakout_index + 1, index + 1):
            candidate = bars[pos]
            touched = (
                candidate.low <= level * (1 + config.retest_tolerance_pct / 100.0)
                and candidate.high >= level * (1 - config.retest_tolerance_pct / 100.0)
            )
            ever_touched = ever_touched or touched
            reclaimed = candidate.close >= level
            quiet = candidate.volume <= breakout_bar.volume * config.retest_volume_ratio
            if touched and reclaimed and quiet:
                confirmed_at = pos
                break

        if confirmed_at is not None:
            confirm_bar = bars[confirmed_at]
            return ShapeAssessment(
                state="RETEST_CONFIRMED",
                label="缩量回踩确认",
                score=max(base_score, 90.0),
                is_clear=True,
                description="突破后回到原压力位附近，量能低于突破日，且收盘重新站稳。",
                answer_now=f"当前处在 {confirm_bar.date} 已确认的缩量回踩结构中。",
                answer_clear="形态已清楚：这是规则定义里最完整的“突破→回踩→确认”。",
                answer_after=f"有效形态应继续守住 {level * factor:.2f}；跌破失败线 {failure_level * factor:.2f} 则作废。",
                breakout_date=breakout_bar.date,
                breakout_level=level * factor,
            )

        age = index - breakout_index
        current_touched = (
            bar.low <= level * (1 + config.retest_tolerance_pct / 100.0)
            and bar.high >= level * (1 - config.retest_tolerance_pct / 100.0)
        )
        if current_touched or ever_touched:
            return ShapeAssessment(
                state="RETESTING",
                label="回踩中 · 尚未确认",
                score=max(base_score, 68.0),
                is_clear=False,
                description="价格已回到突破位附近，但“缩量 + 收盘站回”条件尚未同时满足。",
                answer_now="当前在回踩，但确认条件还不完整。",
                answer_clear="还不够清楚；要看到回踩缩量且收盘重新站上突破位。",
                answer_after=f"若守住并收回 {level * factor:.2f}，变成 RETEST_CONFIRMED；跌破 {failure_level * factor:.2f}，变成 FAILED_BREAKOUT。",
                breakout_date=breakout_bar.date,
                breakout_level=level * factor,
            )
        if age > config.retest_window:
            return ShapeAssessment(
                state="NO_RETEST",
                label="突破后直接走 · 未给回踩",
                score=max(base_score, 78.0),
                is_clear=True,
                description="突破后在观察窗口内没有回到突破位附近，属于不给回踩的强势路径。",
                answer_now="当前是 NO_RETEST：突破后直接走掉，没有给标准回踩节点。",
                answer_clear="形态已清楚，但它回答的是“强势延续”，不是“出现低风险回踩点”。",
                answer_after=f"后续若回落，仍以 {level * factor:.2f} 为结构参考；不要把没等到回踩误当成规则失效。",
                breakout_date=breakout_bar.date,
                breakout_level=level * factor,
            )
        return ShapeAssessment(
            state="BREAKOUT_CONFIRMED",
            label="突破后等待回踩",
            score=max(base_score, 80.0),
            is_clear=True,
            description="近期已有放量突破，目前仍在回踩观察窗口内。",
            answer_now="突破已经发生，目前处于等待回踩的观察窗口。",
            answer_clear="突破方向清楚，回踩形态尚未发生。",
            answer_after=f"未来 {max(0, config.retest_window - age)} 个交易日内若缩量靠近 {level * factor:.2f} 并收回，可升级为回踩确认。",
            breakout_date=breakout_bar.date,
            breakout_level=level * factor,
        )

    # 没有近期突破可归因时，才把放量破位归为普通 DOWNSIDE_BREAK；若刚突破后
    # 跌破失败线，上面优先归为 FAILED_BREAKOUT，保留完整的状态机语义。
    breakdown, breakdown_level = _is_breakdown(bars, index, config)
    if breakdown:
        level = breakdown_level * factor
        return ShapeAssessment(
            state="DOWNSIDE_BREAK",
            label="放量跌破",
            score=min(base_score, 25.0),
            is_clear=True,
            description="收盘跌破近期支撑且成交量放大，结构向下破坏。",
            answer_now="当前是放量跌破，原有平台或支撑已经失效。",
            answer_clear="形态已经清楚，当前清楚的是风险向下释放。",
            answer_after=f"只有重新收回 {level:.2f} 并站稳，才算修复；否则应按下破结构看待。",
        )

    ready = base_score >= 65.0 and checks["near"] and checks["trend"]
    if ready:
        return ShapeAssessment(
            state="READY_TO_BREAK",
            label="平台末端 · 临界突破",
            score=base_score,
            is_clear=False,
            description="波动/量能收缩，并已靠近压力位，但收盘和成交量还没有共同确认突破。",
            answer_now="当前像平台末端，已经靠近触发线，但还没完成放量突破。",
            answer_clear="比普通横盘清楚一些，仍属于“候选形态”，不是已完成形态。",
            answer_after=f"收盘站上 {metrics.display_resistance:.2f} 且量比达到 {config.breakout_volume_ratio:.2f}，才是放量突破；否则仍可能退回平台。",
        )
    if base_score >= 55.0:
        return ShapeAssessment(
            state="BASE_FORMING",
            label="搭台 / 蓄势中",
            score=base_score,
            is_clear=False,
            description="近期振幅和/或成交量正在收缩，但尚未形成有效突破。",
            answer_now="当前最接近搭台 / 蓄势，还只是等待结构。",
            answer_clear="形态尚不清楚；平台成立不等于一定向上突破。",
            answer_after=f"向上要放量收在 {metrics.display_resistance:.2f} 之上；向下跌破 {metrics.display_support:.2f} 则平台失败。",
        )
    return ShapeAssessment(
        state="NO_STRUCTURE",
        label="无清晰结构",
        score=base_score,
        is_clear=False,
        description="当前不同时满足平台收缩、临界突破、有效突破或回踩确认条件。",
        answer_now="当前没有可被规则明确命名的干净形态。",
        answer_clear="不清楚；先等振幅/量能收缩，或等价格直接给出有效突破/跌破。",
        answer_after=f"向上清楚的最低条件是收盘突破 {metrics.display_resistance:.2f} 且量比 ≥ {config.breakout_volume_ratio:.2f}；向下则看 {metrics.display_support:.2f} 是否放量失守。",
    )


def _direction_history(
    bars: list[Bar], index: int, config: RuleConfig, code: str
) -> tuple[list[_DirectionCore], int]:
    start = minimum_bars(config) - 1
    cores: list[_DirectionCore] = []
    for pos in range(start, index + 1):
        metrics = _compute_metrics(bars, pos, config, code)
        cores.append(_direction_core(bars, pos, config, metrics))
    return cores, start


def _direction_timing(
    cores: list[_DirectionCore], start_index: int, bars: list[Bar]
) -> tuple[object, int, float | None, int]:
    current = cores[-1]
    if current.status.startswith("CLEAR"):
        pos = len(cores) - 1
        while pos > 0 and cores[pos - 1].status == current.status:
            pos -= 1
        since = bars[start_index + pos].date
        return since, len(cores) - pos, None, 0

    pos = len(cores) - 1
    while pos > 0 and not cores[pos - 1].status.startswith("CLEAR"):
        pos -= 1
    current_age = len(cores) - pos

    completed_lengths: list[int] = []
    run_start: int | None = None
    for idx, core in enumerate(cores[:-1]):
        unresolved = not core.status.startswith("CLEAR")
        if unresolved and run_start is None:
            run_start = idx
        if not unresolved and run_start is not None:
            completed_lengths.append(idx - run_start)
            run_start = None
    remaining = [length - current_age for length in completed_lengths if length >= current_age]
    estimate = statistics.median(remaining) if remaining else None
    return None, current_age, estimate, len(remaining)


def _build_direction(
    core: _DirectionCore,
    shape: ShapeAssessment,
    metrics: AnalysisMetrics,
    config: RuleConfig,
    timing: tuple[object, int, float | None, int],
) -> DirectionAssessment:
    since, run_days, remaining, sample_count = timing
    bullish_states = {"BREAKOUT_CONFIRMED", "RETEST_CONFIRMED", "NO_RETEST"}
    if shape.state in bullish_states and core.status != "CLEAR_UP":
        core = replace(
            core,
            status="CLEAR_UP",
            label="方向清楚 · 向上结构已触发",
            direction="UP",
            clarity=max(core.clarity, config.clarity_threshold + 3.0),
        )
        since = shape.breakout_date
        run_days = 1
        remaining = None
        sample_count = 0
    elif shape.state == "DOWNSIDE_BREAK" and core.status != "CLEAR_DOWN":
        core = replace(
            core,
            status="CLEAR_DOWN",
            label="方向清楚 · 向下结构已触发",
            direction="DOWN",
            clarity=max(core.clarity, config.clarity_threshold + 3.0),
        )
        since = None
        run_days = 1
        remaining = None
        sample_count = 0

    if core.status.startswith("CLEAR"):
        direction_cn = "向上" if core.direction == "UP" else "向下"
        answer_now = f"不再算“吵”：规则给出的方向是{direction_cn}，清晰度 {core.clarity:.0f}/100。"
        answer_when = f"已在 {since} 进入当前清楚状态。" if since else "本交易日刚触发清楚状态。"
        invalidation = metrics.display_support if core.direction == "UP" else metrics.display_resistance
        answer_after = f"清楚后的方向是{direction_cn}；若反向穿越关键位 {invalidation:.2f}，需要重新判定。"
    else:
        answer_now = (
            f"是，当前方向仍吵（清晰度 {core.clarity:.0f}/100）。"
            if core.status == "NOISY"
            else f"还没完全清楚，目前只是{core.label}（清晰度 {core.clarity:.0f}/100）。"
        )
        history_hint = ""
        if remaining is not None and sample_count >= 3:
            history_hint = f"；历史同类未决段剩余中位数约 {remaining:.0f} 个交易日（{sample_count} 个样本，仅作节奏参考）"
        answer_when = (
            f"无法诚实给出某个日期。最早下一交易日也可能变清楚：向上需收盘突破 "
            f"{metrics.display_resistance:.2f} 且量比 ≥ {config.breakout_volume_ratio:.2f}；"
            f"向下需收盘跌破 {metrics.display_support:.2f} 且量比 ≥ {config.breakdown_volume_ratio:.2f}{history_hint}。"
        )
        if core.direction == "UP":
            bias = "现有证据偏上，但未确认"
        elif core.direction == "DOWN":
            bias = "现有证据偏下，但未确认"
        else:
            bias = "现有证据没有稳定偏向"
        answer_after = f"清楚后只会落入两类：放量上破则向上，放量下破则向下；{bias}。"

    return DirectionAssessment(
        status=core.status,
        label=core.label,
        direction=core.direction,
        score=core.score,
        clarity=core.clarity,
        efficiency=core.efficiency,
        choppiness=core.choppiness,
        since=since if hasattr(since, "isoformat") else None,
        current_run_days=run_days,
        historical_remaining_days=remaining,
        historical_sample_count=sample_count,
        answer_now=answer_now,
        answer_when=answer_when,
        answer_after=answer_after,
    )


def analyze_at(
    bars: list[Bar],
    config: RuleConfig,
    *,
    code: str = "000001.SZ",
    index: int | None = None,
) -> tuple[AnalysisMetrics, _DirectionCore, ShapeAssessment]:
    """只使用 index 当日及以前的数据做一次 point-in-time 判断。"""

    config.validate()
    pos = len(bars) - 1 if index is None else index
    if pos < minimum_bars(config) - 1:
        raise ValueError(f"至少需要 {minimum_bars(config)} 根日 K，当前只有 {pos + 1} 根")
    metrics = _compute_metrics(bars, pos, config, code)
    direction = _direction_core(bars, pos, config, metrics)
    shape = _assess_shape(bars, pos, config, metrics)
    return metrics, direction, shape


def analyze_series(data: MarketData, config: RuleConfig) -> AnalysisResult:
    bars = data.bars
    if len(bars) < minimum_bars(config):
        raise ValueError(
            f"有效数据不足：规则至少需要 {minimum_bars(config)} 根日 K，实际 {len(bars)} 根。"
            "请把数据起始日期再往前移。"
        )
    index = len(bars) - 1
    metrics, core, shape = analyze_at(bars, config, code=data.code, index=index)
    cores, history_start = _direction_history(bars, index, config, data.code)
    timing = _direction_timing(cores, history_start, bars)
    direction = _build_direction(core, shape, metrics, config, timing)

    triggers = [
        f"向上清楚：收盘 > {metrics.display_resistance:.2f}，且成交量 / 前20日均量 ≥ {config.breakout_volume_ratio:.2f}",
        f"向下清楚：收盘 < {metrics.display_support:.2f}，且成交量 / 前20日均量 ≥ {config.breakdown_volume_ratio:.2f}",
    ]
    if shape.breakout_level is not None:
        triggers.append(
            f"回踩确认：触及突破位 {shape.breakout_level:.2f} ±{config.retest_tolerance_pct:.1f}%，"
            f"成交量 ≤ 突破日 {config.retest_volume_ratio:.0%}，收盘重新站回"
        )
    warnings = list(data.warnings)
    if (bars[0].date - data.requested_start).days > 14:
        warnings.append(
            f"请求从 {data.requested_start} 开始，实际首根日 K 为 {bars[0].date}；"
            "可能是上市时间较晚或数据源未覆盖完整。"
        )
    if bars[-1].date < data.requested_end:
        warnings.append(
            f"请求分析到 {data.requested_end}，实际最新交易日为 {bars[-1].date}；报告不补造缺失行情。"
        )
    if metrics.suspected_limit_up:
        warnings.append("最新交易日疑似涨停；即使结构突破，次日也存在无法按理想价格成交的风险。")
    if data.adjustment != "hfq":
        warnings.append("本次未使用后复权数据，历史逐日回放可能受除权口径影响。")

    return AnalysisResult(
        code=data.code,
        name=data.name,
        as_of=bars[-1].date,
        requested_end=data.requested_end,
        data_start=bars[0].date,
        bar_count=len(bars),
        source=data.source,
        adjustment=data.adjustment,
        direction=direction,
        shape=shape,
        metrics=metrics,
        next_triggers=tuple(triggers),
        warnings=tuple(dict.fromkeys(warnings)),
        config=config,
    )
