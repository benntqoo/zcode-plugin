// installer/adapters/antigravity.mjs — Phase 1 Antigravity Adapter。
// 最小切片（P3）：memory-loop（原生插件＋根目錄 hooks.json＋protojson shim＋命令降級為技能）+ jtstudio-code-review（技能）。
// 紅線：絕不碰 ~/.agents/skills/jtstudio-code-review/ 及其 9 份安裝態專有語言清單。
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { hashDirectory, hashFileMap, walkRelativeFiles } from "../core/hash.mjs";

const ZCODE_LOCATOR_RE =
  /ML=\$\(node -e "[^"]*installed_plugins\.json[^"]*"\)\/hooks\/lib\/project\.mjs/g;

const AGY_LOCATOR =
  'ML=$(node -e "process.stdout.write(require(\'path\').join(require(\'os\').homedir(),\'.gemini\',\'config\',\'plugins\',\'memory-loop\',\'hooks\',\'lib\',\'project.mjs\'))")';

function stripFrontmatter(md) {
  const norm = md.replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(norm);
  if (!m) return { fm: "", body: norm };
  return { fm: m[1], body: m[2] };
}

function renderDegradedCommandSkill({ name, description, commandMd }) {
  const { body } = stripFrontmatter(commandMd);
  const adapted = body
    .replace(ZCODE_LOCATOR_RE, AGY_LOCATOR)
    .replace(/\$ARGUMENTS/g, "<使用者提供的參數或內容>");
  return [
    "---",
    `name: ${name}`,
    `description: ${JSON.stringify(description)}`,
    "---",
    "",
    `> 本技能由 \`zcode-plugin\` 的 \`/${name}\` 命令自動降級適配至 Antigravity（Antigravity 無自訂插件斜槓命令介面）。`,
    "",
    adapted.trim(),
    "",
  ].join("\n");
}

function buildMemoryLoopFiles(repoRoot) {
  const srcRoot = join(repoRoot, "plugins", "memory-loop");
  const manifest = JSON.parse(readFileSync(join(srcRoot, ".zcode-plugin", "plugin.json"), "utf-8"));
  const files = {};

  // 1. 原生 Antigravity plugin.json
  files["plugin.json"] = `${JSON.stringify(
    {
      name: manifest.name,
      version: manifest.version,
      description: manifest.description,
      author: manifest.author,
    },
    null,
    2,
  )}\n`;

  // 2. 根目錄 hooks.json（Antigravity 原生插件必須放根目錄，採具名 map + type:"command" + 扁平 SessionStart）
  files["hooks.json"] = `${JSON.stringify(
    {
      "memory-loop-session": {
        SessionStart: [
          {
            type: "command",
            command: "node ./shims/antigravity-hook.mjs recall-memory",
            timeout: 10,
          },
        ],
      },
    },
    null,
    2,
  )}\n`;

  // 3. 複製全部 hooks/*.mjs 與 hooks/lib/*.mjs（不含 ZCode 專用 hooks/hooks.json）
  const hooksDir = join(srcRoot, "hooks");
  for (const rel of walkRelativeFiles(hooksDir)) {
    if (rel === "hooks.json") continue;
    files[`hooks/${rel}`] = readFileSync(join(hooksDir, ...rel.split("/")));
  }

  // 4. 薄協議轉譯 shim
  files["shims/antigravity-hook.mjs"] = readFileSync(
    join(repoRoot, "installer", "shims", "antigravity-hook.mjs"),
    "utf-8",
  );

  // 5. 將 ZCode 斜槓命令降級為插件內技能
  const addCmd = readFileSync(join(srcRoot, "commands", "memory-add.md"), "utf-8");
  const loopCmd = readFileSync(join(srcRoot, "commands", "memory-loop.md"), "utf-8");
  files["skills/memory-add/SKILL.md"] = renderDegradedCommandSkill({
    name: "memory-add",
    description:
      "Write a durable project fact candidate into .agents/memory/inbox/ at task close-out (Antigravity skill adapted from /memory-add).",
    commandMd: addCmd,
  });
  files["skills/memory-loop/SKILL.md"] = renderDegradedCommandSkill({
    name: "memory-loop",
    description:
      "Distill .agents/memory/inbox/ candidates into MEMORY.md with --dry-run confirmation, or run status/audit/search/archive/view (Antigravity skill adapted from /memory-loop).",
    commandMd: loopCmd,
  });

  return { version: manifest.version, files, sourceDir: srcRoot };
}

export const antigravityAdapter = {
  id: "antigravity",
  displayName: "Google Antigravity",
  tier: "tier1",
  capabilities: {
    plugins: true,
    hookEvents: ["SessionStart", "PreToolUse", "PostToolUse", "PreInvocation", "PostInvocation", "Stop"],
    hookHandlerType: "command",
    hookProtocol: "protojson_camel",
    skills: true,
    rulesUser: true,
    rulesProject: true,
    subagents: true,
    commands: false,
    mcp: true,
    skillPrecedence: "workspace_first",
  },

  /** 偵測本機 Antigravity 全域設定目錄。 */
  detect({ homeDir = homedir(), configRoot = null } = {}) {
    const root = configRoot ?? join(homeDir, ".gemini", "config");
    const installed = existsSync(root);
    return {
      id: "antigravity",
      installed,
      configRoot: root,
      pluginsDir: join(root, "plugins"),
      skillsDir: join(root, "skills"),
      configJson: join(root, "config.json"),
    };
  },

  /** 產生 Phase 1 最小切片安裝計畫（純函數，不寫盤）。 */
  plan({ repoRoot, scope = "user", mode = "auto", only = null, exclude = null, homeDir = homedir(), configRoot = null, projectRoot = process.cwd() }) {
    const baseRoot =
      scope === "project" ? join(projectRoot, ".agents") : configRoot ?? join(homeDir, ".gemini", "config");
    const onlySet = only && only.length ? new Set(only) : null;
    const excludeSet = exclude && exclude.length ? new Set(exclude) : null;
    const keep = (name) => (!onlySet || onlySet.has(name)) && (!excludeSet || !excludeSet.has(name));

    const actions = [];

    if (keep("memory-loop")) {
      const built = buildMemoryLoopFiles(repoRoot);
      const sourceSha256 = hashDirectory(built.sourceDir);
      const renderedSha256 = hashFileMap(built.files);
      actions.push({
        harness: "antigravity",
        scope,
        kind: "plugin",
        name: "memory-loop",
        version: built.version,
        mode: "copy", // 插件需渲染根目錄 hooks.json 與 shim，強制 copy
        targetPath: join(baseRoot, "plugins", "memory-loop"),
        sourceSha256,
        renderedSha256,
        files: built.files,
        degraded: ["commands:/memory-add -> skill:memory-add", "commands:/memory-loop -> skill:memory-loop"],
      });
    }

    if (keep("jtstudio-code-review")) {
      const srcDir = join(repoRoot, "skills", "jtstudio-code-review");
      const sourceSha256 = hashDirectory(srcDir);
      const skillMode = mode === "copy" ? "copy" : "junction";
      const act = {
        harness: "antigravity",
        scope,
        kind: "skill",
        name: "jtstudio-code-review",
        version: "1.2.0",
        mode: skillMode,
        targetPath: join(baseRoot, "skills", "jtstudio-code-review"),
        sourceSha256,
        degraded: [],
      };
      if (skillMode === "junction") {
        act.linkTarget = srcDir;
        act.renderedSha256 = sourceSha256;
      } else {
        const files = {};
        for (const rel of walkRelativeFiles(srcDir)) {
          files[rel] = readFileSync(join(srcDir, ...rel.split("/")));
        }
        act.files = files;
        act.renderedSha256 = hashFileMap(files);
      }
      actions.push(act);
    }

    return actions;
  },

  /** D5 宿主特定契約檢查（唯讀）。 */
  checkContract({ homeDir = homedir(), configRoot = null } = {}, entries = []) {
    const checks = [];
    const root = configRoot ?? join(homeDir, ".gemini", "config");
    const cfgPath = join(root, "config.json");
    if (existsSync(cfgPath)) {
      try {
        const cfg = JSON.parse(readFileSync(cfgPath, "utf-8"));
        if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) {
          checks.push({ severity: "FAIL", subject: cfgPath, message: "Antigravity config.json 頂層不是物件" });
        } else {
          checks.push({ severity: "PASS", subject: cfgPath, message: "Antigravity config.json JSON 合法" });
        }
      } catch (err) {
        checks.push({ severity: "FAIL", subject: cfgPath, message: `Antigravity config.json 解析失敗：${err.message}` });
      }
    }

    for (const e of entries) {
      if (e.kind !== "plugin") continue;
      const rootHooks = join(e.targetPath, "hooks.json");
      const nestedHooks = join(e.targetPath, "hooks", "hooks.json");
      if (!existsSync(rootHooks)) {
        checks.push({ severity: "FAIL", subject: e.id, message: "原生 Antigravity 插件缺少根目錄 hooks.json" });
        continue;
      }
      if (existsSync(nestedHooks)) {
        checks.push({ severity: "WARN", subject: e.id, message: "存在多餘的 hooks/hooks.json（原生插件只讀根目錄 hooks.json）" });
      }
      try {
        const h = JSON.parse(readFileSync(rootHooks, "utf-8"));
        const groups = Object.values(h);
        const hasFlatSessionStart = groups.some(
          (g) => g && Array.isArray(g.SessionStart) && g.SessionStart.every((item) => item && item.type === "command" && typeof item.command === "string"),
        );
        if (!hasFlatSessionStart) {
          checks.push({ severity: "FAIL", subject: e.id, message: "hooks.json 的 SessionStart 不符合 Antigravity 扁平 type:\"command\" 契約" });
        } else {
          checks.push({ severity: "PASS", subject: e.id, message: "根目錄 hooks.json 符合 Antigravity 契約" });
        }
      } catch (err) {
        checks.push({ severity: "FAIL", subject: e.id, message: `hooks.json 解析失敗：${err.message}` });
      }
      const shim = join(e.targetPath, "shims", "antigravity-hook.mjs");
      if (!existsSync(shim)) {
        checks.push({ severity: "FAIL", subject: e.id, message: "缺少 shims/antigravity-hook.mjs" });
      }
    }
    return checks;
  },
};
