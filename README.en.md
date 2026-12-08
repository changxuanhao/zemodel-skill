# ZeModel Skill

> Pick the right model before your Agent starts writing.

[![test](https://github.com/changxuanhao/zemodel-skill/actions/workflows/test.yml/badge.svg)](https://github.com/changxuanhao/zemodel-skill/actions/workflows/test.yml)
[![license](https://img.shields.io/github/license/changxuanhao/zemodel-skill)](LICENSE)

An installable Skill for Claude Code, Cursor, Codex and other agents. Before a substantive task, it calls [ZeModel](https://chazaiwork.cn) to break down the prompt, recommend the most cost-effective model, and explain why.

ZeModel only makes recommendations. It does **not** proxy model calls or forward your prompt to model vendors.

## Install

macOS / Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/changxuanhao/zemodel-skill/main/install.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/changxuanhao/zemodel-skill/main/install.ps1 | iex
```

Manual:

```bash
git clone https://github.com/changxuanhao/zemodel-skill.git ~/.claude/skills/zemodel
```

## Configure

1. Create an account: [chazaiwork.cn/?auth=register](https://chazaiwork.cn/?auth=register)
2. Create an API key: [chazaiwork.cn/me#keys](https://chazaiwork.cn/me#keys)
3. Save it locally:

```bash
node ~/.claude/skills/zemodel/scripts/zemodel.mjs config --key zm_your_key
```

Or use `ZEMODEL_API_KEY`.

## Use

```bash
node scripts/zemodel.mjs status
node scripts/zemodel.mjs route --prompt "Turn the payment terms of this contract into JSON" --json
```

`status` validates the key without consuming credits. `route` costs 0.2 credits per successful call.

## Output

- `prompt_breakdown`: system prompt / business context / your prompt / output tokens
- `recommendation`: recommended model, per-call cost, quality score
- `reason`: why this model
- `alternatives`: 2–3 fallback models with reasons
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