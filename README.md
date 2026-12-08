# 择模 Skill · ZeModel Skill

> 让 AI Agent 在动手写之前，先算清该用哪个模型。

[English](README.en.md) · [安装](#安装) · [使用](#使用) · [返回结构](#返回结构) · [开发](#开发)

[![test](https://github.com/changxuanhao/zemodel-skill/actions/workflows/test.yml/badge.svg)](https://github.com/changxuanhao/zemodel-skill/actions/workflows/test.yml)
[![license](https://img.shields.io/github/license/changxuanhao/zemodel-skill)](LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D18-339933)](https://nodejs.org/)

一个可安装到 Claude Code、Cursor、Codex 等 Agent 里的 Skill。用户提出写代码、写文案、翻译、总结、分析等实质任务时，Skill 会先调用[择模 ZeModel](https://chazaiwork.cn)的选型接口，返回：

- 提示词四段拆解：系统提示 / 业务上下文 / 你的提示词 / 模型输出
- 推荐模型、单次成本、月度成本
- 推荐原因与 2–3 个备选
- 本次积分消耗与余额

择模**只做选型，不代理模型调用**。它不会替你生成正文，也不会把正文转发给任何模型厂商。

---

## 为什么需要它

同一个提示词，不同模型的单次成本可能相差几十倍到几百倍。多数人不是不会写提示词，而是**在写之前没有选对模型**。

这个 Skill 把“选型”提前到生成之前：

1. 先识别任务类型与 token 结构
2. 再按能力门槛和成本计算综合价值
3. 给出最划算的模型和一句能看懂的原因
4. 然后 Agent 才继续完成用户的任务

---

## 工作流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant A as Agent
  participant S as 择模 Skill
  participant Z as 择模 API

  U->>A: 写一个合同条款抽取脚本
  A->>S: node scripts/zemodel.mjs status
  alt 没有 Key
    S-->>A: 注册链接 / 配 Key 步骤
    A-->>U: 先完成注册或配置
  else Key 可用
    A->>S: route --prompt "..."
    S->>Z: POST /v1/route
    Z-->>S: 四段拆解 + 推荐 + 原因
    S-->>A: 结构化结果
    A-->>U: 先给选型结论，再完成任务
  end
```

---

## 安装

### macOS / Linux

```bash
curl -fsSL https://raw.githubusercontent.com/changxuanhao/zemodel-skill/main/install.sh | bash
```

默认安装到：

1. `~/.claude/skills/zemodel/`（存在 `~/.claude` 时）
2. `~/.agents/skills/zemodel/`（存在 `~/.agents` 时）
3. 都没有时新建 `~/.claude/skills/zemodel/`

指定目录：

```bash
ZEMODEL_SKILL_DIR="$HOME/.agents/skills/zemodel" \
  curl -fsSL https://raw.githubusercontent.com/changxuanhao/zemodel-skill/main/install.sh | bash
```

### Windows PowerShell

```powershell
irm https://raw.githubusercontent.com/changxuanhao/zemodel-skill/main/install.ps1 | iex
```

### 手动安装

```bash
git clone https://github.com/changxuanhao/zemodel-skill.git ~/.claude/skills/zemodel
```

只需要 `SKILL.md`、`scripts/`、`references/` 三个部分，零依赖，Node 18+ 直接运行。

---

## 配置 API Key

1. 注册 / 登录：[chazaiwork.cn/?auth=register](https://chazaiwork.cn/?auth=register)
2. 打开密钥页：[chazaiwork.cn/me#keys](https://chazaiwork.cn/me#keys)
3. 新建密钥，复制 `zm_` 开头的字符串
4. 写入本地配置：

```bash
node ~/.claude/skills/zemodel/scripts/zemodel.mjs config --key zm_你的密钥
```

也可以使用环境变量：

```bash
export ZEMODEL_API_KEY=zm_你的密钥
```

Key 会写到 `~/.zemodel/config.json`，权限 `0600`。配置命令不会回显完整 Key。

---

## 使用

### 检查状态

```bash
node scripts/zemodel.mjs status
```

返回：

```json
{
  "ok": true,
  "state": "ready",
  "base_url": "https://chazaiwork.cn",
  "models_count": 25,
  "message": "择模 API Key 已配置且有效。"
}
```

`status` 只调用 `GET /v1/models` 验证 Key，**不扣积分**。

### 选型

```bash
node scripts/zemodel.mjs route \
  --prompt "把这份 30 页合同的付款条款抽成 JSON 表格" \
  --monthly-calls 2000
```

输出：

```text
择模建议：DeepSeek V4 Pro（深度求索）
任务识别：结构化抽取
提示词拆解：系统提示词 260 tokens / 业务上下文 0 tokens / 你的提示词 24 tokens / 模型输出 350 tokens
推荐原因：识别为「结构化抽取」任务，输入约 284 tokens、预计输出 350 tokens，DeepSeek V4 Pro 在该任务上的能力分 93.2，综合价值在 25 个在线模型中最高，单次成本 ¥0.012006，比最贵方案省 91.7%，符合「标准」取向。
备选：Kimi K3.1 Pro（¥0.028883/次）、Qwen3.8 Max（¥0.016008/次）
单次成本：¥0.012006 · 本次扣 0.2 积分，余额 998.6
```

需要原始 JSON 时加 `--json`：

```bash
node scripts/zemodel.mjs route --prompt "写一段产品介绍" --json
```

---

## 三种状态怎么处理

| state | 触发条件 | Skill 的行为 |
| --- | --- | --- |
| `ready` | Key 已配置且有效 | 调用 `/v1/route`，返回拆解、推荐与原因 |
| `need_key` | 本地没有 Key | 同时给出注册入口和已有账号的配 Key 步骤 |
| `invalid_key` | Key 无效或已吊销 | 返回密钥页，提示重新创建 |
| `insufficient_points` | 积分不足（`route` 返回） | 返回充值链接，不继续调用 |
| `network_error` | 平台不可达 | 说明原因，先继续完成任务，不阻塞 |

> 没有 Key 时无法在没有凭据的情况下反查“这个用户是否注册过”（避免账号枚举），所以默认同时给出两个入口；用户明确说“没注册”或“注册过”时，只展示对应那一套。

---

## 返回结构

`/v1/route` 的关键字段：

```json
{
  "task": { "type": "extract", "label": "结构化抽取", "auto": true },
  "tokens": { "system": 260, "context": 0, "prompt": 24, "output": 350, "input_total": 284 },
  "prompt_breakdown": [
    { "key": "system", "label": "系统提示词", "tokens": 260, "share_pct": 91.5, "cost_cny": 0.00234 },
    { "key": "context", "label": "业务上下文", "tokens": 0, "share_pct": 0, "cost_cny": 0 },
    { "key": "prompt", "label": "你的提示词", "tokens": 24, "share_pct": 8.5, "cost_cny": 0.000216 },
    { "key": "output", "label": "模型输出", "tokens": 350, "share_pct": null, "cost_cny": 0.00945 }
  ],
  "recommendation": {
    "model": "DeepSeek V4 Pro",
    "vendor": "深度求索",
    "quality": 93.2,
    "per_call": 0.012006
  },
  "reason": "识别为「结构化抽取」任务……",
  "alternatives": [
    { "model": "Kimi K3.1 Pro", "per_call": 0.028883, "reason": "能力分 96.3，单次 ¥0.028883，作为备选。" }
  ],
  "usage": { "points_cost": 0.2, "points_balance": 998.6 }
}
```

---

## CLI 参考

```text
node scripts/zemodel.mjs status
node scripts/zemodel.mjs route --prompt "..." [--json] [--monthly-calls 10000] [--mode std|quality|save] [--task auto|code|reasoning|writing|translate|extract|chat|agent|vision|long|math]
node scripts/zemodel.mjs config --key zm_xxx [--base-url https://chazaiwork.cn]
```

环境变量：

| 变量 | 说明 |
| --- | --- |
| `ZEMODEL_API_KEY` | 优先级高于配置文件 |
| `ZEMODEL_BASE_URL` | 平台地址，默认 `https://chazaiwork.cn` |
| `ZEMODEL_CONFIG` | 自定义配置文件路径 |

---

## 支持的 Agent

| 环境 | Skill 目录 |
| --- | --- |
| Claude Code / Claude Desktop | `~/.claude/skills/zemodel/` |
| 通用 Agent Skills | `~/.agents/skills/zemodel/` |
| 项目内生效 | `<project>/.claude/skills/zemodel/` |

Skill 通过 `SKILL.md` 的 `description` 自动触发。也可以直接对 Agent 说：“先用择模查一下这个提示词该用哪个模型。”

---

## 隐私与安全

- 择模只接收提示词做选型，**不把提示词转发给任何模型厂商**。
- 平台不代理模型调用，不返回模型正文。
- API Key 只存在本地 `~/.zemodel/config.json` 或环境变量中，权限 `0600`。
- CLI 不会把完整 Key 打进日志；`config` 命令也不回显完整 Key。
- 发现安全问题请不要开公开 Issue，走 GitHub Security Advisories，见 [SECURITY.md](SECURITY.md)。

---

## 开发

```bash
git clone https://github.com/changxuanhao/zemodel-skill.git
cd zemodel-skill
npm test
```

项目结构：

```text
zemodel-skill/
├── SKILL.md                 # Agent 读取的技能说明
├── scripts/zemodel.mjs      # 零依赖 CLI：status / route / config
├── references/setup.md      # 安装与配置细节
├── install.sh               # macOS / Linux 安装脚本
├── install.ps1              # Windows 安装脚本
├── test/                    # node:test 测试
└── .github/workflows/test.yml
```

打包平台分发包：

```bash
npm run pack
```

会在 `dist/zemodel-skill.zip` 生成可上传到择模平台 `/skill` 页的压缩包。

---

## 贡献

欢迎提 Issue 和 PR。请先读 [CONTRIBUTING.md](CONTRIBUTING.md)。

## License

[MIT](LICENSE) © 2026 changxuanhao