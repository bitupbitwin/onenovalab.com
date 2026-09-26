"""把 StructureScanner（同级目录 01）的规则型结构判定接成一个 Agent 工具。

和这里其他工具的区别：`get_indicators` 返回的是一串指标数值，怎么解读全靠 LLM；
本工具返回的是**确定性状态机输出**——同样的代码和日期，永远得到同样的状态名、
同样的关键价位、同样的触发条件。它的作用是给技术分析师一条硬约束，而不是又一份
可以自由发挥的素材。

依赖：只用它的 `structure_scanner` 包，该包是纯标准库实现，不给本项目引入任何新依赖，
也不需要 API Key。那边保持可独立运行，这里只是把它当库用。
"""

from __future__ import annotations

import datetime as dt
import os
import sys
from pathlib import Path
from typing import Annotated

from langchain_core.tools import tool


# 用户可以用这个环境变量指向 StructureScanner 项目目录（即包含 structure_scanner/ 的那一层）。
STRUCTURE_SCANNER_PATH_ENV = "STRUCTURE_SCANNER_PATH"

# 规则至少需要 74 根日 K（见 structure_scanner.engine.minimum_bars），3 年日历日
# 约 720 个交易日，留足冗余；这个窗口刻意不开放给 LLM 调节，避免它把其他工具的
# look_back_days=30 顺手传进来导致样本不足。
_HISTORY_DAYS = 3 * 365

_VALID_PRESETS = ("balanced", "sensitive", "conservative")


def _locate_project() -> Path | None:
    """找到 StructureScanner 项目目录：先看环境变量，再扫本项目的同级目录。

    **不要按目录编号（`06-*`）去找。** 同级这批目录的编号会随排序调整而重排，
    真按编号写死，哪天一改名这里就静默断掉——工具只会开始返回
    "[结构分析不可用]"，报告照常生成，没人会注意到硬约束已经没了。
    认包名 `structure_scanner/` 才是稳的：那是它真正的身份。
    """

    explicit = os.getenv(STRUCTURE_SCANNER_PATH_ENV)
    if explicit:
        candidate = Path(explicit).expanduser()
        return candidate if (candidate / "structure_scanner" / "__init__.py").exists() else None

    # <本项目>/tradingagents/agents/utils/structure_tools.py -> parents[3] == 项目根目录
    repo_root = Path(__file__).resolve().parents[3]
    for sibling in sorted(repo_root.parent.iterdir()):
        if not sibling.is_dir() or sibling == repo_root:
            continue
        if (sibling / "structure_scanner" / "__init__.py").exists():
            return sibling
    return None


def _import_scanner():
    """惰性导入。项目不在时抛 ImportError，绝不让 agent_utils 的导入链跟着挂掉。"""

    try:
        from structure_scanner import data as scanner_data  # noqa: F401
    except ImportError:
        project = _locate_project()
        if project is None:
            raise ImportError(
                "没有找到 StructureScanner。请把它放在本项目的同级目录，"
                f"或设置环境变量 {STRUCTURE_SCANNER_PATH_ENV} 指向该项目目录。"
            ) from None
        if str(project) not in sys.path:
            sys.path.insert(0, str(project))

    from structure_scanner.data import FetchError, fetch_market_data, normalize_code
    from structure_scanner.engine import analyze_series, minimum_bars
    from structure_scanner.models import RuleConfig

    return FetchError, fetch_market_data, normalize_code, analyze_series, minimum_bars, RuleConfig


def _cache_dir() -> Path:
    """行情缓存放进本项目自己的 cache 目录，不往 StructureScanner 的工作目录里写东西。"""

    try:
        from tradingagents.dataflows.config import get_config

        base = get_config().get("data_cache_dir")
    except Exception:
        base = None
    if not base:
        base = Path.home() / ".tradingagents" / "cache"
    return Path(base) / "structure"


def _parse_date(value: str) -> dt.date:
    return dt.datetime.strptime(str(value).strip()[:10], "%Y-%m-%d").date()


def _yes_no(flag: bool) -> str:
    return "是" if flag else "否"


def _render(result, preset: str) -> str:
    metrics = result.metrics
    direction = result.direction
    shape = result.shape

    name = f"{result.name} " if result.name else ""
    run = f"，已持续 {direction.current_run_days} 个交易日" if direction.current_run_days else ""

    lines = [
        "【结构事实 · 确定性规则输出，非模型推断】",
        f"标的：{name}{result.code}",
        f"判定日：{result.as_of}（请求到 {result.requested_end}） | 数据源：{result.source} | "
        f"价格口径：{result.adjustment} | {result.bar_count} 根日 K | 规则预设：{preset}",
        "",
        f"方向：{direction.label}（清晰度 {direction.clarity:.0f}/100，方向分 {direction.score:+.0f}{run}）",
        f"形态：{shape.state} {shape.label}（结构分 {shape.score:.0f}/100）",
        "",
        "关键价位（已换算回最新交易日的原始报价口径）",
        f"- 最新收盘 {metrics.display_close:.2f}（当日 {metrics.change_pct:+.2f}%）",
        f"- 压力 {metrics.display_resistance:.2f} | 支撑 {metrics.display_support:.2f} | "
        f"距压力 {metrics.distance_to_resistance_pct:+.2f}%",
        "",
        "量价与波动",
        f"- 当前量比 {metrics.volume_ratio:.2f} | 5日量/前20日均量 {metrics.volume_dry_ratio:.2f}",
        f"- 近窗振幅 {metrics.range_pct:.2f}%（前一窗口 {metrics.prior_range_pct:.2f}%）",
        f"- ATR% {metrics.atr_pct:.2f}（近60日分位 {metrics.atr_percentile:.0%}）",
        f"- 20日收益 {metrics.return_20d_pct:+.2f}% | 趋势效率 {direction.efficiency:.2f} | "
        f"Choppiness {direction.choppiness:.1f}",
        "",
        "规则条件核对",
    ]
    lines.extend(f"- {label}：{_yes_no(ok)}" for label, ok in metrics.evidence.items())

    lines.extend(["", "下一节点触发条件（这是本工具唯一承认的“方向变清楚”的定义）"])
    lines.extend(f"- {trigger}" for trigger in result.next_triggers)

    lines.extend(
        [
            "",
            "六问直答",
            f"- 方向(a) 现在还吵吗：{direction.answer_now}",
            f"- 方向(b) 什么时候清楚：{direction.answer_when}",
            f"- 方向(c) 清楚后向哪：{direction.answer_after}",
            f"- 形态(a) 当前什么形态：{shape.answer_now}",
            f"- 形态(b) 形态够清楚吗：{shape.answer_clear}",
            f"- 形态(c) 清楚后什么样：{shape.answer_after}",
        ]
    )

    if result.warnings:
        lines.append("")
        lines.append("数据与可执行性提示")
        lines.extend(f"- {warning}" for warning in result.warnings)

    lines.extend(
        [
            "",
            "【使用约束】以上为规则引擎的确定性输出，同一输入必得同一结果，不是预测。"
            "撰写技术分析报告时，不得改写这里的状态名、关键价位或触发条件；"
            "若你依据其他指标得出的结论与之冲突，请显式写明分歧点及理由，而不是直接覆盖。"
            "特别注意：状态为 NO_STRUCTURE / BASE_FORMING / READY_TO_BREAK 时，"
            "不得声称“已经突破”；未出现 RETEST_CONFIRMED 时，不得声称“回踩已确认”。",
        ]
    )
    return "\n".join(lines)


@tool
def get_structure_state(
    symbol: Annotated[str, "6-digit A-stock code (e.g. 002916). Must be numeric, NOT company name or Chinese text"],
    curr_date: Annotated[str, "The current trading date you are analyzing, YYYY-mm-dd"],
    preset: Annotated[str, "Rule strictness: balanced (default) / sensitive / conservative"] = "balanced",
) -> str:
    """
    Deterministic price-structure state for an A-share stock: base-building, breakout,
    retest, or failure — plus the exact price and volume conditions required for the
    next state change.

    Unlike get_indicators (which returns raw numbers for you to interpret), this is a
    rule engine: the same symbol and date always produce the same state, the same
    support/resistance levels, and the same trigger conditions. Treat its output as a
    hard constraint your report must not contradict.

    Call this once per stock, in addition to get_stock_data and get_indicators,
    whenever you need to say whether the trend is decided or still choppy, whether the
    stock is consolidating, breaking out, or retesting, and what exactly has to happen
    next for the direction to become clear.

    Args:
        symbol (str): 6-digit A-stock code, e.g. 002916, 688766. A-shares only.
        curr_date (str): Analysis date, YYYY-mm-dd. Only data up to this date is used.
        preset (str): 'balanced' (default), 'sensitive' (more signals), or
            'conservative' (stricter confirmation).
    Returns:
        str: A Chinese fact block: direction clarity, structure state and score, key
        levels, rule checklist, and the next trigger conditions.
    """
    try:
        (
            FetchError,
            fetch_market_data,
            normalize_code,
            analyze_series,
            minimum_bars,
            RuleConfig,
        ) = _import_scanner()
    except ImportError as exc:
        return f"[结构分析不可用] {exc}"

    preset = str(preset or "balanced").strip().lower()
    if preset not in _VALID_PRESETS:
        preset = "balanced"

    try:
        code = normalize_code(symbol)
    except ValueError as exc:
        return (
            f"[结构分析不可用] {exc}（本工具只支持 A 股 6 位代码，"
            f"港股/美股请改用 get_stock_data 与 get_indicators）"
        )

    try:
        end = _parse_date(curr_date)
    except ValueError:
        return f"[结构分析不可用] curr_date 应为 YYYY-mm-dd 格式，收到：{curr_date!r}"

    config = RuleConfig.from_preset(preset)
    start = end - dt.timedelta(days=_HISTORY_DAYS)

    cache_dir = _cache_dir()
    try:
        cache_dir.mkdir(parents=True, exist_ok=True)
    except OSError:
        pass

    try:
        data = fetch_market_data(code, start, end, cache_dir=cache_dir, allow_cache=True)
    except FetchError as exc:
        return f"[结构分析不可用] 行情获取失败：{exc}"
    except Exception as exc:  # noqa: BLE001
        # 工具边界：抛出去会中断整条 agent 链，一只票拿不到行情不该让整篇报告失败。
        # 这里换成一句模型读得懂的话，让它带着 [数据缺失] 继续写。
        return f"[结构分析不可用] 行情获取异常（{type(exc).__name__}）：{exc}"

    try:
        result = analyze_series(data, config)
    except ValueError as exc:
        return (
            f"[结构分析不可用] {exc}"
            f"（规则至少需要 {minimum_bars(config)} 根日 K，{code} 在 {end} 之前只有 {len(data.bars)} 根，"
            "通常说明是次新股或停牌过久）"
        )
    except Exception as exc:  # noqa: BLE001 - 同上，工具不得把异常抛回 agent
        return f"[结构分析不可用] 规则计算异常（{type(exc).__name__}）：{exc}"

    try:
        return _render(result, preset)
    except Exception as exc:  # noqa: BLE001 - 同上
        return f"[结构分析不可用] 结果渲染异常（{type(exc).__name__}）：{exc}"
