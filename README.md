# 择模 Skill · ZeModel Skill

> AI 模型选型、Token 成本估算与提示词优化 Skill：让 Agent 在动手写之前，先算清该用哪个模型、能省多少钱。

[English](README.en.md) · [安装](#安装) · [使用](#使用) · [返回结构](#返回结构) · [开发](#开发)

[![test](https://github.com/changxuanhao/zemodel-skill/actions/workflows/test.yml/badge.svg)](https://github.com/changxuanhao/zemodel-skill/actions/workflows/test.yml)
[![license](https://img.shields.io/github/license/changxuanhao/zemodel-skill)](LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D18-339933)](https://nodejs.org/)

一个可安装到豆包、反重力、Claude Code、Cursor、Codex 等任意 Agent 里的模型选型与 Token 成本优化 Skill。用户提出写代码、写文案、翻译、总结、分析等实质任务时，Skill 会先调用[择模 ZeModel](https://www.zemodel.cn)的选型接口，返回：

- 任务拆解与任务类型判断：代码、推理、长文、写作、翻译、结构化抽取、对话、Agent、多模态、数学
- 每项任务的推荐模型、单次成本、月度成本，以及比最贵方案省多少钱
- 每项任务的提示词优化建议：更精准、更短，并预估省下的 token 和费用
- 推荐原因、2–3 个备选、本次积分消耗与余额

择模**只做选型，不代理模型调用**。它不会替你生成正文，也不会把正文转发给任何模型厂商。

---

## 为什么需要它

同一个提示词，不同模型的单次成本可能相差几十倍到几百倍。多数人不是不会写提示词，而是**在写之前没有选对模型**。

这个 Skill 把“选型”提前到生成之前：

1. 先把用户需求拆成 1–8 个可执行任务，并按最终产出物判断任务类型
2. 为每项任务写一条更精简、更精准的优化提示词
3. 一次提交给择模，逐项识别任务类型、token 结构与推荐模型
4. 算出单次/月度成本、比最贵方案省多少钱、提示词优化后还能再省多少
5. **只返回选型与优化报告，然后停止**，不继续执行原任务

要真正执行，需要用户在下一条消息明确说“继续执行”。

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
    A-->>U: 先完成注册或配置，停止
  else Key 可用
    A->>A: 拆成 T1 / T2 / T3 可执行任务
    A->>S: tasks --tasks-file tasks.json
    S->>Z: POST /v1/route/tasks
    Z-->>S: 逐项 token + 推荐模型 + 价格
    S-->>A: 任务拆解清单
    A-->>U: 只输出报价，不执行任务
  end
```

---

## 安装

### macOS / Linux

```bash
curl -fsSL https://github.com/changxuanhao/zemodel-skill/raw/main/install.sh | bash
```

默认安装到：

1. `~/.claude/skills/zemodel/`（存在 `~/.claude` 时）
2. `~/.agents/skills/zemodel/`（存在 `~/.agents` 时）
3. 都没有时新建 `~/.claude/skills/zemodel/`

指定目录：

```bash
ZEMODEL_SKILL_DIR="$HOME/.agents/skills/zemodel" \
  curl -fsSL https://github.com/changxuanhao/zemodel-skill/raw/main/install.sh | bash
```

### Windows PowerShell

```powershell
irm https://github.com/changxuanhao/zemodel-skill/raw/main/install.ps1 | iex
```

### 手动安装

```bash
git clone https://github.com/changxuanhao/zemodel-skill.git ~/.claude/skills/zemodel
```

只需要 `SKILL.md`、`scripts/`、`references/` 三个部分，零依赖，Node 18+ 直接运行。

---

## 配置 API Key

1. 注册 / 登录：[www.zemodel.cn/?auth=register](https://www.zemodel.cn/?auth=register)
2. 打开密钥页：[www.zemodel.cn/me#keys](https://www.zemodel.cn/me#keys)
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
  "base_url": "https://www.zemodel.cn",
  "models_count": 25,
  "message": "择模 API Key 已配置且有效。"
}
```

`status` 只调用 `GET /v1/models` 验证 Key，**不扣积分**。

### 任务拆解与报价

Agent 先把需求拆成任务，写入 `~/.zemodel/tasks.json`：

```json
{
  "prompt": "把合同付款条款抽成结构化数据并生成校验脚本",
  "tasks": [
    { "id": "T1", "title": "解析付款条款", "task": "extract", "prompt": "从合同文本提取付款节点、金额、比例、触发条件，输出 JSON 数组……", "optimized_prompt": "从合同文本提取付款节点、金额、比例、触发条件，输出 JSON 数组；缺失填 null。", "ctx_tokens": 1200 },
    { "id": "T2", "title": "生成校验脚本", "task": "code", "prompt": "根据 JSON 结构生成 Node.js 校验脚本，检查必填字段和类型……", "optimized_prompt": "用 Node.js 校验 T1 的 JSON：检查必填字段和类型，返回错误数组。" }
  ]
}
```

一次提交：

```bash
node scripts/zemodel.mjs tasks \
  --tasks-file ~/.zemodel/tasks.json \
  --monthly-calls 100
```

输出：

```text
择模选型：共 3 项 · 单轮 ¥0.10103 · 月 100 次 ¥10.1
省钱结论：比最贵方案省 ¥0.2708（72.8%）
提示词优化：输入 2,036 → 1,420 tokens（省 30.3%），单轮再省 ¥0.0186，月省 ¥1.86

| # | 任务 | 类型 | 输入→优化 | 推荐模型 | 单次 | 比最贵省 |
| --- | --- | --- | ---: | --- | ---: | ---: |
| T1 | 解析合同付款条款 | 结构化抽取 | 1482→980 | Kimi K3.1 Pro | ¥0.045894 | ¥0.0912（66.5%） |
| T2 | 生成字段校验脚本 | 代码与技术 | 280→220 | DeepSeek V4 Pro | ¥0.03222 | ¥0.1024（76.1%） |
| T3 | 汇总校验报告 | 创意与文案 | 274→220 | 豆包 Seed 2.0 Pro | ¥0.022915 | ¥0.0772（77.1%） |

逐项建议：

T1 解析合同付款条款
  类型：结构化抽取 · 推荐：Kimi K3.1 Pro · 单次 ¥0.045894
  省钱：比最贵方案省 ¥0.0912（66.5%）
  建议提示词：
    从合同文本提取付款节点、金额、比例、触发条件，输出 JSON 数组；缺失填 null。
  预计：1482 → 980 tokens（省 33.9%），单次再省 ¥0.0124

合计：输入 2,036 / 输出 2,350 tokens · 单轮 ¥0.10103 · 月 ¥10.1
优化后：单轮 ¥0.08243 · 月省 ¥1.86
本次扣 0.2 积分，余额 997.4
```

一次请求提交整个数组，只扣一次积分。需要原始 JSON 时加 `--json`。

单条提示词仍可用 `route` 快速测算：

```bash
node scripts/zemodel.mjs route --prompt "把这份 30 页合同的付款条款抽成 JSON 表格"
```

---

## 三种状态怎么处理

| state | 触发条件 | Skill 的行为 |
| --- | --- | --- |
| `ready` | Key 已配置且有效 | 拆任务并调用 `/v1/route/tasks`，只输出报价 |
| `need_key` | 本地没有 Key | 同时给出注册入口和已有账号的配 Key 步骤，停止 |
| `invalid_key` | Key 无效或已吊销 | 返回密钥页，提示重新创建，停止 |
| `insufficient_points` | 积分不足 | 返回充值链接，停止 |
| `network_error` | 平台不可达 | 说明原因并停止，不改为直接执行任务 |

> 没有 Key 时无法在没有凭据的情况下反查“这个用户是否注册过”（避免账号枚举），所以默认同时给出两个入口；用户明确说“没注册”或“注册过”时，只展示对应那一套。

---

## 返回结构

`/v1/route/tasks` 的关键字段：

```json
{
  "overview": {
    "task_count": 3,
    "monthly_calls": 100,
    "tokens": { "input": 2036, "prompt": 2036, "output": 2350, "total": 4386 },
    "cost": { "per_call": 0.10103, "per_month": 10.1, "priciest_per_call": 0.37183, "saving_vs_priciest": 0.2708, "saving_vs_priciest_pct": 72.8 },
    "optimization": { "prompt_tokens_before": 2036, "prompt_tokens_after": 1420, "saved_tokens": 616, "saved_pct": 30.3, "saving_per_call": 0.0186, "saving_per_month": 1.86 }
  },
  "tasks": [
    {
      "id": "T1",
      "title": "解析合同付款条款",
      "task": { "type": "extract", "label": "结构化抽取" },
      "tokens": { "prompt": 1482, "input": 1482, "output": 350, "total": 1832 },
      "recommendation": { "model": "Kimi K3.1 Pro", "vendor": "月之暗面", "per_call": 0.045894 },
      "cost": { "per_call": 0.045894, "per_month": 4.59, "priciest_per_call": 0.137094, "saving_vs_priciest": 0.0912, "saving_vs_priciest_pct": 66.5 },
      "optimization": { "tokens": { "before": 1482, "after": 980, "saved": 502, "saved_pct": 33.9 }, "cost": { "saving_per_call": 0.0124, "saving_per_month": 1.24 } },
      "reason": "识别为「结构化抽取」任务……",
      "alternatives": [{ "model": "DeepSeek V4 Pro", "per_call": 0.022788 }]
    }
  ],
  "usage": { "points_cost": 0.2, "points_balance": 997.4 }
}
```

---

## CLI 参考

```text
node scripts/zemodel.mjs status
node scripts/zemodel.mjs tasks --tasks-file tasks.json [--json] [--monthly-calls 10000] [--mode std|quality|save] [--out-level short|std|long]
node scripts/zemodel.mjs route --prompt "..." [--json] [--monthly-calls 10000] [--mode std|quality|save] [--task auto|code|reasoning|writing|translate|extract|chat|agent|vision|long|math]
node scripts/zemodel.mjs config --key zm_xxx [--base-url https://www.zemodel.cn]
```

环境变量：

| 变量 | 说明 |
| --- | --- |
| `ZEMODEL_API_KEY` | 优先级高于配置文件 |
| `ZEMODEL_BASE_URL` | 平台地址，默认 `https://www.zemodel.cn` |
| `ZEMODEL_CONFIG` | 自定义配置文件路径 |

---

## 支持的 Agent

| 环境 | Skill 目录 |
| --- | --- |
| 豆包 / 反重力 | 在 Agent 的技能/插件设置中导入，或指向解压目录 |
| Claude Code / Claude Desktop | `~/.claude/skills/zemodel/` |
| 通用 Agent Skills | `~/.agents/skills/zemodel/` |
| 项目内生效 | `<project>/.claude/skills/zemodel/` |
| 任意 Agent | 设置 `ZEMODEL_SKILL_DIR` 指向它读取的 Skill 目录 |

Skill 通过 `SKILL.md` 的 `description` 自动触发。也可以直接对 Agent 说：“先用择模查一下这个提示词该用哪个模型、能省多少钱、怎么改更省 token。”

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
├── scripts/zemodel.mjs      # 零依赖 CLI：status / tasks / route / config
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