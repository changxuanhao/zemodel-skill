# 择模 Skill 安装与配置

## 安装

### 方式一：命令行安装（推荐）

macOS / Linux：

```bash
curl -fsSL https://raw.githubusercontent.com/changxuanhao/zemodel-skill/main/install.sh | bash
```

Windows PowerShell：

```powershell
irm https://raw.githubusercontent.com/changxuanhao/zemodel-skill/main/install.ps1 | iex
```

安装脚本会把 Skill 放到第一个存在的目录：

1. `~/.claude/skills/zemodel/`（Claude Code / Claude Desktop）
2. `~/.agents/skills/zemodel/`（通用 Agent Skills）
3. 都不存在时新建 `~/.claude/skills/zemodel/`

豆包、反重力等 Agent 可在其技能/插件设置中导入 ZIP，或设置 `ZEMODEL_SKILL_DIR` 指向它读取的目录。

也可以指定目录：

```bash
ZEMODEL_SKILL_DIR="$HOME/.agents/skills/zemodel" \
  curl -fsSL https://raw.githubusercontent.com/changxuanhao/zemodel-skill/main/install.sh | bash
```

### 方式二：下载压缩包

1. 下载 `https://github.com/changxuanhao/zemodel-skill/archive/refs/heads/main.zip`
2. 解压到 `~/.claude/skills/zemodel/`
3. 确认目录里有 `SKILL.md`、`scripts/zemodel.mjs`

## 配置 Key

1. 注册 / 登录：`https://www.zemodel.cn/?auth=register`
2. 打开密钥页：`https://www.zemodel.cn/me#keys`
3. 新建密钥，复制 `zm_` 开头的字符串
4. 执行：

```bash
node ~/.claude/skills/zemodel/scripts/zemodel.mjs config --key zm_你的密钥
```

也可以使用环境变量：

```bash
export ZEMODEL_API_KEY=zm_你的密钥
```

## 自检

```bash
node ~/.claude/skills/zemodel/scripts/zemodel.mjs status
```

看到 `"state": "ready"` 就配置成功。

## 任务拆解

把需求拆进 `~/.zemodel/tasks.json`，一次提交：

```bash
node ~/.claude/skills/zemodel/scripts/zemodel.mjs tasks --tasks-file ~/.zemodel/tasks.json
```

接口为 `POST /v1/route/tasks`，返回每项任务的 token、推荐模型、单次价格和汇总成本。Skill 只输出这份报告，不会继续执行任务。

## 常见问题

**提示 need_key**
本地没有找到 Key。先确认是否执行过 `config --key`，或环境变量是否在当前终端生效。

**提示 invalid_key**
Key 被吊销或复制不完整。回密钥页新建一把，再执行一次 `config --key`。

**提示 insufficient_points**
积分不足。打开 `https://www.zemodel.cn/me#orders` 充值，最低 99 元 / 1000 积分。

**公司网络访问不了**
Skill 会返回 `network_error`。此时只说明平台不可达并停止，不要改为直接执行用户任务。

**任务 JSON 解析失败**
检查 `~/.zemodel/tasks.json` 是否为合法 JSON，`tasks` 是否为数组，每项是否都有 `title` 和 `prompt`。