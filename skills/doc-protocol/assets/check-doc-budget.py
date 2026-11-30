#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""check-doc-budget — doc-protocol 体量闸（参考实现）

把 doc-protocol 的体量阈值从「提示词自律」变成「可跑的闸」：
输出结构化 JSON，越线即**退出码非零**。收尾清单第 0 步跑它；输出同时可供
会话开场注入（project-guardrails 的 `entrypoints`）消费。

用法
----
    python ~/.agents/skills/doc-protocol/assets/check-doc-budget.py --root .   # 任意仓库（cwd 为仓库根）
    python ~/.agents/skills/doc-protocol/assets/check-doc-budget.py --root D:/Code/stock-agent
    python ~/.agents/skills/doc-protocol/assets/check-doc-budget.py --config <repo>/doc-budget.json
    python ~/.agents/skills/doc-protocol/assets/check-doc-budget.py --quiet    # 只输出 JSON

退出码
------
    0  全部在预算内（可能带 warning）
    1  存在**硬越线**（violations 非空）—— 收尾时先处理，再做其余
    2  用法 / 配置错误（含 `--config` 指向的文件不存在）

`--root` 默认 cwd；`--config` 路径**相对 cwd**（不是相对 `--root`）。
`--config` 缺省时**自动发现** `<root>/doc-budget.json`（与钩子 `loadBudgetConfig` 的读取行为一致）；
root 下也没有该文件时才用 `DEFAULTS`。
⚠️ 显式给了 `--config` 就**必须指向已存在的文件** —— 不存在即 exit 2，不要当可选参数随手加；
自动发现的配置文件损坏同样 exit 2（闸是执法点，响亮失败优于静默回退默认）。

设计要点（对齐 doc-protocol 第一/三/四/五/七节）
- **热层才有硬预算**：指令文件、活账本。温/冷层只看归档线。
- **账本不变量**：活表**不得**含 `~~` 行（未完成投影）。这是唯一可机械校验的强约束。
- **软 / 硬分开**：条数、单行长度是 soft（warning）；字节、行数、死行数是 hard（violation）。
- **缺文件不是通过**：`documents[].required` 控制缺席语义 —— `true` 记 violation（典型＝
  账本载体，`--root` 指错目录时全部缺席＝假绿，2026-10-13 实证）；`"warn"` 记 warning
  （典型＝不该强制存在的指令文件）；`false` 静默跳过。
- **显式关闭某节**：`addenda` / `segmentHeader` / `archive` 可配 `"enabled": false` —— 报告标
  `disabled: true`、摘要打 `[已关闭]`，不发任何 violation / warning。给该节确实不适用的仓库用
  （如叙事型交接文档的补记 / 段头检查）。**不要靠「让 path 指向不存在的文件」来跳过**：
  那种跳过与「文件丢了」无法区分。`ledger` 是核心不变量，不可关闭。
- **派生节跟随交接文档**：`ledger` / `addenda` / `segmentHeader` 三节的检查对象就是交接文档本身，path 缺省
  为 `None`（= 跟随 `documents` 里 `id: handoff` 的那条），显式写字符串才另指文件。所以把交接文档挪到别处时
  只需覆盖 `documents[].path` 一处 —— 此前三节各有一份写死的默认路径，仓库只改 `documents` 时它们不跟过去，
  路径上没有文件就三项「未检」而闸报绿（2026-11-29 实证）。
- **未检必须可见**：账本 / 补记 / 段头 / 归档四节里，路径上的文件不存在时**既不算通过也不报错**，
  只在 JSON 里记 `exists: false`；所以人读摘要会打一行 `[未检] <节>: <路径> 不存在`。
  看到这一行先去查配置里的路径（2026-11-29 实证：默认路径漏改三处，两项检查停摆两天无人察觉）。
- 纯标准库；不写任何文件；只读。

本文件是**参考实现**，随 doc-protocol 技能分发（`assets/`）——
**不要在目标仓库里复制副本**：技能一改副本就陈旧，等于同一个脚本两个真源。
阈值/文件名差异用 `--config <repo>/doc-budget.json` 表达；默认值已是通用值，多数仓库零配置即用。
⚠️ `--root` 必须显式指向仓库根：脚本以 `--root` 解析所有相对路径，**不在仓库根跑就是假绿源**
（缺文件已记 violation，但别依赖闸来替你把 cwd 摆正）。

例外：目标仓库有 **CI / pre-commit 等独立于技能安装的消费方**时，才在仓库建**实例**，
并在文件头注明「派生自 `doc-protocol/assets/check-doc-budget.py`@<技能版本或日期>` + 该版本文件的
sha256」，技能修订时同步 —— 那是**实例**，不是无脑复制。**实例必须是技能版的超集**：
本地改动（如新增判据）必须先回流技能 `assets/`，再向下覆盖 —— 否则又是双向漂移（2026-10-16 实证）。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import unicodedata

# ---------------------------------------------------------------------------
# 默认预算（doc-protocol 通用默认；各仓库可 override 阈值）
# ---------------------------------------------------------------------------
DEFAULTS: dict = {
    # 热层文档：字节 + 行数硬预算；maxInstructions 为 standing instruction 条数
    # required：true=缺席记 violation；"warn"=缺席记 warning；false=静默跳过
    "documents": [
        {
            "id": "handoff",
            "path": ".agents/HANDOFF.md",
            "maxLines": 2000,
            "maxBytes": 512000,          # 500 KB
            "required": True,            # 账本载体缺席 = root 指错目录（假绿）
        },
        {
            "id": "instructions",
            "path": "AGENTS.md",
            "maxBytes": 61440,           # 60 KB（留 40% 余量对抗 100 KB 静默截断）
            "maxInstructions": 150,
            "required": "warn",          # 不用指令文件的仓库合法；缺席说明该面未受检
        },
    ],
    # 活账本：交接待办表
    # path 为 None = **跟随交接文档**（documents 里 id 为 handoff 的那条），由 _resolve_derived_paths 在
    # run() 开头解析 —— 交接文档的路径全文件只在 documents 里写一次。此前三节各写死一份同值路径：
    # 2026-11-28 批量替换只命中 documents 一处（匹配串带了它的缩进），其余三处仍指向旧文件，三检静默停摆
    # 而闸报绿；补齐后仍留一个口子 —— 仓库只覆盖 documents[].path 时三节不跟过去，同样三项「未检」
    # 而 exit 0（2026-11-29 实证）。显式写字符串才另指文件。
    "ledger": {
        "path": None,                    # None = 跟随交接文档
        "from": None,                    # regex；None = 文件第一个 '^## ' 标题
        "to": r"^##\s+\d{4}-\d{2}-\d{2}",  # 第一个日期段标题（含）之前
        "maxBytes": 15360,               # 15 KB（hard）
        "maxLines": 40,                  # 含表头（hard）
        "maxItems": 30,                  # 活跃条数（soft）
        "maxRowBytes": 600,              # 单行（soft）
        "forbidCompleted": True,         # 活表不得含 '~~'（hard 不变量）
    },
    # 段内补记：**只从段头**取（`## YYYY-MM-DD(第N段补记M)…`），按「第N段」归组
    "addenda": {
        "path": None,                    # None = 跟随交接文档
        "maxPerSegment": 3,              # hard
        "datePattern": r"^##\s+\d{4}-\d{2}-\d{2}",
        "basePattern": r"第[\d一二三四五六七八九十百千零]+段",
        "countPattern": r"补记\s*(\d+)",
    },
    # 归档冷层：单片上限
    "archive": {
        "dir": ".agents/archive",
        "maxFileBytes": 512000,          # 单片 500 KB（hard）
        "globSuffix": ".md",
    },
    # 段头格式（soft 提醒）
    "segmentHeader": {
        "match": r"^##\s+\d{4}-\d{2}-\d{2}",
        "expected": r"^##\s+\d{4}-\d{2}-\d{2}\(第[\d一二三四五六七八九十百千零]+段",
        "path": None,                    # None = 跟随交接文档
    },
}

STATUS_SYMBOLS = ("🔴", "🟡", "⏳", "✅", "❌")
# emoji 及变体选择符，用于近似计算「显示宽度」之外的字符数；这里只用 Python len()
_TABLE_ROW = re.compile(r"^\s*\|.*\|\s*$")
_TABLE_SEP = re.compile(r"^\s*\|[\s:|-]+\|\s*$")
_HEADING = re.compile(r"^#{1,6}\s")
_LIST_ITEM = re.compile(r"^\s*(?:[-*+]|\d+\.)\s+\S")
_FENCE = re.compile(r"^\s*(```|~~~)")


# ---------------------------------------------------------------------------
# 工具
# ---------------------------------------------------------------------------
def _deep_merge(base: dict, override: dict) -> dict:
    out = dict(base)
    for k, v in (override or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = _deep_merge(out[k], v)
        else:
            out[k] = v
    return out


def _read(path: str):
    """返回 (text, bytes_len, lines) 或 None（不存在 / 读不了）。"""
    if not os.path.isfile(path):
        return None
    with open(path, "rb") as fh:
        raw = fh.read()
    text = raw.decode("utf-8", errors="replace")
    return text, len(raw), text.split("\n")


def _bytes(s: str) -> int:
    return len(s.encode("utf-8"))


def _cell0(row: str) -> str:
    parts = row.split("|")
    if parts and parts[0].strip() == "":
        parts = parts[1:]
    if parts and parts[-1].strip() == "":
        parts = parts[:-1]
    return parts[0].strip() if parts else ""


def _header_index(lines):
    """表头行 = 紧邻表头分隔行之前的那一行；无分隔行则 -1。

    表头不是数据 —— 不排除它会让 `rows` 与 `noStatusRows` 各多 1
    （「状态 | 事项 | …」既不是待办，也不含状态符号）。
    """
    for i, ln in enumerate(lines):
        if _TABLE_SEP.match(ln):
            return i - 1 if i - 1 >= 0 else -1
    return -1


def _iter_table_rows(lines):
    """产出 (行号, 原文) 的数据行（跳过**表头行**与表头分隔行）。"""
    header = _header_index(lines)
    for i, ln in enumerate(lines):
        if i == header:
            continue
        if _TABLE_ROW.match(ln) and not _TABLE_SEP.match(ln):
            yield i, ln


# ---------------------------------------------------------------------------
# 各检查
# ---------------------------------------------------------------------------
def check_documents(root: str, specs) -> tuple[list, list, dict]:
    violations, warnings, report = [], [], {}
    for spec in specs or []:
        did = spec.get("id") or spec.get("path")
        path = os.path.join(root, spec["path"])
        info = _read(path)
        entry = {"path": spec["path"], "exists": info is not None,
                 "required": spec.get("required", False)}
        if info is None:
            # 2026-10-13（stock-agent 实证，2026-10-16 回流技能）：缺文件必须是红，
            # 不是空过 —— 一次 CWD 相对 root 的错跑让三份文档全缺却报 "ok"。
            req = spec.get("required", False)
            if req is True:
                violations.append({
                    "code": f"{did}.missing", "object": did,
                    "actual": 0, "limit": 1,
                    "message": (f"{spec['path']}: 必需文档缺失 —— root 指错目录=假绿, "
                                "用 --root 显式指向仓库根"),
                })
            elif req == "warn":
                warnings.append({
                    "code": f"{did}.missing", "object": did,
                    "actual": 0, "limit": 1,
                    "message": (f"{spec['path']}: 不存在 —— 该面未受检"
                                "（本就无此文件的仓库可忽略；确定不要则配 required:false）"),
                })
            report[did] = entry
            continue
        text, size, lines = info
        nlines = len(lines)
        entry.update({"lines": nlines, "bytes": size})
        if spec.get("maxLines") and nlines > spec["maxLines"]:
            violations.append({
                "code": f"{did}.lines", "object": did,
                "actual": nlines, "limit": spec["maxLines"],
                "message": f"{spec['path']}: {nlines} 行 > 上限 {spec['maxLines']} 行",
            })
        if spec.get("maxBytes") and size > spec["maxBytes"]:
            violations.append({
                "code": f"{did}.bytes", "object": did,
                "actual": size, "limit": spec["maxBytes"],
                "message": f"{spec['path']}: {size} B > 上限 {spec['maxBytes']} B",
            })
        if spec.get("maxInstructions"):
            cnt = count_instructions(lines)
            entry["instructions"] = cnt
            if cnt > spec["maxInstructions"]:
                violations.append({
                    "code": f"{did}.instructions", "object": did,
                    "actual": cnt, "limit": spec["maxInstructions"],
                    "message": f"{spec['path']}: {cnt} 条 standing instruction > 上限 {spec['maxInstructions']} 条（先删陈旧项）",
                })
        report[did] = entry
    return violations, warnings, report


def count_instructions(lines) -> int:
    """粗略数 standing instruction：代码围栏外的顶层列表项。"""
    n, in_fence, fence = 0, False, None
    for ln in lines:
        m = _FENCE.match(ln)
        if m:
            if not in_fence:
                in_fence, fence = True, m.group(1)
            elif ln.strip().startswith(fence):
                in_fence, fence = False, None
            continue
        if in_fence:
            continue
        if _LIST_ITEM.match(ln):
            n += 1
    return n


def _heading_level(s):
    """`s` 是标题行时返回它的层级（`##` → 2）；不是标题则 None。与钩子的 headingLevel 同语义。"""
    m = re.match(r"^(#{1,6})\s", s or "")
    return len(m.group(1)) if m else None


def _line_matcher(pattern, label: str, warnings: list):
    """把 `from` / `to` 变成行匹配函数，与钩子的 makeMatcher 同语义：先当正则；编译不过就回退成
    字面量前缀匹配。钩子回退时不出声，这里记一条 warning —— 闸的输出本来就是给人读的诊断，
    配置写错了要看得见（2026-11-30 之前这里直接 re.compile 抛错，整个闸崩掉、没有任何报告）。"""
    try:
        pat = re.compile(pattern)
    except re.error as e:
        warnings.append({
            "code": f"ledger.{label}_not_regex",
            "object": "ledger",
            "message": f"ledger.{label} 不是合法正则（{e.msg}），已按字面量前缀匹配：{pattern!r}",
        })
        return lambda line: line.startswith(pattern)
    return pat.search


def _ledger_region(lines, spec, warnings=None):
    """返回 (start, end)。end 为开区间（不含）。

    终止条件与钩子 entrypoints.mjs 的 sliceRegion 同语义（用户 2026-11-30 拍板「以钩子为准」；
    此前这里没有 `to` 时一直读到文件末尾，钩子却止于下一个同级标题，同一份账本两侧报的数不一样）：
      - 配了 `to` → 只用 `to` 终止；
      - 没配 `to` → 止于 start 之后第一个**同级或更高级**的标题。层级取自 `from` 自身：
        写成字面量标题（`## 待办账本`）看它的 `#` 数，写成正则（`^## 待办账本`）看命中那一行；
        都取不到时任意标题即止。
    不是「任意标题」：账本的表格常挂在 `### 子分组` 之下，按任意标题截断会读不到它。
    `from` / `to` 不是合法正则时两侧都回退成字面量前缀匹配（_line_matcher）。
    显式写了 `from` 却一行都没命中 → 空区间 `(0, 0)`：`to` 也写了一行都不命中，是**明确声明账本区为空**
    （不提示）；只有 `from` 不命中（`to` 命中、或没写）也按空区间处理，但记一条 warning —— 那多半是写错了
    （见函数体内注释）。
    """
    from_re = spec.get("from")
    to_re = spec.get("to")
    if warnings is None:
        warnings = []
    match_from = _line_matcher(from_re, "from", warnings) if from_re else None
    match_to = _line_matcher(to_re, "to", warnings) if to_re else None
    start = 0
    if match_from is not None:
        from_hit = False
        for i, ln in enumerate(lines):
            if match_from(ln):
                start = i
                from_hit = True
                break
        if not from_hit:
            # 显式写了 from 却一行都没命中 ⇒ 空区间（2026-11-30）。协议里「不采用账本表的仓库用 from / to
            # 圈定空区间」说的就是这种写法；此前 from 不到从头算、to 不到到文件尾，两侧都退化成全文区间
            # （OpenScriptWriter 实证：整份叙事型交接文档被当成账本数）。
            # to 也一行都不命中 = 明确声明「账本区为空」，不提示；to 命中、或没写，却找不到 from —— 多半是
            # 写错了，留一条 warning：不留痕就是让拼错的正则静默关掉账本检查。
            # 与钩子 entrypoints.mjs 的 sliceRegion(emptyWhenFromMisses) 同语义（钩子两种情况都给空区间）。
            declared_empty = match_to is not None and not any(match_to(ln) for ln in lines)
            if not declared_empty:
                warnings.append({
                    "code": "ledger.from_not_found",
                    "object": "ledger",
                    "message": (f"ledger.from 一行都没命中（{from_re!r}），账本区按空区间处理；"
                                "to 命中了、或没有写 —— 不像是刻意留空，请核对 from 的正则"),
                })
            return 0, 0
    else:
        for i, ln in enumerate(lines):
            if re.match(r"^##\s", ln):
                start = i
                break
    end = len(lines)
    if match_to is not None:
        for i in range(start + 1, len(lines)):
            if match_to(lines[i]):
                end = i
                break
    else:
        lvl = _heading_level(from_re)
        if lvl is None and from_re and from_hit:
            lvl = _heading_level(lines[start])
        stop = re.compile(r"^#{1,%d}\s" % lvl) if lvl else _HEADING
        for i in range(start + 1, len(lines)):
            if stop.match(lines[i]):
                end = i
                break
    return start, end


_INLINE_CODE = re.compile(r"`+[^`\n]*`+")


def _is_completed_row(row: str) -> bool:
    """完成行 = 代码 span 之外存在 `~~`（行内反引号里引用的字面波浪线不算，
    含单/双反引号两种 span；钩子侧「成对 ~~」语义本就不受字面量影响）。"""
    return "~~" in _INLINE_CODE.sub("", row)


def check_ledger(root: str, spec) -> tuple[list, list, dict]:
    violations, warnings, report = [], [], {}
    path = os.path.join(root, spec["path"])
    info = _read(path)
    if info is None:
        return violations, warnings, {"exists": False, "path": spec["path"]}
    text, _size, lines = info
    s, e = _ledger_region(lines, spec, warnings)
    region = lines[s:e]
    region_bytes = _bytes("\n".join(region))
    rows = list(_iter_table_rows(region))
    data_rows = [r for _i, r in rows]
    completed = [r for r in data_rows if _is_completed_row(r)]
    no_status = [r for r in data_rows
                 if not _is_completed_row(r) and not any(sym in r for sym in STATUS_SYMBOLS)]
    row_bytes = [_bytes(r) for r in data_rows] or [0]
    report.update({
        "path": spec["path"], "exists": True,
        "region": {"startLine": s + 1, "endLine": e, "lines": e - s},
        "bytes": region_bytes,
        "rows": len(data_rows),
        "items": len(data_rows) - len(completed),
        "completedRows": len(completed),
        "noStatusRows": len(no_status),
        "maxRowBytes": max(row_bytes),
    })
    # --- hard ---
    if spec.get("maxBytes") and region_bytes > spec["maxBytes"]:
        violations.append({
            "code": "ledger.bytes", "object": "ledger",
            "actual": region_bytes, "limit": spec["maxBytes"],
            "message": f"活账本 {region_bytes} B > 上限 {spec['maxBytes']} B（先按「投影」把已完成项移出）",
        })
    if spec.get("maxLines") and (e - s) > spec["maxLines"]:
        violations.append({
            "code": "ledger.lines", "object": "ledger",
            "actual": e - s, "limit": spec["maxLines"],
            "message": f"活账本区 {e - s} 行 > 上限 {spec['maxLines']} 行",
        })
    if spec.get("forbidCompleted") and completed:
        violations.append({
            "code": "ledger.completed_rows", "object": "ledger",
            "actual": len(completed), "limit": 0,
            "message": (f"活账本含 {len(completed)} 行 `~~` 已完成行 —— 违反「未完成投影」不变量；"
                        "应投影到归档目录（archive.dir）下的 <name>-ledger-<YYYY-MM>.md 并从活表删除"),
        })
    # --- soft ---
    if spec.get("maxItems") and len(data_rows) - len(completed) > spec["maxItems"]:
        warnings.append({
            "code": "ledger.items", "object": "ledger",
            "actual": len(data_rows) - len(completed), "limit": spec["maxItems"],
            "message": f"活跃待办 {len(data_rows) - len(completed)} 条 > 建议 {spec['maxItems']} 条（该收敛）",
        })
    if spec.get("maxRowBytes") and max(row_bytes) > spec["maxRowBytes"]:
        warnings.append({
            "code": "ledger.row_bytes", "object": "ledger",
            "actual": max(row_bytes), "limit": spec["maxRowBytes"],
            "message": f"账本最长行 {max(row_bytes)} B > 建议 {spec['maxRowBytes']} B（超长移入 docs/，表内留指针）",
        })
    return violations, warnings, report


def check_addenda(root: str, spec) -> tuple[list, list, dict]:
    violations, warnings, report = [], [], {}
    path = os.path.join(root, spec["path"])
    info = _read(path)
    if info is None:
        return violations, warnings, {"exists": False, "path": spec["path"]}
    _text, _size, lines = info
    max_n = spec.get("maxPerSegment", 3)
    pat_date = re.compile(spec.get("datePattern") or r"^##\s+\d{4}-\d{2}-\d{2}")
    pat_base = re.compile(spec.get("basePattern") or r"第[\d一二三四五六七八九十百千零]+段")
    pat_n = re.compile(spec.get("countPattern") or r"补记\s*(\d+)")

    # 只从**段头**取，按 base（第N段）归组 —— 正文里出现的「补记N」是引用，不算补记
    groups: dict = {}
    order: list = []
    for ln in lines:
        if not pat_date.match(ln):
            continue
        bm = pat_base.search(ln)
        base = bm.group(0) if bm else ln.strip()[:40]
        nm = pat_n.search(ln)
        n = int(nm.group(1)) if nm else 0
        if base not in groups:
            groups[base] = {"base": base, "maxN": 0, "addenda": 0}
            order.append(base)
        g = groups[base]
        g["maxN"] = max(g["maxN"], n)
        if n:
            g["addenda"] += 1

    report["segments"] = len(order)
    report["maxSeen"] = max((groups[b]["maxN"] for b in order), default=0)
    if not order:
        warnings.append({
            "code": "addenda.not_measurable", "object": "addenda",
            "actual": 0, "limit": 0,
            "message": "段头格式未匹配任何日期段；补记上限无法校验（检查 addenda.basePattern / 段头格式）",
        })
        return violations, warnings, report

    offenders = [groups[b] for b in order if groups[b]["maxN"] > max_n]
    report["segmentsOverLimit"] = len(offenders)
    report["offenders"] = offenders[:20]
    if offenders:
        violations.append({
            "code": "addenda.per_segment", "object": "addenda",
            "actual": len(offenders), "limit": 0,
            "message": (f"{len(offenders)} 个段补记越限（最多 {report['maxSeen']} 条 > {max_n}）"
                        "—— 同日补记超 3 即开新段（E3 复发）"),
        })
    return violations, warnings, report


def check_archive(root: str, spec) -> tuple[list, list, dict]:
    violations, warnings, report = [], [], {"files": []}
    adir = os.path.join(root, spec.get("dir", "docs/archive"))
    report["dir"] = spec.get("dir", "docs/archive")
    if not os.path.isdir(adir):
        report["exists"] = False
        return violations, warnings, report
    report["exists"] = True
    lim = spec.get("maxFileBytes")
    for name in sorted(os.listdir(adir)):
        if not name.endswith(spec.get("globSuffix", ".md")):
            continue
        fp = os.path.join(adir, name)
        if not os.path.isfile(fp):
            continue
        size = os.path.getsize(fp)
        report["files"].append({"name": name, "bytes": size})
        if lim and size > lim:
            violations.append({
                "code": "archive.file_bytes", "object": name,
                "actual": size, "limit": lim,
                "message": f"{spec.get('dir')}/{name}: {size} B > 单片上限 {lim} B（应开新片）",
            })
    return violations, warnings, report


def check_segments(root: str, spec) -> tuple[list, list, dict]:
    violations, warnings, report = [], [], {}
    path = os.path.join(root, spec["path"])
    info = _read(path)
    if info is None:
        return violations, warnings, {"exists": False, "path": spec["path"]}
    _text, _size, lines = info
    starts = [ln for ln in lines if re.match(spec["match"], ln)]
    bad = [ln for ln in starts if not re.match(spec["expected"], ln)]
    report.update({"segments": len(starts), "malformedHeaders": len(bad)})
    if bad:
        warnings.append({
            "code": "segment.header_format", "object": "segments",
            "actual": len(bad), "limit": 0,
            "message": f"{len(bad)} 个段头不符格式 `## YYYY-MM-DD(第N段)…`",
        })
    return violations, warnings, report


# ---------------------------------------------------------------------------
# 主流程
# ---------------------------------------------------------------------------
# 可被仓库显式关闭的节：只收钩子侧（entrypoints.mjs）本就不计算的三节 —— 关掉不会造成两侧口径不一。
# ledger 是核心不变量，**不可关闭**；不采用账本表的仓库用 from / to 圈定空区间来表达。
_DISABLEABLE = frozenset({"addenda", "segmentHeader", "archive"})

# 派生三节：检查对象就是交接文档本身（账本表 / 段头 / 补记都写在它里面），path 缺省 None = 跟随交接文档。
# 钩子侧的同名逻辑在 entrypoints.mjs 的 loadBudgetConfig / resolveDerivedPaths，两侧必须同语义。
_DERIVED_PATH_SECTIONS = ("ledger", "addenda", "segmentHeader")


def _is_path(value) -> bool:
    """非空字符串才算指定了路径；None / 空串 / 其它类型都按「未指定」处理。"""
    return isinstance(value, str) and bool(value.strip())


def _handoff_path(documents):
    """交接文档的路径：documents 里 id 为 handoff 的那条。条目缺失或路径非法 → None。"""
    for doc in documents or []:
        if isinstance(doc, dict) and doc.get("id") == "handoff":
            p = doc.get("path")
            return p if _is_path(p) else None
    return None


def _merge_documents(cfg: dict) -> tuple[dict, list]:
    """仓库写的 documents 是完整清单（没写的 id 不检查）；清单里带 id 的条目与默认里同 id 的条目做
    字段合并：默认为底、仓库覆盖。返回 (新的 dict, warnings)，不改入参。

    为什么合并（2026-11-30）：此前是整列表替换。仓库只写 [{"id": "handoff", "path": "docs/HANDOFF.md"}]
    挪一下交接文档的位置，maxLines / maxBytes / required 就全丢了 —— 体量检查与「缺席 = 红」被静默关掉，
    闸 exit 0 而什么都没检。与钩子 entrypoints.mjs 的 mergeDocuments 同语义。

    空数组 / 不是数组 = 没写这个键（2026-11-30 定）：按默认清单查，另记一条 warning —— 与钩子的
    loadBudgetConfig 同语义。此前闸照字面理解，清单空就什么都不查、然后报绿，钩子却按默认清单注入：
    同一份配置两种意思（evidence E21）。一个空清单关不掉检查；要少查一份，把它从清单里删掉。
    cfg 里压根没有 documents 键时同样用默认清单，但不提示 —— run() 的调用方可以只传部分配置。
    """
    docs = cfg.get("documents")
    fallback = [dict(d) for d in DEFAULTS["documents"]]
    if docs is None:
        return {**cfg, "documents": fallback}, []
    if not isinstance(docs, list):
        return {**cfg, "documents": fallback}, [{
            "code": "documents.not_list",
            "object": "documents",
            "message": "doc-budget.json 的 documents 不是数组，按没写处理：检查的是默认清单",
        }]
    if not docs:
        return {**cfg, "documents": fallback}, [{
            "code": "documents.empty",
            "object": "documents",
            "message": "doc-budget.json 的 documents 是空数组，按没写处理：检查的是默认清单"
                       "（空清单关不掉检查；要少查一份，把它从清单里删掉）",
        }]
    defaults = {
        d["id"]: d
        for d in DEFAULTS.get("documents", [])
        if isinstance(d, dict) and "id" in d
    }
    merged = []
    for entry in docs:
        if isinstance(entry, dict):
            base = defaults.get(entry["id"]) if "id" in entry else None
            merged.append({**base, **entry} if base is not None else dict(entry))
        else:
            merged.append(entry)
    return {**cfg, "documents": merged}, []


def _resolve_derived_paths(cfg: dict) -> dict:
    """派生三节里未显式指定 path 的，改成交接文档的路径。

    为什么用 None 作哨兵、而不是在 DEFAULTS 里写死路径再「合并后比较」：合并后的配置分不清
    「默认值」和「用户显式写的同一个值」，而这两者在该不该跟随上是相反的。None 只可能来自缺省，
    字符串只可能来自用户。连交接文档条目都没有时退回通用默认位置 —— 与「仓库没配置」时行为一致，
    路径上没有文件照常记 exists: false。
    返回新的 dict，不改入参（没有配置文件时 main() 传进来的就是 DEFAULTS 本身）。
    """
    handoff = _handoff_path(cfg.get("documents")) or _handoff_path(DEFAULTS.get("documents"))
    out = dict(cfg)
    for key in _DERIVED_PATH_SECTIONS:
        sec = out.get(key)
        if isinstance(sec, dict) and not _is_path(sec.get("path")):
            out[key] = {**sec, "path": handoff}
    return out


def run(root: str, cfg: dict) -> dict:
    rep: dict = {"root": root}
    cfg, W = _merge_documents(cfg or {})
    V = []
    cfg = _resolve_derived_paths(cfg)
    for fn, key in (
        (check_documents, "documents"),
        (check_ledger, "ledger"),
        (check_addenda, "addenda"),
        (check_archive, "archive"),
        (check_segments, "segmentHeader"),
    ):
        spec = cfg.get(key)
        # 显式关闭（"enabled": false）= 如实报告「未检」，既不是通过、也不是文件丢了
        if key in _DISABLEABLE and isinstance(spec, dict) and spec.get("enabled") is False:
            rep[key] = {"disabled": True}
            continue
        v, w, r = fn(root, spec)
        V += v
        W += w
        rep[key] = r
    return {"ok": not V, "violations": V, "warnings": W, "report": rep}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="doc-protocol 体量闸（check-doc-budget）")
    ap.add_argument("--root", default=".", help="仓库根（默认 cwd）")
    ap.add_argument("--config", help="JSON 配置文件（覆盖默认预算）")
    ap.add_argument("--quiet", action="store_true", help="只输出 JSON，不打印人读摘要")
    args = ap.parse_args(argv)

    root = os.path.abspath(args.root)
    # --config 缺省时自动发现 <root>/doc-budget.json —— 与 entrypoints 钩子的
    # loadBudgetConfig 行为对齐（钩子自动读），避免「闸忘了 --config 而误报全文红」。
    cfg = DEFAULTS
    cfg_path = args.config
    if not cfg_path:
        auto = os.path.join(root, "doc-budget.json")
        if os.path.isfile(auto):
            cfg_path = auto
    if cfg_path:
        try:
            with open(cfg_path, encoding="utf-8") as fh:
                cfg = _deep_merge(DEFAULTS, json.load(fh))
        except Exception as e:  # noqa: BLE001
            print(f"配置读取失败: {e}", file=sys.stderr)
            return 2

    result = run(root, cfg)
    print(json.dumps(result, ensure_ascii=False, indent=2))

    if not args.quiet:
        _print_summary(result)
    return 0 if result["ok"] else 1


def _print_summary(result: dict) -> None:
    r = result["report"]
    e = sys.stderr
    print("\n== check-doc-budget ==", file=e)
    print(f"  root: {r['root']}", file=e)
    for did, d in (r.get("documents") or {}).items():
        if not d.get("exists"):
            mark = "[缺失·红]" if d.get("required") is True else "[跳过]"
            print(f"  {mark} {did}: 不存在", file=e)
            continue
        extra = f" / {d['instructions']} 条指令" if "instructions" in d else ""
        print(f"  {did}: {d['lines']} 行 / {d['bytes']} B{extra}", file=e)
    lg = r.get("ledger") or {}
    if lg.get("exists"):
        print(f"  ledger: {lg['bytes']} B / {lg['rows']} 行 / {lg['items']} 活跃 / "
              f"{lg['completedRows']} 死行 / 最长行 {lg['maxRowBytes']} B", file=e)
    # 未检 / 已关闭必须在人读摘要里可见：它们在 violations 里不占位，只看红绿会漏。
    # 只认**显式**的 exists: False —— 补记 / 段头两节跑成功时的报告不带 exists 字段，
    # 用真值判断会把「已检」误报成「未检」。
    for key in ("ledger", "addenda", "segmentHeader", "archive"):
        sec = r.get(key) or {}
        if sec.get("disabled"):
            print(f"  [已关闭] {key}（enabled: false）", file=e)
        elif sec.get("exists") is False:
            where = sec.get("path") or sec.get("dir") or "(未配置)"
            print(f"  [未检] {key}: {where} 不存在 —— 该项未被校验", file=e)
    for v in result["violations"]:
        print(f"  🔴 {v['message']}", file=e)
    for w in result["warnings"]:
        print(f"  🟡 {w['message']}", file=e)
    if result["ok"]:
        print("  ✅ 全部在预算内" + ("（有 warning）" if result["warnings"] else ""), file=e)


if __name__ == "__main__":
    sys.exit(main())
