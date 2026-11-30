// SessionStart 钩子 —— 把 <repo>/.agents/guardrails.json（优先）或 <repo>/.zcode/guardrails.json 的 context 注入上下文。
//
// 补的是这个缺口：工作区级 hooks **默认处于「待信任」**（需逐仓库显式信任才执行，
// 且 hook 声明摘要一变即 stale_digest 失效），所以「项目自带行为约束」的门槛很高。
// 这个用户级插件代替工作区钩子去读项目里的声明文件，于是「项目说了算」重新成立。
//
// 与用户级 guard-bash.js 的分工：
//   guard-bash  = 全局兜底黑名单（对任何项目都一样）
//   本插件      = 项目级增量规则（只在这个项目里生效）
// 两者叠加，互不冲突：additionalContext 是累积的，permissionDecision 取最严。

import { readStdinAsync, field, emitContext, emitPass, emitFailOpen } from "./lib/io.mjs";
import { resolveProject } from "./lib/project.mjs";
import { loadGuardrails } from "./lib/guard.mjs";

// 整段包在 try/catch 里（与 session-entrypoints.mjs 同构）：任何意外抛错都退化为放行（空输出 + exit 0）。
// 没有这层时库函数一抛错，进程就以 exit 1 结束，当次注入直接丢失（tests/hook-fail-open.test.mjs）。
// 兜底走 emitFailOpen 而不是 emitPass：遥测里记成 fail_open 并带错误摘要，否则它与「真放行」分不出来。
try {
  const payload = await readStdinAsync();

  if (field(payload, "hook_event_name", "hookEventName") !== "SessionStart") emitPass();

  const cwd = field(payload, "cwd") || process.cwd();
  const ctx = resolveProject(cwd); // 抛错由外层兜底
  if (ctx.isHome) emitPass(); // home 不是项目

  const g = loadGuardrails(ctx.root);
  if (!g || g.context.length === 0) emitPass();

  const body = g.context.map((s) => `- ${s.trim()}`).join("\n");
  emitContext("SessionStart", `[guardrails] 本项目约定（${g.path}）:\n${body}`);
} catch (err) {
  emitFailOpen(err); // fail-open：读配置出错绝不阻塞会话；遥测里留一笔
}
