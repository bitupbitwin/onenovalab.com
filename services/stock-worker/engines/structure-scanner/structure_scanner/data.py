"""A 股日 K 获取、后复权/原始价格合并与本地缓存。"""

from __future__ import annotations

import csv
import datetime as dt
import io
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Callable

from .models import Bar, MarketData

TENCENT_KLINE_URL = "http://web.ifzq.gtimg.cn/appstock/app/fqkline/get"
EASTMONEY_KLINE_URL = "https://push2his.eastmoney.com/api/qt/stock/kline/get"
EASTMONEY_UT = "fa5fd1943c7b386f172d6893dbfba10b"
BROWSER_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)


class FetchError(RuntimeError):
    """行情源不可用或返回格式不合法。"""


def normalize_code(raw: str) -> str:
    value = raw.strip().upper().replace(" ", "")
    match = re.fullmatch(r"(?:(SH|SZ|BJ))?(\d{6})(?:\.(SH|SZ|BJ))?", value)
    if not match:
        raise ValueError("请输入 6 位股票代码，例如 002916 或 688766.SH")
    prefix, digits, suffix = match.groups()
    market = suffix or prefix
    if not market:
        # 920 必须排在 "9" 之前判断：9 开头本来是给上交所 B 股（900xxx）的，
        # 而 920xxx 是北交所新号段。归错交易所不是小事——腾讯会被请求成
        # sh920002、东财被请求成 1.920002，两边都查无此股，整只票直接取不到行情；
        # 而且涨跌停阈值会按主板 10% 判，北交所实际是 30%，中间 20 个点全被误标涨停。
        if digits.startswith("920"):
            market = "BJ"
        elif digits.startswith(("6", "9")):
            market = "SH"
        elif digits.startswith(("4", "8")):
            market = "BJ"
        else:
            market = "SZ"
    return f"{digits}.{market}"


def tencent_symbol(code: str) -> str:
    normalized = normalize_code(code)
    digits, market = normalized.split(".")
    return f"{market.lower()}{digits}"


def eastmoney_secid(code: str) -> str:
    normalized = normalize_code(code)
    digits, market = normalized.split(".")
    market_id = {"SH": "1", "SZ": "0", "BJ": "0"}[market]
    return f"{market_id}.{digits}"


def _fetch_text(
    url: str,
    *,
    params: dict[str, Any],
    referer: str,
    timeout: int = 20,
) -> str:
    request_url = f"{url}?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(
        request_url,
        headers={"User-Agent": BROWSER_UA, "Accept": "*/*", "Referer": referer},
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.read().decode("utf-8", errors="replace")
    except Exception as exc:  # noqa: BLE001 - 统一转成可降级的错误
        raise FetchError(f"{type(exc).__name__}: {exc}") from exc


def _fetch_json(
    url: str,
    *,
    params: dict[str, Any],
    referer: str,
) -> dict[str, Any]:
    text = _fetch_text(url, params=params, referer=referer)
    try:
        return json.loads(text)
    except json.JSONDecodeError as exc:
        raise FetchError(f"行情源返回的不是 JSON: {text[:120]!r}") from exc


def _parse_row(row: list[Any] | tuple[Any, ...]) -> Bar | None:
    try:
        return Bar(
            date=dt.date.fromisoformat(str(row[0])),
            open=float(row[1]),
            close=float(row[2]),
            high=float(row[3]),
            low=float(row[4]),
            volume=float(row[5]),
        )
    except (ValueError, TypeError, IndexError):
        return None


def _fetch_tencent(
    code: str,
    start: dt.date,
    end: dt.date,
    adjustment: str,
) -> tuple[list[Bar], str, str]:
    symbol = tencent_symbol(code)
    suffix = "" if adjustment == "raw" else adjustment
    preferred_key = "day" if adjustment == "raw" else f"{adjustment}day"
    # 腾讯实际上最多只回约 640 根，即使 count 写 1000；长区间若一次请求会静默
    # 丢掉最早部分。按 540 个自然日分块，保证每块远低于上限，再按日期合并。
    collected: dict[dt.date, Bar] = {}
    name = ""
    actual_adjustments: set[str] = set()
    cursor = start
    while cursor <= end:
        chunk_end = min(end, cursor + dt.timedelta(days=539))
        # raw 模式也必须保留最后一个空字段（尾逗号），否则腾讯返回空节点。
        param_parts = [symbol, "day", cursor.isoformat(), chunk_end.isoformat(), "1000", suffix]
        text = _fetch_text(
            TENCENT_KLINE_URL,
            params={"_var": "kline_day", "param": ",".join(param_parts)},
            referer="https://gu.qq.com/",
        )
        cleaned = text.replace("kline_day=", "", 1)
        try:
            payload = json.loads(cleaned)
        except json.JSONDecodeError as exc:
            raise FetchError(f"腾讯行情返回格式异常: {text[:120]!r}") from exc
        node = (payload.get("data") or {}).get(symbol) or {}
        preferred_rows = node.get(preferred_key) or []
        rows = preferred_rows or node.get("day") or []
        if rows:
            actual_adjustments.add(adjustment if preferred_rows else "raw")
        for row in rows:
            bar = _parse_row(row)
            if bar is not None:
                collected[bar.date] = bar
        qt = node.get("qt") or {}
        quote = qt.get(symbol) or []
        if not name and len(quote) > 1:
            name = str(quote[1])
        cursor = chunk_end + dt.timedelta(days=1)

    if not collected:
        raise FetchError("腾讯行情返回空 K 线")
    if len(actual_adjustments) > 1:
        # 有的块给了后复权、有的块只给了原始价。把它们拼成一条序列，等于在某个日期
        # 上凭空接出一道价格跳空——规则引擎会把它当成真实的突破或跌破。宁可失败让
        # 东财兜底，也不能返回混了两种价格口径的数据。
        raise FetchError(
            f"腾讯分块返回的价格口径不一致（{sorted(actual_adjustments)}），拒绝拼接"
        )
    actual_adjustment = adjustment if actual_adjustments == {adjustment} else "raw"
    return sorted(collected.values(), key=lambda item: item.date), name, actual_adjustment


def _fetch_eastmoney(
    code: str,
    start: dt.date,
    end: dt.date,
    adjustment: str,
) -> tuple[list[Bar], str, str]:
    fqt = {"raw": "0", "qfq": "1", "hfq": "2"}[adjustment]
    payload = _fetch_json(
        EASTMONEY_KLINE_URL,
        params={
            "secid": eastmoney_secid(code),
            "fields1": "f1,f2,f3,f4,f5,f6",
            "fields2": "f51,f52,f53,f54,f55,f56,f57",
            "klt": "101",
            "fqt": fqt,
            "beg": start.strftime("%Y%m%d"),
            "end": end.strftime("%Y%m%d"),
            "lmt": "5000",
            "ut": EASTMONEY_UT,
        },
        referer="https://quote.eastmoney.com/center/gridlist.html",
    )
    data = payload.get("data") or {}
    bars: list[Bar] = []
    for raw in data.get("klines") or []:
        bar = _parse_row(str(raw).split(","))
        if bar is not None:
            bars.append(bar)
    if not bars:
        raise FetchError("东方财富返回空 K 线")
    return sorted(bars, key=lambda item: item.date), str(data.get("name") or ""), adjustment


def _cache_path(
    cache_dir: Path,
    code: str,
    start: dt.date,
    end: dt.date,
    adjustment: str,
) -> Path:
    safe_code = normalize_code(code).replace(".", "-")
    return cache_dir / f"{safe_code}_{adjustment}_{start:%Y%m%d}_{end:%Y%m%d}.csv"


def _write_cache(path: Path, bars: list[Bar], name: str, source: str, adjustment: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        handle.write(
            f"# cache_version=2\n# name={name}\n# source={source}\n# adjustment={adjustment}\n"
        )
        writer = csv.writer(handle)
        writer.writerow(["date", "open", "close", "high", "low", "volume"])
        for bar in bars:
            writer.writerow([bar.date, bar.open, bar.close, bar.high, bar.low, bar.volume])


def _read_cache(path: Path) -> tuple[list[Bar], str, str, str]:
    text = path.read_text(encoding="utf-8-sig")
    meta: dict[str, str] = {}
    body: list[str] = []
    for line in text.splitlines():
        if line.startswith("# ") and "=" in line:
            key, value = line[2:].split("=", 1)
            meta[key] = value
        elif not line.startswith("#"):
            body.append(line)
    bars = parse_csv_text("\n".join(body))
    return bars, meta.get("name", ""), meta.get("source", "cache"), meta.get("adjustment", "raw")


def _cache_usable(path: Path, bars: list[Bar], today: dt.date) -> tuple[bool, list[str]]:
    """判断一份缓存还能不能用。

    盘中抓到的当天那根 K 线是**半根**：开盘价是真的，收盘价只是此刻的最新价，
    成交量也只累计到现在。它一旦被写进缓存，文件名里的区间不变，就会被永远复用，
    于是一根盘中半根 K 被当成历史事实喂给规则引擎——报告里完全看不出来。

    用文件的写入时间当"抓取日"：
    - 缓存里最后一根 K 早于写入日 → 写入时它已经收盘，数据是定的，随便复用；
    - 否则只在**同一天内**复用，并明确告警最后一根可能是盘中数据；跨天直接作废重抓。
    """

    if not bars:
        return False, []
    try:
        written = dt.date.fromtimestamp(path.stat().st_mtime)
    except OSError:
        return False, []
    if bars[-1].date < written:
        return True, []
    if written == today:
        return True, [
            f"缓存写于今天，最后一根 K（{bars[-1].date}）可能是盘中未收盘数据；"
            "收盘后重跑或取消勾选“启用本地缓存”可获得定稿行情。"
        ]
    return False, []


def _fetch_with_cache(
    code: str,
    start: dt.date,
    end: dt.date,
    adjustment: str,
    cache_dir: Path,
    allow_cache: bool,
) -> tuple[list[Bar], str, str, str, list[str]]:
    path = _cache_path(cache_dir, code, start, end, adjustment)
    # v1 缓存可能来自腾讯未分块的请求，长区间会静默缺失早期数据，必须作废重抓。
    if allow_cache and path.exists() and "# cache_version=2" in path.read_text(
        encoding="utf-8-sig", errors="replace"
    )[:200]:
        bars, name, source, actual = _read_cache(path)
        usable, cache_warnings = _cache_usable(path, bars, dt.date.today())
        if usable:
            return bars, name, f"本地缓存（原始源：{source}）", actual, cache_warnings

    errors: list[str] = []
    fetchers: tuple[tuple[str, Callable[..., tuple[list[Bar], str, str]]], ...] = (
        ("腾讯", _fetch_tencent),
        ("东方财富", _fetch_eastmoney),
    )
    for label, fetcher in fetchers:
        try:
            bars, name, actual = fetcher(code, start, end, adjustment)
            if allow_cache:
                _write_cache(path, bars, name, label, actual)
            warnings = []
            if actual != adjustment:
                warnings.append(f"{label} 未返回 {adjustment} 数据，本次实际使用 {actual}")
            return bars, name, label, actual, warnings
        except FetchError as exc:
            errors.append(f"{label}: {exc}")

    if allow_cache:
        safe_code = normalize_code(code).replace(".", "-")
        candidates = sorted(
            cache_dir.glob(f"{safe_code}_{adjustment}_*.csv"),
            key=lambda item: item.stat().st_mtime,
            reverse=True,
        )
        if candidates:
            bars, name, source, actual = _read_cache(candidates[0])
            clipped = [bar for bar in bars if start <= bar.date <= end]
            if clipped:
                # 必须是 list：调用方 fetch_market_data 会往这份 warnings 上
                # append/extend，返回 tuple 会在断网降级时抛 AttributeError，
                # 正好把唯一的兜底路径打断。
                return (
                    clipped,
                    name,
                    f"过期缓存（原始源：{source}）",
                    actual,
                    ["实时行情源不可用，已降级到最近缓存；请核对数据截止日。"],
                )
    raise FetchError("K 线抓取失败：" + " | ".join(errors))


def _merge_adjusted_and_raw(adjusted: list[Bar], raw: list[Bar]) -> list[Bar]:
    raw_by_date = {bar.date: bar for bar in raw}
    merged: list[Bar] = []
    for bar in adjusted:
        raw_bar = raw_by_date.get(bar.date)
        merged.append(
            Bar(
                date=bar.date,
                open=bar.open,
                close=bar.close,
                high=bar.high,
                low=bar.low,
                volume=bar.volume,
                raw_open=raw_bar.open if raw_bar else None,
                raw_close=raw_bar.close if raw_bar else None,
                raw_high=raw_bar.high if raw_bar else None,
                raw_low=raw_bar.low if raw_bar else None,
            )
        )
    return merged


def fetch_market_data(
    code: str,
    start: dt.date,
    end: dt.date,
    *,
    cache_dir: str | Path = "data/cache",
    allow_cache: bool = True,
    adjustment: str = "hfq",
) -> MarketData:
    """抓取分析价格（默认后复权）与展示用原始价格。

    后复权用于逐日回放，避免前复权价格在未来除权后被追溯改写；关键价位再换算回
    最新交易日的真实报价口径。
    """

    normalized = normalize_code(code)
    if start >= end:
        raise ValueError("数据起始日期必须早于分析日期")
    if adjustment not in {"hfq", "qfq", "raw"}:
        raise ValueError("adjustment 只能是 hfq/qfq/raw")
    cache_path = Path(cache_dir)
    adjusted, name, source, actual, warnings = _fetch_with_cache(
        normalized, start, end, adjustment, cache_path, allow_cache
    )
    raw = adjusted
    if actual != "raw":
        try:
            raw, raw_name, raw_source, _, raw_warnings = _fetch_with_cache(
                normalized, start, end, "raw", cache_path, allow_cache
            )
            name = name or raw_name
            source = source if source == raw_source else f"{source} + {raw_source}原始价"
            warnings.extend(raw_warnings)
        except FetchError as exc:
            warnings.append(f"原始价格抓取失败，关键价位暂按复权口径显示：{exc}")
    merged = _merge_adjusted_and_raw(adjusted, raw)
    return MarketData(
        code=normalized,
        name=name,
        bars=merged,
        source=source,
        adjustment=actual,
        requested_start=start,
        requested_end=end,
        warnings=tuple(warnings),
    )


def parse_csv_text(text: str) -> list[Bar]:
    reader = csv.DictReader(io.StringIO(text))
    required = {"date", "open", "close", "high", "low", "volume"}
    if not reader.fieldnames or not required.issubset({name.strip() for name in reader.fieldnames}):
        raise ValueError("CSV 必须包含 date,open,close,high,low,volume")
    bars: list[Bar] = []
    for row in reader:
        try:
            bars.append(
                Bar(
                    date=dt.date.fromisoformat(row["date"].strip()),
                    open=float(row["open"]),
                    close=float(row["close"]),
                    high=float(row["high"]),
                    low=float(row["low"]),
                    volume=float(row["volume"]),
                    raw_open=float(row.get("raw_open") or row["open"]),
                    raw_close=float(row.get("raw_close") or row["close"]),
                    raw_high=float(row.get("raw_high") or row["high"]),
                    raw_low=float(row.get("raw_low") or row["low"]),
                )
            )
        except (ValueError, TypeError, KeyError) as exc:
            raise ValueError(f"CSV 第 {reader.line_num} 行无效: {exc}") from exc
    bars.sort(key=lambda item: item.date)
    deduped = {bar.date: bar for bar in bars}
    return list(sorted(deduped.values(), key=lambda item: item.date))


def load_csv(path: str | Path) -> list[Bar]:
    return parse_csv_text(Path(path).read_text(encoding="utf-8-sig"))
