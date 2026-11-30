---
name: npx-mcp-startup-failure
description: 当某个用 npx 启动的 MCP server（如官方插件 jev-decisions 的 jev）在 ZCode 里每个会话都连接失败、stderr 报 npm enoent 读 _npx\<hash>\package.json 时使用。内容=怎么从 ZCode 日志追到 npm debug 日志的调用栈、为什么是两份 npm 共用一个缓存、「删缓存条目」要用对那份 npx 才有效、预热加两次握手的验证法、为什么修完要开新会话才算数。
when_to_use: ZCode 日志里出现 `mcp.server.failed` 且该 server 的命令是 `npx`；或用户说某个插件的 MCP 工具不见了、连不上。
license: MIT
metadata:
  author: agent
  version: 1.0.0
---

# 经 npx 启动的 MCP server 起不来

2026-11-30 实证：jev-decisions 插件的 `jev` 在日志保留的七天里每个会话都失败、从未成功。

## 追到调用栈

1. ZCode 日志 `~/.zcode/cli/log/zcode-<日期>.jsonl` 里找 `mcp.server.failed`：`context.stderr` 有 npm 的报错和
   **debug 日志路径**（`%LOCALAPPDATA%\npm-cache\_logs\…-debug-0.log`）。按天统计 connected / failed，
   先分清是「一直坏」还是「偶发」。
2. debug 日志里两行最有用：首行 `verbose cli <node.exe> <npm-cli.js 完整路径>` 说明**这次用的是哪份 npm**；
   `verbose stack` 给出崩在哪。
3. 栈里是 `libnpmexec/lib/index.js` 的 `PackageJson.load`——这是 npx 判定「包已在缓存里、无需安装」之后，
   去读缓存目录顶层的 `package.json`。目录在、文件不在，就 ENOENT。

## 根因：两份 npm 共用一个缓存

- 两份 npm 的 `_npx/<hash>` 是同一个目录：hash 算法相同（包规格的 sha512 取前 16 位）。
- `D:\Env\nodejs` 自带的那份（10.9.2）没有「打标记」这一步，条目不带顶层 `package.json`；
  `AppData\Roaming\npm` 的那份（11.8.0）要读它来写 `_npx` 标记。
- **谁用哪份看 PATH 顺序**：Git Bash 里 `which npx` 解析到 `D:\Env\nodejs`；桌面应用的 PATH 用户级在前，
  ZCode 启动 MCP 时解析到 `AppData\Roaming\npm`。所以在终端里手跑 `npx …` 正常，不代表 ZCode 里正常。
- 旧布局条目 + 11.8.0 = 崩，而且**不自愈**：它认为已经装好，不会重装。
- 这类条目的 `node_modules/.bin` 往往也是空的，所以手工补一个 `package.json` 救不活，只能让它重装。

## 修

1. 删掉 `_npx/<hash>` 这一个条目（hash 就在报错路径里）。先 `ls` 看一眼再删。
2. **用 ZCode 会解析到的那份 npx 预热**，别用 Git Bash 里的 `npx`——那份装出来的还是旧布局，等于白删。
3. 预热时顺手做 MCP 握手：`initialize` → `notifications/initialized` → `tools/list`。首次会触发安装；
   **再跑一次**——第二次走的才是「已安装」那条路径，也就是原先崩的地方。
4. 确认重建的条目落在同一个 hash 目录，且有顶层 `package.json`、`package-lock.json`、
   `node_modules/.bin/` 下的 shim。

握手探针的写法：`cmd.exe /c <npx.cmd 绝对路径> -y <包@版本>`，stdin 逐行写 JSON-RPC，stdout 按行解析；
cwd 用插件启动时的工作区。脚本用 Write 落到仓库外（见 `mimosa-guarded-edits`）。

## 验证要开新会话

ZCode 在会话创建时连接 MCP，当前会话不会重连。修完当场能证明的只有「npx 能启动 server 并完成握手」；
「ZCode 里连上了」要下一个新会话的日志出现 `mcp.server.connected` 才算——入账本当 ⏳ 验证点。

## 同病的其它条目

`%LOCALAPPDATA%\npm-cache\_npx\` 下**没有顶层 `package.json`、而 `node_modules` 里已有目标包**的条目，
被 11.8.0 跑到都会这样崩（空目录或包不在树里的不崩——它会走安装）。清不清由用户定：清掉的副作用是
下次用这些包要重新下载。

## 连上了不等于能用

server 启动不依赖 API key，缺 key 是在调用工具时才报告。插件 `.mcp.json` 里 `${user_config.xxx}` 形式的变量
要在 ZCode 的插件设置里填；`~/.zcode/cli/config.json` 和 `~/.zcode/cli/plugins/data/<插件>/` 里都没有，
就是没填。只看键在不在，别把值打印出来。
