---
name: zemodel
description: 在生成任何需要大模型完成的实质任务前，先调用择模（ZeModel）选型接口：拆解提示词的 token 结构、推荐最省钱的可用模型并说明推荐原因。用户写代码、写文案、翻译、总结、分析、做表、出方案或提出“用什么模型”时触发；也用于查询择模注册链接、API Key 配置和 Skill 安装。
---

# 择模 ZeModel 选型 Skill

择模只做两件事：判断这条提示词该用哪个模型、大概花多少钱。它不代理模型调用，也不转发你的正文。你的任务仍然由你当前使用的模型完成。

## 什么时候必须先调用

用户提出**需要由大模型完成的实质任务**时，在开始写答案、写代码或调用其他模型之前，先跑一次择模：

- 写代码、改代码、解释代码
- 写文案、方案、邮件、报告
- 翻译、总结、提取、分类
- 分析数据、读文档、做表格
- 用户直接问“这个任务用哪个模型”“怎么调用最省”

以下情况不要调用：打招呼、闲聊、确认收到、纯平台操作问答、用户明确说“不要查择模”。

## 第一步：检查配置

在 Skill 目录下执行：

```bash
node scripts/zemodel.mjs status
```

返回 JSON 中的 `state` 决定下一步：

| state | 含义 | 你要做的 |
| --- | --- | --- |
| `ready` | Key 已配置且有效 | 进入第二步 |
| `need_key` | 没有检测到 Key | 按下面“没有 Key”处理 |
| `invalid_key` | Key 无效或已吊销 | 让用户重新创建 Key，再执行配置命令 |
| `insufficient_points` | 积分不足（`route` 返回） | 返回充值链接和步骤，不要继续调用 |
| `network_error` | 平台不可达 | 说明原因，先继续完成用户任务，不要卡住 |

## 没有 Key 时怎么回

不要猜测用户有没有注册。`status` 会同时返回 `register_url`（新用户）、`keys_url`（已有账号）和两套步骤：`steps` 是注册流程，`existing_steps` 是已有账号的配 Key 流程。

- 用户说“没注册”：只给 `steps`。
- 用户说“注册过”：只给 `existing_steps`。
- 用户没说明：用一句话同时给出两个入口，让用户自己选，不要只假设其中一种。

**还没注册：**

1. 打开注册链接：`<base_url>/?auth=register`
2. 注册后会自动赠送 100 积分（7 天有效），先够做约 500 次选型
3. 登录后打开 `<base_url>/me#keys`，点“新建密钥”，复制 `zm_` 开头的 Key
4. 回到 Agent，执行：

```bash
node scripts/zemodel.mjs config --key zm_你的密钥
```

**已经注册，只差 Key：**

1. 打开 `<base_url>/me#keys`
2. 点“新建密钥”，名字随便填，复制生成的 `zm_...`
3. 执行上面的 `config --key` 命令，或设置环境变量 `ZEMODEL_API_KEY`

Key 只会显示一次。不要把它写进代码、日志、Git 或聊天记录。配置命令会把 Key 写到 `~/.zemodel/config.json`，文件权限 0600。

## 第二步：调用选型

```bash
node scripts/zemodel.mjs route --prompt "<用户的原始提示词>" --json
```

可选参数：

- `--monthly-calls 10000`：月调用次数，默认 10000
- `--mode std|quality|save`：标准 / 质量优先 / 极致省钱，默认 `std`
- `--task auto|code|reasoning|writing|translate|extract|chat|agent|vision|long|math`：默认 `auto`

成功时返回：

- `data.task.label`：识别出的任务类型
- `data.prompt_breakdown`：系统提示、业务上下文、你的提示词、模型输出四段的 token 与成本
- `data.recommendation`：推荐模型、厂商、能力分、单次成本
- `data.reason`：推荐原因
- `data.alternatives`：2–3 个备选及各自原因
- `data.usage`：本次扣了多少积分、还剩多少

## 第三步：先给结论，再干活

在正式回答前，用 3–5 行告诉用户：

```text
择模建议：<推荐模型>（<厂商>）
提示词拆解：系统 <n> / 上下文 <n> / 你的提示词 <n> / 预计输出 <n> tokens
推荐原因：<data.reason>
备选：<模型 A>（¥x/次）、<模型 B>（¥y/次）
本次选型扣 <points_cost> 积分，余额 <points_balance>
```

然后继续完成用户原本的任务。不要因为择模推荐了某个模型，就声称自己已经调用了它；你只是拿到了选型建议。

如果用户不想看过程，只保留“推荐模型 + 一句原因 + 单次成本”。

## 输出与计费边界

- 每次成功选型扣 0.2 积分，失败不扣。
- 平台不返回模型正文，也不代用户调用模型。
- 积分不足时接口返回 402，`state` 为 `insufficient_points`；把充值链接 `<base_url>/me#orders` 给用户。
- 不要循环重试扣费接口；一次任务只查一次，用户要求换取向时再查。

## 安装位置

- Claude Code：`~/.claude/skills/zemodel/`
- 通用 Agent Skills：`~/.agents/skills/zemodel/`
- 项目内：`<项目>/.claude/skills/zemodel/`

安装脚本会自动选择已存在的目录。手动安装时把本目录整体复制过去即可。