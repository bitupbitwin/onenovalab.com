"""公共数据模型与可调规则参数。"""

from __future__ import annotations

import datetime as dt
from dataclasses import asdict, dataclass, field
from typing import Any


@dataclass(frozen=True)
class Bar:
    """一根日 K。

    OHLC 是用于指标计算的后复权价格；raw_* 是当日真实报价口径，专门用于展示。
    合成数据或 CSV 未提供 raw_* 时，两套价格相同。
    """

    date: dt.date
    open: float
    close: float
    high: float
    low: float
    volume: float
    raw_open: float | None = None
    raw_close: float | None = None
    raw_high: float | None = None
    raw_low: float | None = None

    def display_factor(self) -> float:
        if self.raw_close is None or self.close <= 0:
            return 1.0
        return self.raw_close / self.close

    def raw_price(self, adjusted_price: float) -> float:
        return adjusted_price * self.display_factor()


@dataclass(frozen=True)
class MarketData:
    code: str
    name: str
    bars: list[Bar]
    source: str
    adjustment: str
    requested_start: dt.date
    requested_end: dt.date
    warnings: tuple[str, ...] = ()


@dataclass
class RuleConfig:
    """规则模型参数。

    默认值是可解释的工程起点，不代表已被全 A 股样本验证。
    """

    preset: str = "balanced"
    base_window: int = 15
    breakout_lookback: int = 20
    support_lookback: int = 20
    atr_period: int = 14
    volume_ma_period: int = 20
    long_ma_period: int = 60
    efficiency_period: int = 20
    base_max_range_pct: float = 12.0
    volume_dry_ratio: float = 0.80
    ready_distance_pct: float = 3.0
    breakout_buffer_pct: float = 0.10
    breakout_volume_ratio: float = 1.50
    breakdown_volume_ratio: float = 1.20
    retest_window: int = 10
    retest_tolerance_pct: float = 1.50
    retest_volume_ratio: float = 0.60
    failure_pct: float = 3.0
    clarity_threshold: float = 60.0
    warming_threshold: float = 45.0

    @classmethod
    def from_preset(cls, preset: str) -> "RuleConfig":
        preset = preset.lower().strip()
        if preset == "sensitive":
            return cls(
                preset=preset,
                base_max_range_pct=15.0,
                volume_dry_ratio=0.90,
                ready_distance_pct=4.0,
                breakout_volume_ratio=1.30,
                clarity_threshold=55.0,
                warming_threshold=40.0,
            )
        if preset == "conservative":
            return cls(
                preset=preset,
                base_max_range_pct=10.0,
                volume_dry_ratio=0.70,
                ready_distance_pct=2.0,
                breakout_volume_ratio=1.80,
                retest_tolerance_pct=1.0,
                retest_volume_ratio=0.50,
                clarity_threshold=67.0,
                warming_threshold=52.0,
            )
        if preset != "balanced":
            raise ValueError(f"未知预设: {preset}")
        return cls()

    def validate(self) -> None:
        integer_fields = (
            "base_window",
            "breakout_lookback",
            "support_lookback",
            "atr_period",
            "volume_ma_period",
            "long_ma_period",
            "efficiency_period",
            "retest_window",
        )
        for key in integer_fields:
            if getattr(self, key) < 2:
                raise ValueError(f"{key} 必须 >= 2")
        if not 0 < self.volume_dry_ratio <= 2:
            raise ValueError("volume_dry_ratio 必须在 (0, 2] 内")
        if not 0 < self.retest_volume_ratio <= 2:
            raise ValueError("retest_volume_ratio 必须在 (0, 2] 内")
        if self.warming_threshold >= self.clarity_threshold:
            raise ValueError("warming_threshold 必须小于 clarity_threshold")

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class DirectionAssessment:
    status: str
    label: str
    direction: str
    score: float
    clarity: float
    efficiency: float
    choppiness: float
    since: dt.date | None = None
    current_run_days: int = 0
    historical_remaining_days: float | None = None
    historical_sample_count: int = 0
    answer_now: str = ""
    answer_when: str = ""
    answer_after: str = ""


@dataclass(frozen=True)
class ShapeAssessment:
    state: str
    label: str
    score: float
    is_clear: bool
    description: str
    answer_now: str
    answer_clear: str
    answer_after: str
    breakout_date: dt.date | None = None
    breakout_level: float | None = None


@dataclass(frozen=True)
class AnalysisMetrics:
    close: float
    display_close: float
    change_pct: float
    ma20: float
    ma60: float
    atr_pct: float
    atr_percentile: float
    range_pct: float
    prior_range_pct: float
    volume_ratio: float
    volume_dry_ratio: float
    resistance: float
    support: float
    display_resistance: float
    display_support: float
    distance_to_resistance_pct: float
    return_20d_pct: float
    range_position: float
    suspected_limit_up: bool
    evidence: dict[str, bool] = field(default_factory=dict)


@dataclass(frozen=True)
class AnalysisResult:
    code: str
    name: str
    as_of: dt.date
    requested_end: dt.date
    data_start: dt.date
    bar_count: int
    source: str
    adjustment: str
    direction: DirectionAssessment
    shape: ShapeAssessment
    metrics: AnalysisMetrics
    next_triggers: tuple[str, ...]
    warnings: tuple[str, ...]
    config: RuleConfig

