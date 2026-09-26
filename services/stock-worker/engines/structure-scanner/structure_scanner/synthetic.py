"""确定性的合成 K 线，只用于规则自检和单元测试。"""

from __future__ import annotations

import datetime as dt
import math

from .models import Bar


def _trading_dates(count: int, start: dt.date = dt.date(2025, 1, 2)) -> list[dt.date]:
    dates: list[dt.date] = []
    cursor = start
    while len(dates) < count:
        if cursor.weekday() < 5:
            dates.append(cursor)
        cursor += dt.timedelta(days=1)
    return dates


def _bar(date: dt.date, close: float, volume: float, spread: float = 0.7) -> Bar:
    open_price = close - 0.12
    return Bar(
        date=date,
        open=open_price,
        close=close,
        high=close + spread,
        low=close - spread,
        volume=volume,
        raw_open=open_price,
        raw_close=close,
        raw_high=close + spread,
        raw_low=close - spread,
    )


def base_series() -> list[Bar]:
    dates = _trading_dates(125)
    bars: list[Bar] = []
    for index in range(100):
        close = 96.0 + index * 0.105 + math.sin(index / 4.0) * 0.25
        bars.append(_bar(dates[index], close, 1050 + (index % 7) * 25, 0.75))
    anchor = bars[-1].close + 0.2
    for offset in range(25):
        close = anchor + math.sin(offset / 2.2) * 0.34 + offset * 0.008
        volume = 900 - offset * 17
        bars.append(_bar(dates[100 + offset], close, volume, 0.42))
    return bars


def breakout_series() -> list[Bar]:
    bars = base_series()
    date = _trading_dates(126)[-1]
    level = max(item.high for item in bars[-20:])
    bars.append(_bar(date, level * 1.018, 2600, 0.55))
    return bars


def retest_confirmed_series() -> list[Bar]:
    bars = breakout_series()
    dates = _trading_dates(128)
    level = max(item.high for item in bars[-21:-1])
    bars.append(_bar(dates[-2], level * 1.025, 1050, 0.50))
    confirm = _bar(dates[-1], level * 1.004, 900, 0.55)
    bars.append(
        Bar(
            date=confirm.date,
            open=level * 0.998,
            close=confirm.close,
            high=level * 1.010,
            low=level * 0.994,
            volume=confirm.volume,
            raw_open=level * 0.998,
            raw_close=confirm.close,
            raw_high=level * 1.010,
            raw_low=level * 0.994,
        )
    )
    return bars


def no_retest_series() -> list[Bar]:
    bars = breakout_series()
    dates = _trading_dates(len(bars) + 12)
    close = bars[-1].close
    for offset in range(12):
        close *= 1.006
        bars.append(_bar(dates[len(bars)], close, 850 + offset * 8, 0.35))
    return bars


def failed_breakout_series() -> list[Bar]:
    bars = breakout_series()
    dates = _trading_dates(len(bars) + 2)
    level = max(item.high for item in bars[-21:-1])
    bars.append(_bar(dates[len(bars)], level * 0.958, 2200, 0.7))
    return bars

