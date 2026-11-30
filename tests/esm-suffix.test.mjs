// 钩子脚本一律用 `.mjs`（2026-11-30）。
//
// 背景：skill-forge 的两个入口和两个库文件曾是 `.js` 却用 ESM 语法，插件目录里又没有 package.json，
// 全靠 Node 22.7 起默认开启的「模块语法探测」才能跑 —— 更低的 Node 上它们以 exit 1 失败，
// 两个钩子静默失效（HANDOFF 第 35 段补记1 查出，第 37 段根治）。
//
// 这里守三件事：
//   1. 插件目录的 hooks/ 下不留 `.js` 脚本（vendored 的 impeccable skills/ 不在范围里，它是上游产物）；
//   2. hooks.json 里登记的每个脚本都真实存在、且是 `.mjs` —— 改名后忘了改 hooks.json，钩子会静默失效，
//      没有任何报错；
//   3. 行为：关掉模块语法探测（--no-experimental-detect-module），入口照常启动。
//      第 3 条依赖 22.7 才有的 flag；Node 不认这个 flag 时 skip（那时 `.mjs` 本来也不靠探测），
//      前两条照常生效。
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PLUGINS = fileURLToPath(new URL("../plugins/", import.meta.url));

// 只看本市场自己的插件；vendored 的上游 skills/ 子树不改名
const OWN_PLUGINS = ["skill-forge", "memory-loop", "project-guardrails", "impeccable"];

function walk(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(abs));
    else out.push(abs);
  }
  return out;
}

/** hooks.json 里登记的脚本：[{ plugin, rel, abs }]。rel 形如 `hooks/session-rules.mjs`。 */
function registeredScripts() {
  const found = [];
  for (const plugin of OWN_PLUGINS) {
    const file = join(PLUGINS, plugin, "hooks", "hooks.json");
    if (!existsSync(file)) continue;
    const cfg = JSON.parse(readFileSync(file, "utf8"));
    for (const groups of Object.values(cfg.hooks ?? {})) {
      for (const group of groups) {
        for (const hook of group.hooks ?? []) {
          for (const arg of hook.args ?? []) {
            const m = typeof arg === "string" && /^\$\{ZCODE_PLUGIN_ROOT\}\/(.+)$/.exec(arg);
            if (m) found.push({ plugin, rel: m[1], abs: join(PLUGINS, plugin, m[1]) });
          }
        }
      }
    }
  }
  return found;
}

test("插件目录的 hooks/ 下不留 .js 脚本", () => {
  const js = OWN_PLUGINS.flatMap((p) => walk(join(PLUGINS, p, "hooks"))).filter((f) => f.endsWith(".js"));
  assert.deepEqual(js, [], "还有 .js 脚本；插件目录没有 package.json，.js 里的 ESM 语法只能靠 Node 的模块语法探测");
});

test("hooks.json 登记的脚本都存在，且都是 .mjs（改名后漏改 hooks.json = 钩子静默失效）", () => {
  const scripts = registeredScripts();
  assert.ok(scripts.length >= 5, `只找到 ${scripts.length} 个登记的脚本，解析 hooks.json 的方式可能过时了`);
  for (const s of scripts) {
    assert.ok(existsSync(s.abs), `${s.plugin}: hooks.json 指向的 ${s.rel} 不存在`);
    assert.ok(s.rel.endsWith(".mjs"), `${s.plugin}: hooks.json 指向的 ${s.rel} 不是 .mjs`);
  }
});

test("关掉模块语法探测，各入口照常启动（Node 不认这个 flag 时跳过）", () => {
  const probe = spawnSync(process.execPath, ["--no-experimental-detect-module", "-e", ""], { encoding: "utf8" });
  if (probe.status !== 0) {
    assert.notEqual(probe.status, 0);
    return; // 这个 Node 没有该 flag：.mjs 不靠探测，本条无需验证
  }
  const cwd = mkdtempSync(join(tmpdir(), "esm-suffix-"));
  try {
    const env = { ...process.env, PLUGIN_TELEMETRY: "off", ZCODE_PLUGIN_DATA: join(cwd, "plugin-data") };
    // impeccable 的入口会去拉引擎（本机没有就会尝试下载），它的启动不在这里测
    const entries = registeredScripts().filter((s) => s.plugin !== "impeccable");
    assert.ok(entries.length >= 5, `只找到 ${entries.length} 个入口`);
    for (const e of entries) {
      const r = spawnSync(process.execPath, ["--no-experimental-detect-module", e.abs], {
        cwd,
        env,
        input: "{}\n",
        encoding: "utf8",
        timeout: 20000,
      });
      assert.equal(r.status, 0, `${e.plugin}/${e.rel} 在没有模块语法探测时起不来：\n${r.stderr}`);
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
