#!/usr/bin/env node
/**
 * 择模 ZeModel Skill CLI
 * 零依赖，Node 18+。
 *
 *   node scripts/zemodel.mjs status [--json]
 *   node scripts/zemodel.mjs route --prompt "..." [--json]
 *   node scripts/zemodel.mjs tasks --tasks-file tasks.json [--json]
 *   node scripts/zemodel.mjs config --key zm_xxx [--base-url https://...]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DEFAULT_BASE = 'https://www.zemodel.cn';
const CONFIG_PATH = process.env.ZEMODEL_CONFIG || path.join(os.homedir(), '.zemodel', 'config.json');

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function writeConfig(patch) {
  const dir = path.dirname(CONFIG_PATH);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const next = { ...readConfig(), ...patch };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2) + '\n', { mode: 0o600 });
  try { fs.chmodSync(CONFIG_PATH, 0o600); } catch {}
  return next;
}

function normalizeBase(url) {
  return String(url || DEFAULT_BASE).trim().replace(/\/+$/, '');
}

function resolveBase(config) {
  return normalizeBase(process.env.ZEMODEL_BASE_URL || config.base_url || DEFAULT_BASE);
}

function resolveKey(config) {
  const envKey = String(process.env.ZEMODEL_API_KEY || '').trim();
  if (envKey) return { key: envKey, source: 'env' };
  const fileKey = String(config.api_key || '').trim();
  if (fileKey) return { key: fileKey, source: 'config' };
  return { key: '', source: null };
}

function links(base) {
  return {
    base_url: base,
    register_url: base + '/?auth=register',
    login_url: base + '/?auth=login',
    keys_url: base + '/me#keys',
    recharge_url: base + '/me#orders',
    skill_url: base + '/#/skill'
  };
}

function out(obj) {
  process.stdout.write(JSON.stringify(obj, null, 2) + '\n');
}

function parseArgs(argv) {
  const cmd = argv[0] || 'help';
  const opts = {};
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const eq = a.indexOf('=');
    if (eq > 0) {
      opts[a.slice(2, eq)] = a.slice(eq + 1);
      continue;
    }
    const name = a.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      opts[name] = next;
      i++;
    } else {
      opts[name] = true;
    }
  }
  return { cmd, opts };
}

async function request(base, pathname, { method = 'GET', key, body } = {}) {
  const headers = { Accept: 'application/json' };
  if (key) headers.Authorization = 'Bearer ' + key;
  if (body) headers['Content-Type'] = 'application/json';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(base + pathname, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, text };
  } finally {
    clearTimeout(timer);
  }
}

async function status() {
  const config = readConfig();
  const base = resolveBase(config);
  const l = links(base);
  const { key, source } = resolveKey(config);

  if (!key) {
    out({
      ok: true,
      state: 'need_key',
      ...l,
      config_path: CONFIG_PATH,
      key_source: null,
      message: '未检测到 API Key。新用户先注册；已有账号直接创建 Key。',
      steps: [
        '打开注册链接，注册并登录（新用户赠送 100 积分 / 7 天）',
        '打开密钥页，点“新建密钥”，复制 zm_ 开头的 Key',
        '执行 node scripts/zemodel.mjs config --key zm_你的密钥'
      ],
      existing_steps: [
        '打开密钥页，点“新建密钥”，复制 zm_ 开头的 Key',
        '执行 node scripts/zemodel.mjs config --key zm_你的密钥'
      ]
    });
    return;
  }

  try {
    const r = await request(base, '/v1/models', { key });
    if (r.status === 401) {
      out({
        ok: false,
        state: 'invalid_key',
        ...l,
        config_path: CONFIG_PATH,
        key_source: source,
        message: 'API Key 无效或已吊销，请重新创建。',
        steps: [
          '打开密钥页，新建一把密钥',
          '执行 node scripts/zemodel.mjs config --key zm_新密钥'
        ]
      });
      return;
    }
    if (r.status !== 200) {
      out({
        ok: false,
        state: 'network_error',
        ...l,
        config_path: CONFIG_PATH,
        key_source: source,
        http_status: r.status,
        message: r.json?.error?.message || r.json?.error || ('平台返回 HTTP ' + r.status)
      });
      return;
    }
    const count = Array.isArray(r.json?.data) ? Math.max(0, r.json.data.length - 1) : null;
    out({
      ok: true,
      state: 'ready',
      ...l,
      config_path: CONFIG_PATH,
      key_source: source,
      models_count: count,
      message: '择模 API Key 已配置且有效。'
    });
  } catch (e) {
    out({
      ok: false,
      state: 'network_error',
      ...l,
      config_path: CONFIG_PATH,
      key_source: source,
      message: '无法连接择模平台：' + (e.name === 'AbortError' ? '请求超时' : e.message)
    });
  }
}

async function route(opts) {
  const config = readConfig();
  const base = resolveBase(config);
  const l = links(base);
  const { key, source } = resolveKey(config);

  if (!key) {
    out({
      ok: false,
      state: 'need_key',
      ...l,
      message: '未配置择模 API Key，先注册或创建 Key。'
    });
    return;
  }

  let prompt = String(opts.prompt || '').trim();
  if (!prompt && !process.stdin.isTTY) {
    prompt = fs.readFileSync(0, 'utf8').trim();
  }
  if (!prompt) {
    out({ ok: false, state: 'bad_request', message: '缺少 --prompt' });
    return;
  }

  const body = {
    prompt,
    monthly_calls: Math.max(1, Number(opts['monthly-calls'] || opts.monthly_calls || 10000)),
    mode: ['std', 'quality', 'save'].includes(opts.mode) ? opts.mode : 'std',
    task: opts.task || 'auto'
  };

  try {
    const r = await request(base, '/v1/route', { method: 'POST', key, body });
    if (r.status === 401) {
      out({ ok: false, state: 'invalid_key', ...l, message: 'API Key 无效或已吊销。' });
      return;
    }
    if (r.status === 402) {
      out({
        ok: false,
        state: 'insufficient_points',
        ...l,
        required_points: r.json?.error?.required_points ?? null,
        balance: r.json?.error?.balance ?? null,
        message: r.json?.error?.message || '积分不足，请先充值。'
      });
      return;
    }
    if (r.status !== 200 || !r.json?.ok) {
      out({
        ok: false,
        state: 'api_error',
        ...l,
        http_status: r.status,
        message: r.json?.error?.message || r.json?.error || ('接口返回 HTTP ' + r.status)
      });
      return;
    }

    if (opts.json) {
      out({ ok: true, state: 'ready', key_source: source, ...r.json });
      return;
    }

    const d = r.json.data;
    const b = d.prompt_breakdown || [];
    const line = (x) => `${x.label} ${x.tokens} tokens`;
    const alts = (d.alternatives || []).map((x) => `${x.model}（¥${x.per_call}/次）`).join('、');
    process.stdout.write(
      [
        `择模建议：${d.recommendation.model}（${d.recommendation.vendor}）`,
        `任务识别：${d.task.label}`,
        `提示词拆解：${b.map(line).join(' / ')}`,
        `推荐原因：${d.reason}`,
        alts ? `备选：${alts}` : '',
        d.cost?.saving_vs_priciest_pct != null ? `省钱对比：比最贵方案省 ${d.cost.saving_vs_priciest_pct}%` : '',
        `单次成本：¥${d.cost.per_call} · 本次扣 ${d.usage?.points_cost ?? 0} 积分，余额 ${d.usage?.points_balance ?? '—'}`
      ].filter(Boolean).join('\n') + '\n'
    );
  } catch (e) {
    out({
      ok: false,
      state: 'network_error',
      ...l,
      message: '无法连接择模平台：' + (e.name === 'AbortError' ? '请求超时' : e.message)
    });
  }
}

function readTasksInput(opts) {
  let raw = '';
  if (opts['tasks-file'] && opts['tasks-file'] !== true) {
    raw = fs.readFileSync(String(opts['tasks-file']), 'utf8');
  } else if (opts.tasks && opts.tasks !== true) {
    raw = String(opts.tasks);
  } else if (!process.stdin.isTTY) {
    raw = fs.readFileSync(0, 'utf8');
  }
  if (!raw.trim()) return null;
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) return { prompt: '', tasks: parsed };
  return {
    prompt: String(parsed.prompt || ''),
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : []
  };
}

function money(n) {
  const v = Number(n) || 0;
  return '¥' + v.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
}

function cell(s) {
  return String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

function num(n) {
  return Math.round(Number(n) || 0).toLocaleString('en-US');
}

function pct(n) {
  return (Math.round((Number(n) || 0) * 10) / 10).toFixed(1) + '%';
}

function indent(s) {
  return String(s || '').split('\n').map((line) => '  ' + line).join('\n');
}

async function tasksCmd(opts) {
  const config = readConfig();
  const base = resolveBase(config);
  const l = links(base);
  const { key, source } = resolveKey(config);

  if (!key) {
    out({ ok: false, state: 'need_key', ...l, message: '未配置择模 API Key，先注册或创建 Key。' });
    return;
  }

  let input;
  try {
    input = readTasksInput(opts);
  } catch (e) {
    out({ ok: false, state: 'bad_request', message: '任务 JSON 解析失败：' + e.message });
    return;
  }
  if (!input || !input.tasks.length) {
    out({ ok: false, state: 'bad_request', message: '缺少任务列表。用 --tasks-file 传入 JSON，或从 stdin 读取。' });
    return;
  }

  const body = {
    prompt: input.prompt,
    tasks: input.tasks,
    monthly_calls: Math.max(1, Number(opts['monthly-calls'] || opts.monthly_calls || 10000)),
    mode: ['std', 'quality', 'save'].includes(opts.mode) ? opts.mode : 'std',
    out_level: opts['out-level'] || 'std'
  };

  try {
    const r = await request(base, '/v1/route/tasks', { method: 'POST', key, body });
    if (r.status === 401) {
      out({ ok: false, state: 'invalid_key', ...l, message: 'API Key 无效或已吊销。' });
      return;
    }
    if (r.status === 402) {
      out({
        ok: false,
        state: 'insufficient_points',
        ...l,
        required_points: r.json?.error?.required_points ?? null,
        balance: r.json?.error?.balance ?? null,
        message: r.json?.error?.message || '积分不足，请先充值。'
      });
      return;
    }
    if (r.status !== 200 || !r.json?.ok) {
      out({
        ok: false,
        state: 'api_error',
        ...l,
        http_status: r.status,
        message: r.json?.error?.message || r.json?.error || ('接口返回 HTTP ' + r.status)
      });
      return;
    }

    if (opts.json) {
      out({ ok: true, state: 'ready', key_source: source, ...r.json });
      return;
    }

    const d = r.json.data;
    const ov = d.overview || {};
    const lines = [
      `择模选型：共 ${ov.task_count} 项 · 单轮 ${money(ov.cost?.per_call)} · 月 ${num(ov.monthly_calls)} 次 ${money(ov.cost?.per_month)}`
    ];
    if (ov.cost?.saving_vs_priciest != null) {
      lines.push(`省钱结论：比最贵方案省 ${money(ov.cost.saving_vs_priciest)}（${pct(ov.cost.saving_vs_priciest_pct)}）`);
    } else if (ov.cost?.saving_vs_priciest_pct != null) {
      lines.push(`省钱结论：比最贵方案省 ${pct(ov.cost.saving_vs_priciest_pct)}`);
    }
    if (ov.optimization) {
      const o = ov.optimization;
      lines.push(`提示词优化：输入 ${num(o.prompt_tokens_before)} → ${num(o.prompt_tokens_after)} tokens（省 ${pct(o.saved_pct)}），单轮再省 ${money(o.saving_per_call)}，月省 ${money(o.saving_per_month)}`);
    }
    lines.push(
      '',
      '| # | 任务 | 类型 | 提示词 | 输出 | 推荐模型 | 单次 | 比最贵省 |',
      '| --- | --- | --- | ---: | ---: | --- | ---: | ---: |'
    );
    for (const x of d.tasks) {
      const save = x.cost?.saving_vs_priciest != null
        ? `${money(x.cost.saving_vs_priciest)}（${pct(x.cost.saving_vs_priciest_pct)}）`
        : '—';
      const promptCell = x.optimization?.tokens
        ? `${x.tokens.prompt}→${x.optimization.tokens.after}`
        : (x.tokens.prompt ?? x.tokens.input);
      lines.push(`| ${cell(x.id)} | ${cell(x.title)} | ${cell(x.task?.label || x.task?.type || '—')} | ${promptCell} | ${x.tokens.output} | ${cell(x.recommendation.model)} | ${money(x.cost.per_call)} | ${save} |`);
    }
    lines.push('', '逐项建议：');
    for (const x of d.tasks) {
      lines.push('');
      lines.push(`${x.id} ${x.title}`);
      lines.push(`  类型：${x.task?.label || x.task?.type || '—'} · 推荐：${x.recommendation.model} · 单次 ${money(x.cost.per_call)}`);
      if (x.cost?.saving_vs_priciest != null) {
        lines.push(`  省钱：比最贵方案省 ${money(x.cost.saving_vs_priciest)}（${pct(x.cost.saving_vs_priciest_pct)}）`);
      }
      if (x.reason) lines.push(`  理由：${x.reason}`);
      if (x.optimization?.prompt) {
        const o = x.optimization;
        lines.push('  建议提示词：');
        lines.push(indent(o.prompt));
        lines.push(`  预计：${num(o.tokens.before)} → ${num(o.tokens.after)} tokens（省 ${pct(o.tokens.saved_pct)}），单次再省 ${money(o.cost.saving_per_call)}`);
      } else {
        lines.push('  建议提示词：未提供；可在 tasks.json 的 optimized_prompt 中补一条更精简的版本。');
      }
    }
    lines.push('', `合计：输入 ${num(ov.tokens?.input)} / 输出 ${num(ov.tokens?.output)} tokens · 单轮 ${money(ov.cost?.per_call)} · 月 ${money(ov.cost?.per_month)}`);
    if (ov.optimization) {
      lines.push(`优化后：单轮 ${money(ov.optimization.cost_after)} · 月省 ${money(ov.optimization.saving_per_month)}`);
    }
    lines.push(`本次扣 ${d.usage?.points_cost ?? 0} 积分，余额 ${d.usage?.points_balance ?? '—'}`);
    process.stdout.write(lines.join('\n') + '\n');
  } catch (e) {
    out({
      ok: false,
      state: 'network_error',
      ...l,
      message: '无法连接择模平台：' + (e.name === 'AbortError' ? '请求超时' : e.message)
    });
  }
}

function configCmd(opts) {
  const patch = {};
  if (opts['base-url']) patch.base_url = normalizeBase(opts['base-url']);
  if (opts.key && opts.key !== true) {
    const key = String(opts.key).trim();
    if (!/^zm_[A-Za-z0-9]+$/.test(key)) {
      out({ ok: false, state: 'bad_request', message: 'Key 格式不对，应以 zm_ 开头。' });
      return;
    }
    patch.api_key = key;
  }
  if (!Object.keys(patch).length) {
    const cfg = readConfig();
    const key = String(cfg.api_key || '');
    out({
      ok: true,
      config_path: CONFIG_PATH,
      base_url: resolveBase(cfg),
      has_key: Boolean(key),
      key_preview: key ? key.slice(0, 7) + '…' + key.slice(-4) : null
    });
    return;
  }
  writeConfig(patch);
  const cfg = readConfig();
  out({
    ok: true,
    config_path: CONFIG_PATH,
    base_url: resolveBase(cfg),
    has_key: Boolean(cfg.api_key),
    message: '已保存。Key 只写入本地配置文件，不会回显。'
  });
}

function help() {
  process.stdout.write(`择模 ZeModel Skill CLI

  node scripts/zemodel.mjs status
      检查 API Key 是否可用，返回 ready / need_key / invalid_key

  node scripts/zemodel.mjs route --prompt "提示词" [--json]
      调用选型接口，返回提示词拆解、推荐模型、推荐原因与积分余额

  node scripts/zemodel.mjs tasks --tasks-file tasks.json [--json]
      提交已拆解的任务清单，返回每项任务的 token、推荐模型与价格

  node scripts/zemodel.mjs config --key zm_xxx [--base-url https://...]
      把 Key 写入 ~/.zemodel/config.json（0600）

环境变量：ZEMODEL_API_KEY、ZEMODEL_BASE_URL、ZEMODEL_CONFIG
`);
}

const { cmd, opts } = parseArgs(process.argv.slice(2));
if (cmd === 'status') await status();
else if (cmd === 'route') await route(opts);
else if (cmd === 'tasks') await tasksCmd(opts);
else if (cmd === 'config') configCmd(opts);
else help();