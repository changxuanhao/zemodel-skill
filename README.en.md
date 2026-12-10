# ZeModel Skill

> AI model selection, token-cost estimation and prompt optimization for agents: pick the right model, see the savings, and shorten the prompt before writing.

[![test](https://github.com/changxuanhao/zemodel-skill/actions/workflows/test.yml/badge.svg)](https://github.com/changxuanhao/zemodel-skill/actions/workflows/test.yml)
[![license](https://img.shields.io/github/license/changxuanhao/zemodel-skill)](LICENSE)

An installable Skill for Doubao, Antigravity, Claude Code, Cursor, Codex and any other agent. When a substantive task appears, it first breaks the request into 1–8 executable tasks, classifies each task, writes a tighter prompt, submits the list to [ZeModel](https://www.zemodel.cn), and returns per-task tokens, recommended model, price, savings versus the priciest option, and the extra savings from prompt optimization.

**It only returns the estimate and stops.** The original task is not executed in the same turn.

ZeModel only makes recommendations. It does **not** proxy model calls or forward your prompt to model vendors.

## Install

macOS / Linux:

```bash
curl -fsSL https://github.com/changxuanhao/zemodel-skill/raw/main/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://github.com/changxuanhao/zemodel-skill/raw/main/install.ps1 | iex
```

Manual:

```bash
git clone https://github.com/changxuanhao/zemodel-skill.git ~/.claude/skills/zemodel
```

## Configure

1. Create an account: [www.zemodel.cn/?auth=register](https://www.zemodel.cn/?auth=register)
2. Create an API key: [www.zemodel.cn/me#keys](https://www.zemodel.cn/me#keys)
3. Save it locally:

```bash
node ~/.claude/skills/zemodel/scripts/zemodel.mjs config --key zm_your_key
```

Or use `ZEMODEL_API_KEY`.

## Use

```bash
node scripts/zemodel.mjs status
node scripts/zemodel.mjs tasks --tasks-file ~/.zemodel/tasks.json
```

`tasks` accepts a JSON object with a `tasks` array (`id`, `title`, `prompt`, optional `task` / `ctx_tokens`), submits all tasks in one request, and returns the itemized quote. `status` validates the key without consuming credits; a successful `tasks` call costs 0.2 credits.

## Output

- `overview`: task count, total input/output tokens, per-call and monthly cost
- `tasks[]`: per-task tokens, recommended model, per-call cost, reason, alternatives
- `usage`: credits charged and remaining balance

## States

| state | meaning |
| --- | --- |
| `ready` | key is valid, route can run |
| `need_key` | no local key; returns both registration and key setup steps |
| `invalid_key` | key revoked or invalid |
| `insufficient_points` | not enough credits |
| `network_error` | ZeModel is unreachable |

## Security

- The key is stored in `~/.zemodel/config.json` with `0600` permissions.
- The CLI never prints the full key.
- Prompts are sent to ZeModel for selection only, not to model vendors.

## Development

```bash
npm test
npm run pack
```

MIT © 2026 changxuanhao