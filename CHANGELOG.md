# Changelog

## 1.2.0

- 默认平台地址改为 `https://www.zemodel.cn`
- 安装脚本与文档统一走 GitHub，不再依赖站点下载
- 明确支持豆包、反重力、Claude Code、Cursor、Codex 及任意 Skills Agent

## 1.0.0 — 2026-12-08

首个开源版本。

- 新增 Agent Skill：`SKILL.md` + 零依赖 CLI
- 支持 `status` / `route` / `config` 三个命令
- 三种状态处理：未配置 Key、Key 失效、积分不足
- 返回提示词四段拆解、推荐模型、推荐原因与备选
- 支持 macOS / Linux / Windows 一键安装
- 增加 `node:test` 测试与 GitHub Actions
## 1.1.0 — 2026-12-08

- Skill 行为改为「只选型，不执行」：调用后只返回选型报告并停止，不继续完成原任务
- 新增 `tasks` 命令：一次提交 1–20 个已拆解任务
- 新增 `POST /v1/route/tasks`：逐项返回 token、推荐模型、单价与合计成本，一次请求只扣 0.2 积分
- 新增任务拆解指引与任务 JSON 格式
- 补充 `tasks` 测试，`node:test` 6/6 通过
