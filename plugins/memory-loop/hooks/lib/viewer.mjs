// 生成式单档 HTML 记忆检视器（零外部依赖、零 CDN、离线双击即开、XSS 安全转义）。
// 默认输出：<memoryDir>/.viewer.html（建议 gitignore，随时可重建）。

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { listInbox } from "./store.mjs";
import { auditMemory, listLayerFiles, writeTextAtomic } from "./memory-ops.mjs";

/** 将 JSON 安全嵌入 <script type="application/json">，防止 </script> 与 HTML 注入。 */
export function safeEmbedJson(obj) {
  return JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function parseBulletItems(text, file, layer, brokenSet, staleLineSet) {
  const items = [];
  const lines = String(text ?? "").split(/\r?\n/);
  let section = file;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const hm = /^#{1,3}\s+(.+)$/.exec(line);
    if (hm) {
      section = hm[1].trim();
      continue;
    }
    if (!/^\s*[-*]\s+/.test(line)) continue;
    const body = line.replace(/^\s*[-*]\s+/, "").trim();
    const dm = /\b(20\d{2}-\d{2}-\d{2})\b/.exec(body);
    let type = "fact";
    if (/pitfall|坑|根因/i.test(body)) type = "pitfall";
    else if (/convention|口径|约定/i.test(body)) type = "convention";
    else if (/preference|偏好|口味/i.test(body)) type = "preference";
    else if (/pointer|指针|见\s*`/i.test(body)) type = "pointer";
    const lineNo = i + 1;
    const broken = [...brokenSet].filter((r) => body.includes(r));
    const stale = staleLineSet.has(`${file}:${lineNo}`);
    items.push({
      id: `${file}:${lineNo}`,
      layer,
      file,
      line: lineNo,
      section,
      type,
      date: dm ? dm[1] : "",
      text: body,
      brokenPaths: broken,
      stale,
    });
  }
  return items;
}

/** 收集全部记忆与审计快照，生成单档 HTML 并原子落盘。 */
export function generateViewerHtml(ctx, { outPath, maxChars, threshold, maxAgeDays, staleDays } = {}) {
  const audit = auditMemory(ctx, { maxChars, threshold, maxAgeDays, staleDays });
  const inbox = listInbox(ctx);
  const brokenByFile = new Map();
  for (const b of audit.brokenPaths) {
    if (!brokenByFile.has(b.file)) brokenByFile.set(b.file, new Set());
    brokenByFile.get(b.file).add(b.ref);
  }
  const staleSet = new Set(audit.staleEntries.map((s) => `${s.file}:${s.line}`));

  const items = [];
  const memFile = join(ctx.memoryDir, "MEMORY.md");
  const memRaw = existsSync(memFile) ? readFileSync(memFile, "utf-8") : "";
  if (memRaw) {
    items.push(...parseBulletItems(memRaw, "MEMORY.md", "memory", brokenByFile.get("MEMORY.md") ?? new Set(), staleSet));
  }
  for (const t of listLayerFiles(ctx, "topics")) {
    const raw = readFileSync(t.abs, "utf-8");
    items.push(...parseBulletItems(raw, t.rel, "topics", brokenByFile.get(t.rel) ?? new Set(), staleSet));
  }
  for (const a of listLayerFiles(ctx, "archive")) {
    const raw = readFileSync(a.abs, "utf-8");
    items.push(...parseBulletItems(raw, a.rel, "archive", new Set(), new Set()));
  }

  const memLower = memRaw.toLowerCase();
  const inboxView = inbox.map((rec) => {
    const probe = rec.fact.trim().slice(0, 24).toLowerCase();
    return {
      ...rec,
      layer: "inbox",
      file: `inbox/${rec.id}.json`,
      overlap: probe.length >= 6 && memLower.includes(probe),
    };
  });

  const payload = {
    generatedAt: new Date().toISOString(),
    root: ctx.root,
    memoryDir: ctx.memoryDir,
    audit,
    items,
    inbox: inboxView,
  };

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>memory-loop 记忆检视器</title>
<style>
  :root { --bg:#0b1020; --card:#131b2e; --border:#25314d; --text:#e2e8f0; --muted:#94a3b8; --ok:#34d399; --warn:#fbbf24; --err:#fb7185; --accent:#38bdf8; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.5; }
  .wrap { max-width:1100px; margin:0 auto; padding:20px; }
  h1 { margin:0 0 6px; font-size:20px; }
  .sub { color:var(--muted); font-size:13px; margin-bottom:16px; word-break:break-all; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:12px; margin-bottom:16px; }
  .stat { background:var(--card); border:1px solid var(--border); border-radius:10px; padding:12px 14px; }
  .stat .k { font-size:12px; color:var(--muted); }
  .stat .v { font-size:20px; font-weight:700; margin-top:4px; }
  .bar { height:8px; background:#1e293b; border-radius:99px; overflow:hidden; margin-top:8px; }
  .bar > i { display:block; height:100%; background:var(--ok); }
  .bar.warn > i { background:var(--warn); }
  .bar.err > i { background:var(--err); }
  .controls { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:14px; }
  input, select, button, textarea { background:var(--card); color:var(--text); border:1px solid var(--border); border-radius:8px; padding:8px 10px; font-size:13px; }
  input[type=search] { flex:1; min-width:220px; }
  button { cursor:pointer; }
  button:hover { border-color:var(--accent); }
  .card { background:var(--card); border:1px solid var(--border); border-radius:10px; padding:12px 14px; margin-bottom:10px; }
  .meta { display:flex; flex-wrap:wrap; gap:6px; font-size:12px; color:var(--muted); margin-bottom:6px; }
  .tag { padding:1px 7px; border-radius:99px; border:1px solid var(--border); font-size:11px; }
  .tag.ok { color:var(--ok); border-color:var(--ok); }
  .tag.warn { color:var(--warn); border-color:var(--warn); }
  .tag.err { color:var(--err); border-color:var(--err); }
  .tag.accent { color:var(--accent); border-color:var(--accent); }
  .body { white-space:pre-wrap; word-break:break-word; font-size:14px; }
  mark { background:#854d0e; color:#fef08a; padding:0 2px; border-radius:3px; }
  details { margin-top:16px; background:var(--card); border:1px solid var(--border); border-radius:10px; padding:12px 14px; }
  summary { cursor:pointer; font-weight:600; }
  pre { background:#060913; padding:10px; border-radius:8px; overflow:auto; font-size:12px; border:1px solid var(--border); }
  .row { display:flex; flex-wrap:wrap; gap:8px; margin-top:8px; }
  .row > * { flex:1; min-width:180px; }
</style>
</head>
<body>
<div class="wrap">
  <h1>memory-loop 记忆检视器</h1>
  <div class="sub" id="subtitle"></div>
  <div class="grid" id="dashboard"></div>
  <div class="controls">
    <input type="search" id="q" placeholder="搜索关键词（空格分隔 AND 匹配）…" />
    <select id="layer">
      <option value="all">全部分层</option>
      <option value="memory">MEMORY.md 常驻</option>
      <option value="topics">topics/ 专题</option>
      <option value="inbox">inbox/ 待蒸馏</option>
      <option value="archive">archive/ 已归档</option>
    </select>
    <select id="type">
      <option value="all">全部类型</option>
      <option value="pitfall">pitfall</option>
      <option value="convention">convention</option>
      <option value="fact">fact</option>
      <option value="preference">preference</option>
      <option value="pointer">pointer</option>
    </select>
    <select id="health">
      <option value="all">全部健康态</option>
      <option value="issues">仅告警（断径/过时/重复）</option>
    </select>
  </div>
  <div id="list"></div>

  <details>
    <summary>一键生成 CLI 指令（新增候选 / 软删归档，走标准审计通道）</summary>
    <div class="row">
      <select id="cmd-type">
        <option value="pitfall">pitfall</option>
        <option value="convention">convention</option>
        <option value="fact">fact</option>
        <option value="preference">preference</option>
        <option value="pointer">pointer</option>
      </select>
      <select id="cmd-conf">
        <option value="">confidence（默认 high）</option>
        <option value="high">high</option>
        <option value="medium">medium</option>
        <option value="low">low</option>
      </select>
      <input id="cmd-ev" placeholder="evidence（提交号/文件）" />
      <input id="cmd-sup" placeholder="supersedes（可选，取代旧说法关键词）" />
    </div>
    <div class="row">
      <textarea id="cmd-fact" rows="2" placeholder="输入事实一句话（用于生成 add 指令）"></textarea>
    </div>
    <div class="row">
      <button id="copy-add" type="button">复制 add 指令</button>
    </div>
    <pre id="cmd-preview"></pre>
  </details>
</div>
<script id="memory-data" type="application/json">${safeEmbedJson(payload)}</script>
<script>
const DATA = JSON.parse(document.getElementById("memory-data").textContent);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));
const hi = (text, terms) => {
  let out = esc(text);
  for (const t of terms) {
    if (!t) continue;
    const re = new RegExp(t.replace(/[.*+?^\${}()|[\\]\\\\]/g, "\\\\$&"), "gi");
    out = out.replace(re, (m) => "<mark>" + m + "</mark>");
  }
  return out;
};

document.getElementById("subtitle").textContent =
  DATA.memoryDir + " · 生成于 " + DATA.generatedAt + " · 只读单档视图（不绕过蒸馏与 git 审计）";

const m = DATA.audit.memory;
const pct = Math.round((m.usageRatio || 0) * 100);
const barCls = m.truncated ? "bar err" : (m.nearLimit ? "bar warn" : "bar");
document.getElementById("dashboard").innerHTML = [
  '<div class="stat"><div class="k">MEMORY.md 注入预算</div><div class="v">' + m.chars + ' / ' + m.maxChars + ' (' + pct + '%)</div><div class="' + barCls + '"><i style="width:' + Math.min(100, pct) + '%"></i></div></div>',
  '<div class="stat"><div class="k">待蒸馏收件箱</div><div class="v">' + DATA.audit.inbox.pending + ' 条</div><div class="k">最旧 ' + DATA.audit.inbox.oldestPendingDays + ' 天' + (DATA.audit.inbox.overThreshold ? ' · 已达预警门槛' : '') + '</div></div>',
  '<div class="stat"><div class="k">分层文件</div><div class="v">' + DATA.audit.topics.count + ' 专题 / ' + DATA.audit.archive.count + ' 归档</div><div class="k">总条目 ' + DATA.items.length + ' 条</div></div>',
  '<div class="stat"><div class="k">健康审计</div><div class="v">' + DATA.audit.brokenPaths.length + ' 断径 / ' + DATA.audit.staleEntries.length + ' 过时</div><div class="k">' + (DATA.audit.ok ? '全部正常' : DATA.audit.warnings.length + ' 项警告') + '</div></div>',
].join("");

const allRows = [
  ...DATA.items,
  ...DATA.inbox.map((r) => ({
    id: r.id, layer: "inbox", file: r.file, line: 0, section: "待蒸馏候选",
    type: r.type, date: (r.ts || "").slice(0, 10), text: r.fact,
    evidence: r.evidence, files: r.files, confidence: r.confidence, supersedes: r.supersedes,
    brokenPaths: [], stale: false, overlap: r.overlap,
  })),
];

function render() {
  const q = document.getElementById("q").value.trim();
  const terms = q ? q.toLowerCase().split(/\\s+/).filter(Boolean) : [];
  const layer = document.getElementById("layer").value;
  const type = document.getElementById("type").value;
  const health = document.getElementById("health").value;
  const filtered = allRows.filter((r) => {
    if (layer !== "all" && r.layer !== layer) return false;
    if (type !== "all" && r.type !== type) return false;
    if (health === "issues" && !(r.brokenPaths.length || r.stale || r.overlap)) return false;
    if (terms.length) {
      const hay = [r.text, r.section, r.file, r.evidence || "", r.supersedes || "", (r.files || []).join(" ")].join(" ").toLowerCase();
      if (!terms.every((t) => hay.includes(t))) return false;
    }
    return true;
  });
  const el = document.getElementById("list");
  if (!filtered.length) {
    el.innerHTML = '<div class="card"><div class="body">无匹配条目</div></div>';
    return;
  }
  el.innerHTML = filtered.map((r) => {
    const tags = [
      '<span class="tag accent">' + esc(r.layer) + '</span>',
      '<span class="tag">' + esc(r.type) + '</span>',
      r.date ? '<span class="tag">' + esc(r.date) + '</span>' : '',
      r.confidence ? '<span class="tag">conf:' + esc(r.confidence) + '</span>' : '',
      r.supersedes ? '<span class="tag warn">supersedes:' + esc(r.supersedes) + '</span>' : '',
      r.brokenPaths.length ? '<span class="tag err">断径:' + esc(r.brokenPaths.join(", ")) + '</span>' : '',
      r.stale ? '<span class="tag warn">超期未复核</span>' : '',
      r.overlap ? '<span class="tag warn">疑似与 MEMORY 重复</span>' : '',
    ].filter(Boolean).join(" ");
    const loc = esc(r.file) + (r.line ? ":" + r.line : "") + " · " + esc(r.section);
    const extra = [
      r.evidence ? "evidence: " + r.evidence : "",
      r.files && r.files.length ? "files: " + r.files.join(", ") : "",
    ].filter(Boolean).join(" | ");
    const archBtn = (r.layer === "memory" || r.layer === "topics")
      ? '<button type="button" data-match="' + esc(r.text.slice(0, 32)) + '" data-from="' + esc(r.file) + '" class="copy-arch">复制归档指令</button>'
      : '';
    return '<div class="card"><div class="meta">' + tags + '<span>' + loc + '</span>' + archBtn + '</div><div class="body">' + hi(r.text, terms) + '</div>' + (extra ? '<div class="meta" style="margin-top:6px">' + esc(extra) + '</div>' : '') + '</div>';
  }).join("");
  el.querySelectorAll(".copy-arch").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cmd = 'node "$ML" archive --from ' + JSON.stringify(btn.dataset.from) + ' --match ' + JSON.stringify(btn.dataset.match) + ' --reason "请填写淘汰或取代原因"';
      document.getElementById("cmd-preview").textContent = cmd;
      if (navigator.clipboard) navigator.clipboard.writeText(cmd).catch(() => {});
    });
  });
}

function buildAddCmd() {
  const t = document.getElementById("cmd-type").value;
  const f = document.getElementById("cmd-fact").value.trim() || "请填写事实一句话";
  const ev = document.getElementById("cmd-ev").value.trim();
  const sup = document.getElementById("cmd-sup").value.trim();
  const conf = document.getElementById("cmd-conf").value;
  const parts = ['node "$ML" add', '--type', t, '--fact', JSON.stringify(f)];
  if (ev) parts.push('--evidence', JSON.stringify(ev));
  if (sup) parts.push('--supersedes', JSON.stringify(sup));
  if (conf) parts.push('--confidence', conf);
  return parts.join(" ");
}

["q","layer","type","health"].forEach((id) => document.getElementById(id).addEventListener("input", render));
["cmd-type","cmd-conf","cmd-ev","cmd-sup","cmd-fact"].forEach((id) => {
  document.getElementById(id).addEventListener("input", () => {
    document.getElementById("cmd-preview").textContent = buildAddCmd();
  });
});
document.getElementById("copy-add").addEventListener("click", () => {
  const cmd = buildAddCmd();
  document.getElementById("cmd-preview").textContent = cmd;
  if (navigator.clipboard) navigator.clipboard.writeText(cmd).catch(() => {});
});
document.getElementById("cmd-preview").textContent = buildAddCmd();
render();
</script>
</body>
</html>
`;

  const target = outPath ? outPath : join(ctx.memoryDir, ".viewer.html");
  writeTextAtomic(target, html);
  return {
    generated: true,
    file: target,
    bytes: Buffer.byteLength(html, "utf-8"),
    items: items.length,
    inbox: inboxView.length,
    audit: {
      ok: audit.ok,
      chars: audit.memory.chars,
      maxChars: audit.memory.maxChars,
      usageRatio: audit.memory.usageRatio,
      truncated: audit.memory.truncated,
      brokenPaths: audit.brokenPaths.length,
      staleEntries: audit.staleEntries.length,
    },
  };
}
