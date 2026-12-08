# Contributing

感谢你愿意改进择模 Skill。

## 提 Issue

请尽量带上：

- 使用的 Agent（Claude Code / Cursor / Codex / 其他）
- 操作系统与 Node 版本
- 执行的具体命令
- 完整报错或 `status` 输出（**不要贴 API Key**）

涉及 Key、账号、计费的问题，请先看 [references/setup.md](references/setup.md)。

## 提 PR

1. Fork 仓库并从 `main` 切分支
2. 保持零运行时依赖，Node 18+ 可直接运行
3. 新增行为请补 `node:test` 测试
4. 提交前跑：

```bash
npm test
```

5. PR 描述里写清楚：改了什么、为什么改、怎么验证

## 代码约定

- `scripts/zemodel.mjs` 保持单文件、零依赖
- 所有输出给 Agent 的 JSON 必须稳定，新增字段不要破坏旧字段
- 不把 Key、提示词正文、用户账号写进日志
- 错误状态用 `state` 表达，不要用异常中断 Agent 流程

## Commit message

建议使用：

```text
feat: 支持 xxx
fix: 修复 xxx
docs: 更新 xxx
test: 补充 xxx
```