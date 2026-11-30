// SessionStart 钩子 —— 把项目级蒸馏记忆注入上下文，并提示怎样新增事实。
//
// 注入三样东西：
//  1. <memoryDir>/MEMORY.md —— 蒸馏后的长期记忆（截断到 MAX_CHARS），有内容才发
//  2. 一句待蒸馏提示 —— 仅当收件箱里有候选时
//  3. 一句「怎样新增事实」的提示 —— 每次都发。候选由 agent 在收尾时自己写（/memory-add），
//     不写这一句，agent 不知道有这条通道，事实就永远进不来
//
// 这里是「记忆闭环」里唯一真正让记忆**生效**的一步：ZCode 没有别的入口能让
// 外部往上下文里塞内容（`outputStyles` 属于 diagnosticOnly，插件改不了系统提示）。
//
// 整段包在 try/catch 里：任何意外抛错（如收件箱目录在读的当口被 clear-inbox 删掉）都退化为
// 放行（空输出 + exit 0）。没有这层时进程以 exit 1 结束，当次注入整体丢失
// （tests/hook-fail-open.test.mjs）。兜底走 emitFailOpen 而不是 emitPass：遥测里记成 fail_open 并带错误摘要，
// 否则它与「真放行」分不出来。

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readStdinAsync, field, emitContext, emitPass, emitFailOpen } from "./lib/io.mjs";
import { resolveProject } from "./lib/project.mjs";
import { listInbox } from "./lib/store.mjs";

// 注入越多越占上下文预算，默认 4000 字符。
const MAX_CHARS = Number(process.env.MEMORY_LOOP_MAX_CHARS) || 4000;

const ADD_HINT =
  "[memory-loop] 本轮若得到值得长期保留的事实（可复用的口径 / 非显然的坑及根因 / 外部系统与环境事实 / 用户偏好），" +
  "收尾时用 /memory-add 写入候选；进度、数字、一次性过程不记。";

try {
  const payload = await readStdinAsync();

  if (field(payload, "hook_event_name", "hookEventName") !== "SessionStart") emitPass();

  const cwd = field(payload, "cwd") || process.cwd();
  const ctx = resolveProject(cwd); // 抛错由外层兜底
  // home 不是项目 —— 放弃，否则等于把全局目录当项目写。
  if (ctx.isHome) emitPass();

  const memFile = join(ctx.memoryDir, "MEMORY.md");
  const parts = [];

  if (existsSync(memFile)) {
    let mem = "";
    try {
      mem = readFileSync(memFile, "utf-8").trim();
    } catch {
      mem = "";
    }
    if (mem) {
      if (mem.length > MAX_CHARS) {
        // 尽量截在行边界上，别把最后一条事实切成半句
        const cut = mem.lastIndexOf("\n", MAX_CHARS);
        mem = `${mem.slice(0, cut > MAX_CHARS * 0.8 ? cut : MAX_CHARS)}\n…（已截断，完整内容见 ${memFile}）`;
      }
      parts.push(`[memory-loop] 本项目长期记忆（${memFile}）:\n${mem}`);
    }
  }

  // 只有「有还没蒸馏的候选」时才提示，避免每次开会话都唠叨。
  const pending = listInbox(ctx).length;
  if (pending > 0) {
    parts.push(
      `[memory-loop] 收件箱有 ${pending} 条待蒸馏的事实候选（${join(ctx.memoryDir, "inbox")}）。` +
        `需要时运行 /memory-loop 蒸馏进 MEMORY.md —— 不运行也没关系，不影响当前任务。`,
    );
  }

  parts.push(ADD_HINT);
  emitContext("SessionStart", parts.join("\n\n"));
} catch (err) {
  emitFailOpen(err); // fail-open：记忆注入失败绝不阻塞会话；遥测里留一笔
}
