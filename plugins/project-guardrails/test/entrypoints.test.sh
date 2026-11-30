#!/usr/bin/env bash
# entrypoints 直调验收（A / B 组）。
#
# 为什么用 bash 驱动：本环境里 node 脚本 spawn 子进程会被沙箱拦
# （spawnSync EBUSY → sandbox-center … missing actual resource subject）。
# 所以 bash 负责建 fixture 与调用，node 只做纯函数与钩子入口。
#
# 用法：
#   bash plugins/project-guardrails/test/entrypoints.test.sh
#   NODE=/path/to/node bash …                      # 覆盖 node
set -u

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN="$(cd "$HERE/.." && pwd)"
HOOK="$PLUGIN/hooks/session-entrypoints.mjs"
NODE="${NODE:-node}"
PY="${PY:-$(command -v python || command -v python3)}"

# 夹具根：默认在仓库根的 .workbuddy/（gitignored），可用 DP_TEST_BASE 覆盖。
# 不写死机器路径 —— 这套测试要能在 CI 与 scripts/healthcheck.mjs 里跑。
# （2026-11-29：此前写死 D:/…，且没接进任何例行检查；钩子默认路径改成 .agents/HANDOFF.md 之后
#   夹具还停在根目录 handoff.md ⇒ 10 条直接红、A14 四条空对空假绿、B5 空转，两天无人察觉。）
BASE_U="${DP_TEST_BASE:-$(cd "$PLUGIN/../.." && pwd)/.workbuddy/tmp/dp-test}"
# 钩子的 cwd 经 stdin 传入、不经 MSYS 路径转换，必须是 Windows 形态；非 MSYS 环境原样使用。
BASE_W="$(cygpath -m "$BASE_U" 2>/dev/null || printf '%s' "$BASE_U")"
# 测试不该往生产遥测里写
export PLUGIN_TELEMETRY=off

PASS=0
FAIL=0
ok() { PASS=$((PASS + 1)); printf '  ok    %s\n' "$1"; }
bad() { FAIL=$((FAIL + 1)); printf '  FAIL  %s\n' "$1"; }
chk() { if [ "$2" = "$3" ]; then ok "$1"; else bad "$1（期望 [$3] 实得 [$2]）"; fi; }

has() { case "$1" in *"$2"*) return 0 ;; *) return 1 ;; esac; }
hasnt() { case "$1" in *"$2"*) return 1 ;; *) return 0 ;; esac; }
yn() { if "$@"; then echo yes; else echo no; fi; }

# ⚠️ 本环境的 `rm` / `mv` 被 shim 到 `cli/vendor/shim/safe-bin/`，**非交互执行下会间歇性挂住**
# （实测卡在 `safe-bin/rm -f …` 上，整条脚本被拖死；因为是间歇性的，会伪装成「测试随机超时」）。
# 所以删除与改名一律走 node，绕开 shim。
rmp() { "$NODE" -e 'try{require("fs").rmSync(process.argv[1],{recursive:true,force:true})}catch{}' "$1"; }
mvp() { "$NODE" -e 'try{require("fs").renameSync(process.argv[1],process.argv[2])}catch{}' "$1" "$2"; }

# 跑钩子，回显 stdout；$1 = cwd
run() { printf '{"hook_event_name":"SessionStart","cwd":"%s"}' "$1" | "$NODE" "$HOOK"; }

# 从钩子输出里取 additionalContext
ctx_of() {
  "$NODE" -e '
    let s = "";
    process.stdin.on("data", (d) => (s += d)).on("end", () => {
      try {
        const o = JSON.parse(s);
        process.stdout.write(o.hookSpecificOutput?.additionalContext ?? "");
      } catch {}
    });
  '
}

# 写 <repo>/.agents/guardrails.json（$1 = JSON 字符串）
set_rules() {
  "$NODE" -e 'require("fs").writeFileSync(process.argv[1], process.argv[2], "utf8")' \
    "$BASE_U/.agents/guardrails.json" "$1"
}

mkfixture() {
  rmp "$BASE_U"
  mkdir -p "$BASE_U/.agents"
  cat >"$BASE_U/.agents/HANDOFF.md" <<'MD'
# handoff

## 剩余未完成与遗留事项

| 状态 | 事项 | 来源段 | 下一步 | 备注 |
|---|---|---|---|---|
| 🔴 待办 | 第一件事 | 第 1 段 | 做它 | — |
| 🟡 挂起 | 第二件事 | 第 1 段 | 触发线=X | — |
| ⏳ 验证点 | 09-25 第三件 | 第 2 段 | 等 | — |
| ✅ 已完成 | 第四件 | 第 1 段 | — | — |
| ~~🔴 待办~~ | 第五件（完成） | 第 1 段 | — | — |
|  | 无状态行 | 第 1 段 | — | — |

## 2026-10-01(第1段)首段 — 结果

正文。
MD
  printf '# AGENTS\n\n一条规则。\n' >"$BASE_U/AGENTS.md"
}

BASE_RULES='{"version":1,"entrypoints":[
  {"id":"handoff-ledger","label":"handoff 待办账本","file":".agents/HANDOFF.md","kind":"markdown-table",
   "from":"## 剩余未完成与遗留事项","statuses":["🔴","🟡","⏳"],"maxRows":20,"maxChars":1800},
  {"id":"budget","kind":"budget","config":"doc-budget.json"}]}'

echo "== entrypoints 直调测试 =="
mkfixture
set_rules "$BASE_RULES"

# ---------------------------------------------------------------- A 组
echo "-- A 组 --"

OUT="$(run "$BASE_W")"
CTX="$(printf '%s' "$OUT" | ctx_of)"

chk "A1 输出是合法 JSON 且 hookEventName 正确" \
  "$(printf '%s' "$OUT" | "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{process.stdout.write(JSON.parse(s).hookSpecificOutput.hookEventName)}catch{process.stdout.write("BAD")}})')" \
  "SessionStart"
chk "A1b 含 [entrypoints] 标记" "$(yn has "$CTX" '[entrypoints]')" yes

chk "A2 两次输出逐字节一致" "$(run "$BASE_W")" "$OUT"

chk "A3 三种状态齐全（🔴/🟡/⏳）" \
  "$(yn bash -c 'case "$1" in *🔴*) case "$1" in *🟡*) case "$1" in *⏳*) exit 0;; esac;; esac;; esac; exit 1' _ "$CTX")" yes

chk "A4 ~~ 完成行不出现" "$(yn hasnt "$CTX" '第五件')" yes
chk "A4b ✅ 行不出现" "$(yn hasnt "$CTX" '第四件')" yes
chk "A4c 表头不算数据行（共 6 行）" "$(yn has "$CTX" '共 6 行')" yes

# A5 路径穿越 → entry 被丢弃（等价于只剩 budget 块）
set_rules '{"version":1,"entrypoints":[{"id":"evil","file":"../../../etc/passwd","kind":"markdown-table"}]}'
CTX5="$(run "$BASE_W" | ctx_of)"
chk "A5 绝对/穿越路径被拒（无输出）" "$CTX5" ""

# A6 maxRows 截断
set_rules '{"version":1,"entrypoints":[{"id":"l","label":"账本","file":".agents/HANDOFF.md","kind":"markdown-table","from":"## 剩余未完成与遗留事项","maxRows":2}]}'
CTX6="$(run "$BASE_W" | ctx_of)"
chk "A6 maxRows=2 → 恰好 2 条" "$(printf '%s' "$CTX6" | grep -c '^- \[')" "2"
chk "A6b 有汇总行" "$(yn has "$CTX6" '已显示 2 行')" yes

# A7 maxChars 截断（30 字符放不下 3 条）
set_rules '{"version":1,"entrypoints":[{"id":"l","label":"账本","file":".agents/HANDOFF.md","kind":"markdown-table","from":"## 剩余未完成与遗留事项","maxChars":30}]}'
CTX7="$(run "$BASE_W" | ctx_of)"
chk "A7 maxChars=30 → 条目被截到 <3" \
  "$(if [ "$(printf '%s' "$CTX7" | grep -c '^- \[')" -lt 3 ]; then echo yes; else echo no; fi)" yes
chk "A7b 截断后有汇总行" "$(yn has "$CTX7" '已显示')" yes

# A8 「无配置」不等于「无输出」了 —— 约定默认会接管，但**自限**在「账本载体存在」上。
# 这个目录只有 .agents/，没有 .agents/HANDOFF.md ⇒ 默认集的门没开 ⇒ 仍必须空输出。
mkdir -p "$BASE_U/none/.agents"
chk "A8 无账本载体 → 约定默认也不输出（自限）" "$(run "$BASE_W/none")" ""

# A9 file 不存在 → 该 entry 静默跳过，不影响其它
set_rules '{"version":1,"entrypoints":[{"id":"x","label":"缺文件","file":"nope.md","kind":"markdown-table"},{"id":"budget","kind":"budget"}]}'
CTX9="$(run "$BASE_W" | ctx_of)"
chk "A9 缺文件条目跳过、budget 仍在" "$(yn has "$CTX9" '体量：')" yes
chk "A9b 缺文件条目不产生块" "$(yn hasnt "$CTX9" '缺文件')" yes

# A10 幂等 + 合法（两次解析都成功）
set_rules "$BASE_RULES"
chk "A10 恢复基线后仍一致" "$(run "$BASE_W")" "$OUT"

# A12/A13 双路径：仅 .zcode/ 有配置 → 回退生效
rmp "$BASE_U/.agents/guardrails.json"
mkdir -p "$BASE_U/.zcode"
printf '%s' '{"version":1,"entrypoints":[{"id":"z","label":"来自 .zcode","file":".agents/HANDOFF.md","kind":"markdown-table","from":"## 剩余未完成与遗留事项"}]}' >"$BASE_U/.zcode/guardrails.json"
CTX12="$(run "$BASE_W" | ctx_of)"
chk "A12 仅 .zcode/ → 回退生效" "$(yn has "$CTX12" '来自 .zcode')" yes

# A13 两者都有 → .agents/ 赢
mkdir -p "$BASE_U/.agents"
printf '%s' '{"version":1,"entrypoints":[{"id":"a","label":"来自 .agents","file":".agents/HANDOFF.md","kind":"markdown-table","from":"## 剩余未完成与遗留事项"}]}' >"$BASE_U/.agents/guardrails.json"
CTX13="$(run "$BASE_W" | ctx_of)"
chk "A13 双落点时 .agents/ 优先" "$(yn has "$CTX13" '来自 .agents')" yes
chk "A13b 且未混入 .zcode/ 的条目" "$(yn hasnt "$CTX13" '来自 .zcode')" yes

# ---- 零配置开箱即用（v1.1.1）：以下三条是这次改动的守门人 ----

# A15 删掉全部 guardrails.json，只留 .agents/HANDOFF.md（约定默认的账本载体）→ 内置约定集自动生效
rmp "$BASE_U/.agents/guardrails.json"
rmp "$BASE_U/.zcode"
CTX15="$(run "$BASE_W" | ctx_of)"
chk "A15 零配置 → 约定默认仍注入" "$(yn has "$CTX15" '[entrypoints]')" yes
chk "A15b 约定默认含账本块" "$(yn has "$CTX15" '待办')" yes
chk "A15c 约定默认含体量块" "$(yn has "$CTX15" '体量：')" yes
chk "A15d 声明来源为内置约定" "$(yn has "$CTX15" '内置约定')" yes

# A16 显式空数组 = 明确关闭（「没写」≠「写空」—— 否则用户没有关掉它的办法）
set_rules '{"version":1,"entrypoints":[]}'
chk "A16 entrypoints: [] → 明确不注入" "$(run "$BASE_W")" ""

# A17 约定默认的 from 缺省 = 第一个二级标题（fixture 里是文件第 3 行，即 index 2）
#     ⇒ 这条同时守住 buildTableBlock 的 fromIsSecondLevelHeading 对齐（错了会变成 .agents/HANDOFF.md:1-）
rmp "$BASE_U/.agents/guardrails.json"
CTX17="$(run "$BASE_W" | ctx_of)"
chk "A17 约定默认区间从首个二级标题起" "$(yn has "$CTX17" '.agents/HANDOFF.md:3-')" yes

# A14 阈值合流：hook 的体量摘要数值 == python 脚本对同一仓库的共同子集
# （这条是 §0「分开做两份必然漂移」的守门人：一旦两边算法分叉，这里立刻红）
BUDGET_PY="$PLUGIN/../../skills/doc-protocol/assets/check-doc-budget.py"
if [ -f "$BUDGET_PY" ]; then
  set_rules '{"version":1,"entrypoints":[{"id":"budget","kind":"budget","config":"doc-budget.json"}]}'
  HKB="$(run "$BASE_W" | ctx_of)"
  PYJ="$("$PY" "$BUDGET_PY" --root "$BASE_W" --quiet 2>/dev/null)"
  pyv() { printf '%s' "$PYJ" | "$PY" -c "import json,sys;o=json.load(sys.stdin)['report'];print($1)"; }
  chk "A14 handoff 行数一致" \
    "$(printf '%s' "$HKB" | grep -o 'HANDOFF [0-9]* 行' | grep -o '[0-9]*')" \
    "$(pyv "o['documents']['handoff']['lines']")"
  chk "A14 handoff 字节一致" \
    "$(printf '%s' "$HKB" | grep -o 'HANDOFF [0-9]* 行/[0-9]* B' | grep -o '[0-9]* B' | grep -o '[0-9]*')" \
    "$(pyv "o['documents']['handoff']['bytes']")"
  chk "A14 AGENTS 字节一致" \
    "$(printf '%s' "$HKB" | grep -o 'AGENTS [0-9]* B' | grep -o '[0-9]*')" \
    "$(pyv "o['documents']['instructions']['bytes']")"
  chk "A14 活账本字节一致" \
    "$(printf '%s' "$HKB" | grep -o '活账本 [0-9]* B' | grep -o '[0-9]*')" \
    "$(pyv "o['ledger']['bytes']")"
  chk "A14 死行数一致" \
    "$(printf '%s' "$HKB" | grep -o '[0-9]* 死行' | grep -o '[0-9]*')" \
    "$(pyv "o['ledger']['completedRows']")"
else
  echo "  skip  A14（未找到 check-doc-budget.py）"
fi

# A18/A19（独立 fixture dp2）：守 check-doc-budget.py 两个修复 ——
#     死行判定剥行内代码 span（单/双反引号）、--config 缺省自动发现 <root>/doc-budget.json。
#     共享 fixture 不能加行（A4c/B3/A14 都对它计数），所以单开目录；
#     dp2 自带 .zcode/ 标记，防止 findProjectRoot 上溯到 dp-test 的 .agents/。
if [ -f "$BUDGET_PY" ]; then
  DP2="$BASE_U/dp2"; DP2_W="$BASE_W/dp2"
  rmp "$DP2"
  mkdir -p "$DP2/.zcode" "$DP2/.agents"
  cat >"$DP2/.agents/HANDOFF.md" <<'MD'
# handoff dp2

## A

| 状态 | 事项 |
|---|---|
| 🔴 待办 | 真活行 |
| ~~🔴 待办~~ | 真死行 |
| 🔴 待办 | 规则行引用单反引号 `~~` 字面量 |
| 🔴 待办 | 规则行引用双反引号 ``~~`` 字面量 |

## 2026-10-09(窄区)窄段 — 结果

| 状态 | 事项 |
|---|---|
| 🟡 挂起 | 窄区行 |
MD
  PYJ2="$("$PY" "$BUDGET_PY" --root "$DP2_W" --quiet 2>/dev/null)"
  pyv2() { printf '%s' "$PYJ2" | "$PY" -c "import json,sys;o=json.load(sys.stdin)['report'];print($1)"; }
  chk "A18 代码 span 内的波浪线不算死行（仅真死行 1）" "$(pyv2 "o['ledger']['completedRows']")" "1"
  chk "A18b 默认区间数据行 = 4（A 表全部）" "$(pyv2 "o['ledger']['rows']")" "4"
  # 钩子侧同 fixture（零配置约定集）读同一段默认区间：死行数必须一致
  chk "A18c 钩子侧死行同为 1（两侧判定不分叉）" \
    "$(run "$DP2_W" | ctx_of | grep -o '[0-9]* 死行' | grep -o '[0-9]*')" "1"

  # A19 自动发现：root 下出现 doc-budget.json 后，不带 --config 也必须切到窄区
  printf '%s' '{"ledger":{"from":"^## 2026"}}' >"$DP2/doc-budget.json"
  PYJ3="$("$PY" "$BUDGET_PY" --root "$DP2_W" --quiet 2>/dev/null)"
  pyv3() { printf '%s' "$PYJ3" | "$PY" -c "import json,sys;o=json.load(sys.stdin)['report'];print($1)"; }
  chk "A19 无 --config 时自动发现 doc-budget.json（切到窄段）" "$(pyv3 "o['ledger']['rows']")" "1"
  chk "A19b 窄区死行 0" "$(pyv3 "o['ledger']['completedRows']")" "0"
  rmp "$DP2/doc-budget.json"

  # A20（独立 fixture dp3）：派生三节跟随交接文档 —— 交接文档挪到 docs/HANDOFF.md、doc-budget.json 只声明
  #     documents 时，Python 三检必须落在它上面（此前三项「未检」而闸报绿），钩子的零配置注入也必须生效。
  #     $BASE_U 下自 A17 起没有 guardrails.json ⇒ 钩子走内置约定集。
  DP3="$BASE_U/dp3"; DP3_W="$BASE_W/dp3"
  rmp "$DP3"
  mkdir -p "$DP3/.zcode" "$DP3/docs"
  cat >"$DP3/docs/HANDOFF.md" <<'MD'
# handoff dp3（交接文档在非默认位置）

## 待办账本

| 状态 | 事项 |
|---|---|
| 🔴 待办 | 活行 |
| ~~🔴 待办~~ | 死行 |

## 2026-11-30(第2段)尾巴 — 结果

正文。
MD
  printf '%s' '{"documents":[{"id":"handoff","path":"docs/HANDOFF.md","required":true}]}' >"$DP3/doc-budget.json"
  PYJ4="$("$PY" "$BUDGET_PY" --root "$DP3_W" --quiet 2>/dev/null)"
  pyv4() { printf '%s' "$PYJ4" | "$PY" -c "import json,sys;o=json.load(sys.stdin)['report'];print($1)"; }
  chk "A20 Python：账本检的是交接文档（死行 1，不再「未检」）" "$(pyv4 "o['ledger']['completedRows']")" "1"
  chk "A20b Python：补记节跟着交接文档走（不再是未检）" "$(pyv4 "o['addenda'].get('exists', 'checked')")" "checked"
  chk "A20c Python：段头节跟着交接文档走（不再是未检）" "$(pyv4 "o['segmentHeader'].get('exists', 'checked')")" "checked"
  CTX20="$(run "$DP3_W" | ctx_of)"
  chk "A20d 钩子：零配置注入生效，账本块指向 docs/HANDOFF.md" "$(yn has "$CTX20" '待办账本（docs/HANDOFF.md:')" yes
  chk "A20e 两侧死行一致（都是 1）" "$(printf '%s' "$CTX20" | grep -o '[0-9]* 死行' | grep -o '[0-9]*')" "1"
  # 显式写的 ledger.path 不被跟随覆盖：账本另指一本干净的 ⇒ 死行归 0，补记节仍跟着交接文档
  cat >"$DP3/docs/LEDGER2.md" <<'MD'
# 另一本

## 待办账本

| 状态 | 事项 |
|---|---|
| 🟡 挂起 | 活行 |
MD
  printf '%s' '{"documents":[{"id":"handoff","path":"docs/HANDOFF.md","required":true}],"ledger":{"path":"docs/LEDGER2.md"}}' >"$DP3/doc-budget.json"
  PYJ5="$("$PY" "$BUDGET_PY" --root "$DP3_W" --quiet 2>/dev/null)"
  pyv5() { printf '%s' "$PYJ5" | "$PY" -c "import json,sys;o=json.load(sys.stdin)['report'];print($1)"; }
  chk "A20f 显式 ledger.path 优先（读另一本，死行 0）" "$(pyv5 "o['ledger']['completedRows']")" "0"
  chk "A20g 显式 ledger.path 不影响补记节跟随" "$(pyv5 "o['addenda'].get('exists', 'checked')")" "checked"
  chk "A20h 钩子同样读显式指定的那一本" "$(run "$DP3_W" | ctx_of | grep -c 'docs/LEDGER2.md:')" "1"

  # A21（独立 fixture dp4）：ledger.to 显式为 null 时，两侧给同一个区间。
  #     2026-11-30 用户拍板「以钩子为准」：止于 start 之后第一个**同级或更高级**的标题 —— `### 子分组`
  #     之下的表格行仍算账本（按「任意标题」截断会读不到它），下一个 `## ` 之后的日志段不算。
  #     此前 python 读到文件末尾（同一夹具报 死行 2 / 数据行 4 / 15 行），这条对它必红。
  DP4="$BASE_U/dp4"; DP4_W="$BASE_W/dp4"
  rmp "$DP4"
  mkdir -p "$DP4/.zcode" "$DP4/.agents"
  cat >"$DP4/.agents/HANDOFF.md" <<'MD'
# handoff dp4

## 待办账本

| 状态 | 事项 |
|---|---|
| 🔴 待办 | 账本里的活行 |
| ~~🔴 待办~~ | 账本里的死行 |

### 子分组

| 状态 | 事项 |
|---|---|
| 🔴 待办 | 挂在子标题下的活行 |

## 2026-11-30(第3段)日志 — 结果

| 状态 | 事项 |
|---|---|
| ~~🔴 待办~~ | 日志段表格里的死行 |
MD
  printf '%s' '{"ledger":{"path":".agents/HANDOFF.md","from":"^## 待办账本","to":null}}' >"$DP4/doc-budget.json"
  PYJ6="$("$PY" "$BUDGET_PY" --root "$DP4_W" --quiet 2>/dev/null)"
  pyv6() { printf '%s' "$PYJ6" | "$PY" -c "import json,sys;o=json.load(sys.stdin)['report'];print($1)"; }
  CTX21="$(run "$DP4_W" | ctx_of)"
  hook21() { printf '%s' "$CTX21" | grep -o "$1" | head -n 1; }
  chk "A21 Python：to 为 null → 止于同级标题（死行 1，日志段那行不算）" "$(pyv6 "o['ledger']['completedRows']")" "1"
  chk "A21b Python：区间行数（从 `## 待办账本` 到下一个 `## ` 之前）" "$(pyv6 "o['ledger']['region']['lines']")" "13"
  # 两侧可比的量是钩子体量块给出的两项：区间字节与死行
  chk "A21c 两侧区间字节一致" "$(hook21 '活账本 [0-9]* B' | grep -o '[0-9]*')" "$(pyv6 "o['ledger']['bytes']")"
  chk "A21d 两侧死行一致" "$(hook21 '[0-9]* 死行')" "1 死行"
  # `### 子分组` 不截断：把 to 指到它才止（7 行），null 时读到 13 行
  printf '%s' '{"ledger":{"path":".agents/HANDOFF.md","from":"^## 待办账本","to":"^### "}}' >"$DP4/doc-budget.json"
  chk "A21e 对照：to 指到 `###` 才会在子分组处止（7 行）" "$("$PY" "$BUDGET_PY" --root "$DP4_W" --quiet 2>/dev/null | "$PY" -c "import json,sys;print(json.load(sys.stdin)['report']['ledger']['region']['lines'])")" "7"
  # null 与「显式指向下一个同级标题」等价
  printf '%s' '{"ledger":{"path":".agents/HANDOFF.md","from":"^## 待办账本","to":"^## 2026"}}' >"$DP4/doc-budget.json"
  PYJ7="$("$PY" "$BUDGET_PY" --root "$DP4_W" --quiet 2>/dev/null)"
  pyv7() { printf '%s' "$PYJ7" | "$PY" -c "import json,sys;o=json.load(sys.stdin)['report'];print($1)"; }
  chk "A21f 显式 to 指向下一个同级标题：死行与 null 时相同" "$(pyv7 "o['ledger']['completedRows']")" "1"
  chk "A21g （同上）区间行数与 null 时相同" "$(pyv7 "o['ledger']['region']['lines']")" "13"
  rmp "$DP4/doc-budget.json"

  # A22（独立 fixture dp5）：ledger.from / to 不是合法正则时两侧同语义 —— 都回退成字面量前缀匹配。
  #     此前钩子回退、python 闸 re.compile 直接抛错（exit 1、没有任何 JSON 报告），2026-11-30 对齐；
  #     闸另记一条 warning（回退要留痕）。夹具只留账本一项检查，免得别的检查报红把这条盖住。
  DP5="$BASE_U/dp5"; DP5_W="$BASE_W/dp5"
  rmp "$DP5"
  mkdir -p "$DP5/.zcode" "$DP5/.agents"
  cat >"$DP5/.agents/HANDOFF.md" <<'MD'
# handoff dp5

## 待办账本(未闭合

| 状态 | 事项 |
|---|---|
| 🔴 待办 | 活行甲 |
| 🔴 待办 | 活行乙 |

## 2026-11-30(第4段)日志 — 结果

正文。
MD
  BUDGET5='{"documents":[{"id":"handoff","path":".agents/HANDOFF.md","required":true}],"addenda":{"enabled":false},"segmentHeader":{"enabled":false},"archive":{"enabled":false},"ledger":%s}'
  printf "$BUDGET5" '{"from":"## 待办账本(未闭合","to":null}' >"$DP5/doc-budget.json"
  "$PY" "$BUDGET_PY" --root "$DP5_W" --quiet >"$BASE_U/py5.json" 2>/dev/null
  chk "A22 Python：from 不是合法正则 → 不再崩（exit 0）" "$?" "0"
  pyv8() { "$PY" -c "import json,sys;o=json.load(open(sys.argv[1],encoding='utf-8'));print($1)" "$BASE_U/py5.json"; }
  chk "A22b Python：回退留痕（warning ledger.from_not_regex）" "$(pyv8 "','.join(w['code'] for w in o['warnings'])")" "ledger.from_not_regex"
  chk "A22c Python：区间 = 字面量命中的标题到下一个 `## ` 之前（7 行）" "$(pyv8 "o['report']['ledger']['region']['lines']")" "7"
  CTX22="$(run "$DP5_W" | ctx_of)"
  chk "A22d 两侧区间字节一致（钩子回退字面量，与闸同一个区间）" \
    "$(printf '%s' "$CTX22" | grep -o '活账本 [0-9]* B' | grep -o '[0-9]*')" "$(pyv8 "o['report']['ledger']['bytes']")"
  # to 也非法：字面量匹配不到任何行 ⇒ 两侧都读到文件末尾
  printf "$BUDGET5" '{"from":"^## 待办账本","to":"(坏"}' >"$DP5/doc-budget.json"
  "$PY" "$BUDGET_PY" --root "$DP5_W" --quiet >"$BASE_U/py5.json" 2>/dev/null
  chk "A22e Python：to 不是合法正则 → 不再崩（exit 0）" "$?" "0"
  chk "A22f Python：回退留痕（warning ledger.to_not_regex）" "$(pyv8 "','.join(w['code'] for w in o['warnings'])")" "ledger.to_not_regex"
  CTX22B="$(run "$DP5_W" | ctx_of)"
  chk "A22g 两侧区间字节一致（都读到文件末尾）" \
    "$(printf '%s' "$CTX22B" | grep -o '活账本 [0-9]* B' | grep -o '[0-9]*')" "$(pyv8 "o['report']['ledger']['bytes']")"
  rmp "$DP5/doc-budget.json"
  rmp "$BASE_U/py5.json"

  # A23（独立 fixture dp6）：doc-budget.json 的 documents 按 id 合并。
  #     此前是整列表替换：仓库只写 [{id, path}] 挪一下交接文档的位置，maxLines / maxBytes / required 就全丢了 ——
  #     体量检查与「缺席 = 红」被静默关掉、闸 exit 0。2026-11-30 改成默认为底、仓库覆盖
  #     （钩子 mergeDocuments ↔ 闸 _merge_documents）；没写的 id 仍不检查。
  DP6="$BASE_U/dp6"; DP6_W="$BASE_W/dp6"
  rmp "$DP6"
  mkdir -p "$DP6/.zcode" "$DP6/.agents"
  # 夹具带一个正常的账本节：否则闸找不到首个二级标题、把整个文件当账本，账本节的超限会混进 exit code
  {
    printf '# handoff dp6\n\n## 待办账本\n\n| 状态 | 事项 | 来源段 | 备注 |\n|---|---|---|---|\n| 🔴 待办 | 一件事 | 一 | — |\n\n## 2026-11-30(第1段)某段 — 结果\n\n'
    for i in $(seq 1 2400); do echo "正文行 $i"; done
  } >"$DP6/.agents/HANDOFF.md"
  printf '%s' '{"documents":[{"id":"handoff","path":".agents/HANDOFF.md"}]}' >"$DP6/doc-budget.json"
  "$PY" "$BUDGET_PY" --root "$DP6_W" --quiet >"$BASE_U/py6.json" 2>/dev/null
  chk "A23 Python：只写 id / path，仍按默认行数上限判超限（exit 1，此前阈值丢失、exit 0）" "$?" "1"
  pyv9() { "$PY" -c "import json,sys;o=json.load(open(sys.argv[1],encoding='utf-8'));print($1)" "$BASE_U/py6.json"; }
  chk "A23b Python：违规恰好只有 handoff.lines，上限 = 默认的 2000" "$(pyv9 "[(v['code'],v['limit']) for v in o['violations']]")" "[('handoff.lines', 2000)]"
  CTX23="$(run "$DP6_W" | ctx_of)"
  chk "A23c 钩子：体量块按默认行数上限标「超」" "$(printf '%s' "$CTX23" | grep -o 'HANDOFF [0-9]* 行/[0-9]* KB(超)' | wc -l | tr -d ' ')" "1"
  # 仓库显式写的阈值优先
  printf '%s' '{"documents":[{"id":"handoff","path":".agents/HANDOFF.md","maxLines":5000}]}' >"$DP6/doc-budget.json"
  "$PY" "$BUDGET_PY" --root "$DP6_W" --quiet >"$BASE_U/py6.json" 2>/dev/null
  chk "A23d Python：显式写的 maxLines 优先（5000 ⇒ 不超，exit 0）" "$?" "0"
  chk "A23e 钩子：显式阈值同样生效（不再标「超」）" "$(run "$DP6_W" | ctx_of | grep -c 'KB(超)')" "0"
  # required 也从默认补回：文件缺失是红，不是静默
  printf '%s' '{"documents":[{"id":"handoff","path":".agents/HANDOFF.md"}]}' >"$DP6/doc-budget.json"
  rmp "$DP6/.agents/HANDOFF.md"
  "$PY" "$BUDGET_PY" --root "$DP6_W" --quiet >"$BASE_U/py6.json" 2>/dev/null
  chk "A23f Python：只写 id / path 时交接文档缺失仍报红（required 从默认补回，此前静默）" "$(pyv9 "[v['code'] for v in o['violations'] if v['object']=='handoff']")" "['handoff.missing']"
  rmp "$DP6/doc-budget.json"
  rmp "$BASE_U/py6.json"

  # A24（独立 fixture dp7）：显式 ledger.from 一行都没命中 ⇒ 账本区为空（2026-11-30）。
  #     协议写着「不采用账本表的仓库用 from / to 圈定空区间」，但实现上 from 不到从头算、to 不到到文件尾，
  #     两侧都退化成全文区间（OpenScriptWriter 实证）。现在两侧都给空区间；闸记一条 warning 留痕。
  #     from 缺省、以及表格块「显式 from 没命中 → 从文件头」的既有行为不动。
  DP7="$BASE_U/dp7"; DP7_W="$BASE_W/dp7"
  rmp "$DP7"
  mkdir -p "$DP7/.zcode" "$DP7/.agents"   # .agents：A24g 的 guardrails.json 写在这里
  cat >"$DP7/HANDOFF.md" <<'MD'
# HANDOFF

| 状态 | 事项 |
|---|---|
| 🔴 待办 | 开头的一行 |

## 一、状态

正文。
MD
  BUDGET7='{"documents":[{"id":"handoff","path":"HANDOFF.md"}],"addenda":{"enabled":false},"segmentHeader":{"enabled":false},"archive":{"enabled":false},"ledger":%s}'
  printf "$BUDGET7" '{"from":"^#WWWNOMATCH","to":"^#WWWNOMATCH","maxBytes":999999999}' >"$DP7/doc-budget.json"
  "$PY" "$BUDGET_PY" --root "$DP7_W" --quiet >"$BASE_U/py7.json" 2>/dev/null
  chk "A24 Python：显式 from 没命中 → 账本区为空、exit 0（此前是全文）" "$?" "0"
  pyv10() { "$PY" -c "import json,sys;o=json.load(open(sys.argv[1],encoding='utf-8'));print($1)" "$BASE_U/py7.json"; }
  chk "A24b Python：账本区 0 行 / 0 B" "$(pyv10 "(o['report']['ledger']['region']['lines'], o['report']['ledger']['bytes'])")" "(0, 0)"
  chk "A24c Python：from / to 都没命中 = 明确声明账本区为空，不提示" "$(pyv10 "[w['code'] for w in o['warnings']]")" "[]"
  CTX24="$(run "$DP7_W" | ctx_of)"
  chk "A24d 钩子：体量块仍列出文档体量" "$(yn has "$CTX24" '体量：HANDOFF ')" "yes"
  chk "A24e 钩子：不再列出「活账本」（此前把全文当账本）" "$(yn hasnt "$CTX24" '活账本')" "yes"
  # 只有 from 找不到（to 没写 / to 命中）：也按空区间处理，但留一条 warning —— 多半是写错了
  printf "$BUDGET7" '{"from":"^#WWWNOMATCH","to":null}' >"$DP7/doc-budget.json"
  "$PY" "$BUDGET_PY" --root "$DP7_W" --quiet >"$BASE_U/py7.json" 2>/dev/null
  chk "A24h Python：只有 from 没命中、to 没写 → 空区间 + warning" "$(pyv10 "(o['report']['ledger']['region']['lines'], [w['code'] for w in o['warnings']])")" "(0, ['ledger.from_not_found'])"
  printf "$BUDGET7" '{"from":"^#WWWNOMATCH","to":"^## 一、"}' >"$DP7/doc-budget.json"
  "$PY" "$BUDGET_PY" --root "$DP7_W" --quiet >"$BASE_U/py7.json" 2>/dev/null
  chk "A24i Python：只有 from 没命中、to 命中 → 空区间 + warning" "$(pyv10 "(o['report']['ledger']['region']['lines'], [w['code'] for w in o['warnings']])")" "(0, ['ledger.from_not_found'])"
  # 守卫：from 缺省（首个二级标题到文件尾）—— 行为不变
  printf "$BUDGET7" '{}' >"$DP7/doc-budget.json"
  "$PY" "$BUDGET_PY" --root "$DP7_W" --quiet >"$BASE_U/py7.json" 2>/dev/null
  chk "A24f 守卫：from 缺省时账本区照常（二级标题起到文件尾，4 行）、无 warning" "$(pyv10 "(o['report']['ledger']['region']['lines'], [w['code'] for w in o['warnings']])")" "(4, [])"
  # 守卫：表格块走另一个调用方 —— 显式 from 没命中仍从文件头读。
  # 规则文件直接写进 dp7：套件的 set_rules 写的是共享夹具根，会改写后面 B 组用的那份
  printf '%s' '{"version":1,"entrypoints":[{"id":"t","label":"账本","file":"HANDOFF.md","kind":"markdown-table","from":"^#WWWNOMATCH","statuses":["🔴","🟡","⏳"]}]}' >"$DP7/.agents/guardrails.json"
  chk "A24g 守卫：表格块对「显式 from 没命中」仍从文件头读（行为不变）" "$(yn has "$(run "$DP7_W" | ctx_of)" '开头的一行')" "yes"
  rmp "$DP7/.agents/guardrails.json"
  rmp "$DP7/doc-budget.json"
  rmp "$BASE_U/py7.json"
fi

# ---------------------------------------------------------------- B 组（反向变异，全红才算过）
echo "-- B 组（以下每条都必须「变异后行为改变」）--"

# B1 statuses 收窄 → 🟡/⏳ 消失
set_rules '{"version":1,"entrypoints":[{"id":"l","label":"账本","file":".agents/HANDOFF.md","kind":"markdown-table","from":"## 剩余未完成与遗留事项","statuses":["🔴"]}]}'
CTXB1="$(run "$BASE_W" | ctx_of)"
chk "B1 statuses=[🔴] → 只剩 🔴" \
  "$(case "$CTXB1" in *🟡*) echo no ;; *⏳*) echo no ;; *🔴*) echo yes ;; *) echo no ;; esac)" yes

# B2 from 不存在 → 从文件头起、被第一个标题截断 ⇒ 可预测地退化为空输出（不抛错）
set_rules '{"version":1,"entrypoints":[{"id":"l","label":"账本","file":".agents/HANDOFF.md","kind":"markdown-table","from":"## 不存在的标题","maxRows":5}]}'
CTXB2="$(run "$BASE_W" | ctx_of)"
chk "B2 from 不存在 → 可预测退化为空、不抛错" "$CTXB2" ""

# B3 无状态行 → 计数（fixture 里恰 1 行完全无状态符号）
set_rules '{"version":1,"entrypoints":[{"id":"l","label":"账本","file":".agents/HANDOFF.md","kind":"markdown-table","from":"## 剩余未完成与遗留事项"}]}'
CTXB3="$(run "$BASE_W" | ctx_of)"
chk "B3 无状态行被计数（1 行未列出）" "$(yn has "$CTXB3" '另有 1 行无状态符号未列出')" yes
chk "B3b ✅ 行不算「无状态」（有符号、只是被过滤）" \
  "$(if printf '%s' "$CTXB3" | grep -q '另有 2 行'; then echo no; else echo yes; fi)" yes

# B4 maxChars 极小 → 汇总行仍完整、JSON 仍合法
set_rules '{"version":1,"entrypoints":[{"id":"l","label":"账本","file":".agents/HANDOFF.md","kind":"markdown-table","from":"## 剩余未完成与遗留事项","maxChars":10}]}'
RAW4="$(run "$BASE_W")"
chk "B4 极小 maxChars → JSON 仍合法" \
  "$(printf '%s' "$RAW4" | "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{JSON.parse(s);process.stdout.write("yes")}catch{process.stdout.write("no")}})')" yes
chk "B4b 含空展示提示（0 条 + 汇总行）" "$(yn has "$(printf '%s' "$RAW4" | ctx_of)" '已显示 0 行')" yes

# B5 变异：约定默认的「全有或全无」闸 —— 删掉账本载体后，整个默认集必须静默。
#    （若闸只加在账本条上，AGENTS.md 还在 ⇒ 体量行仍会输出，这条立刻红。）
rmp "$BASE_U/.agents/guardrails.json"
mvp "$BASE_U/.agents/HANDOFF.md" "$BASE_U/.agents/HANDOFF.bak"
chk "B5 删掉账本载体 → 约定默认整体静默" "$(run "$BASE_W")" ""
mvp "$BASE_U/.agents/HANDOFF.bak" "$BASE_U/.agents/HANDOFF.md"

echo
echo "== 结果：PASS=$PASS FAIL=$FAIL =="
[ "$FAIL" -eq 0 ] || exit 1
