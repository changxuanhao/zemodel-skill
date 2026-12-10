import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(root, 'scripts', 'zemodel.mjs');

let server;
let base;

function makeHome() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zemodel-skill-test-'));
  fs.mkdirSync(path.join(dir, 'home'), { recursive: true });
  return path.join(dir, 'home');
}

function run(args, home, extraEnv = {}) {
  const env = {
    ...process.env,
    HOME: home,
    ZEMODEL_CONFIG: path.join(home, '.zemodel', 'config.json'),
    ZEMODEL_BASE_URL: base,
    ...extraEnv
  };
  delete env.ZEMODEL_API_KEY;
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, ...args], { env });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (c) => (stdout += c));
    child.stderr.on('data', (c) => (stderr += c));
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

function json(result) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test.before(async () => {
  server = http.createServer((req, res) => {
    const auth = req.headers.authorization || '';
    if (req.url === '/v1/models') {
      if (auth !== 'Bearer zm_good') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: { message: 'invalid key' } }));
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ data: [{ id: 'auto' }, { id: 'model-a' }] }));
    }
    if (req.url === '/v1/route') {
      if (auth !== 'Bearer zm_good') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: { message: 'invalid key' } }));
      }
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const input = JSON.parse(body || '{}');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          ok: true,
          data: {
            task: { type: 'extract', label: '结构化抽取', auto: true },
            prompt_breakdown: [
              { key: 'system', label: '系统提示词', tokens: 260, share_pct: 91.5, cost_cny: 0.00234 },
              { key: 'prompt', label: '你的提示词', tokens: 24, share_pct: 8.5, cost_cny: 0.000216 },
              { key: 'output', label: '模型输出', tokens: 350, share_pct: null, cost_cny: 0.00945 }
            ],
            recommendation: { model: 'DeepSeek V4 Pro', vendor: '深度求索', per_call: 0.012006 },
            reason: '识别为「结构化抽取」任务，综合价值最高。',
            alternatives: [{ model: 'Qwen3.8 Max', per_call: 0.016008, reason: '备选。' }],
            cost: { per_call: 0.012006, per_month: 24.01, monthly_calls: 2000 },
            usage: { points_cost: 0.2, points_balance: 998.6 },
            echo_prompt: input.prompt
          }
        }));
      });
      return;
    }
    if (req.url === '/v1/route/tasks') {
      if (auth !== 'Bearer zm_good') {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: { message: 'invalid key' } }));
      }
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const input = JSON.parse(body || '{}');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          ok: true,
          data: {
            request_id: 'zm_tasks_1',
            overview: {
              task_count: input.tasks.length,
              monthly_calls: input.monthly_calls,
              tokens: { input: 900, prompt: 900, output: 700, total: 1600 },
              cost: { currency: 'CNY', per_call: 0.02, per_month: 2, priciest_per_call: 0.2, saving_vs_priciest: 0.18, saving_vs_priciest_pct: 90 },
              optimization: {
                prompt_tokens_before: 900, prompt_tokens_after: 600, saved_tokens: 300, saved_pct: 33.3,
                cost_before: 0.02, cost_after: 0.014, saving_per_call: 0.006, saving_per_month: 0.6
              }
            },
            tasks: input.tasks.map((t, i) => ({
              id: t.id,
              title: t.title,
              task: { type: 'code', label: '代码与技术' },
              tokens: { prompt: 300 + i * 100, input: 300 + i * 100, output: 350, total: 650 + i * 100 },
              recommendation: { model: 'DeepSeek V4 Pro', vendor: '深度求索', per_call: 0.01 },
              cost: { currency: 'CNY', per_call: 0.01, per_month: 1, monthly_calls: input.monthly_calls, priciest_per_call: 0.1, saving_vs_priciest: 0.09, saving_vs_priciest_pct: 90 },
              optimization: t.optimized_prompt ? {
                prompt: t.optimized_prompt,
                tokens: { before: 300 + i * 100, after: 180 + i * 60, saved: 120 + i * 40, saved_pct: 40 },
                cost: { per_call: 0.006, saving_per_call: 0.004, saving_per_month: 0.4 }
              } : null,
              reason: '测试推荐原因',
              alternatives: []
            })),
            usage: { points_cost: 0.2, points_balance: 998.6 }
          }
        }));
      });
      return;
    }
    res.writeHead(404);
    res.end('not found');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('status 在未配置 Key 时返回 need_key 和两套步骤', async () => {
  const out = json(await run(['status'], makeHome()));
  assert.equal(out.state, 'need_key');
  assert.match(out.register_url, /auth=register/);
  assert.match(out.keys_url, /me#keys/);
  assert.ok(out.steps.length >= 3);
  assert.ok(out.existing_steps.length >= 2);
});

test('config 写入后 status 返回 ready，且不回显完整 Key', async () => {
  const home = makeHome();
  const cfg = await run(['config', '--key', 'zm_good'], home);
  assert.equal(cfg.status, 0);
  assert.ok(!cfg.stdout.includes('zm_good'));
  assert.ok(fs.existsSync(path.join(home, '.zemodel', 'config.json')));
  const out = json(await run(['status'], home));
  assert.equal(out.state, 'ready');
  assert.equal(out.models_count, 1);
});

test('无效 Key 返回 invalid_key', async () => {
  const home = makeHome();
  await run(['config', '--key', 'zm_bad'], home);
  const out = json(await run(['status'], home));
  assert.equal(out.state, 'invalid_key');
});

test('route 返回拆解、推荐原因和积分余额', async () => {
  const home = makeHome();
  await run(['config', '--key', 'zm_good'], home);
  const out = json(await run(['route', '--prompt', '把合同付款条款抽成 JSON', '--json'], home));
  assert.equal(out.state, 'ready');
  assert.equal(out.data.recommendation.model, 'DeepSeek V4 Pro');
  assert.equal(out.data.prompt_breakdown.length, 3);
  assert.match(out.data.reason, /结构化抽取/);
  assert.equal(out.data.usage.points_balance, 998.6);
  assert.equal(out.data.echo_prompt, '把合同付款条款抽成 JSON');
});

test('tasks 一次提交多项任务并返回逐项报价', async () => {
  const home = makeHome();
  await run(['config', '--key', 'zm_good'], home);
  const file = path.join(home, 'tasks.json');
  fs.writeFileSync(file, JSON.stringify({
    prompt: '做一个合同抽取工具',
    tasks: [
      { id: 'T1', title: '解析合同', prompt: '提取付款条款', optimized_prompt: '提取付款条款并输出 JSON' },
      { id: 'T2', title: '写校验脚本', prompt: '生成 Node.js 校验脚本', optimized_prompt: '用 Node.js 校验 JSON 字段' }
    ]
  }));
  const result = await run(['tasks', '--tasks-file', file], home);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /择模选型：共 2 项/);
  assert.match(result.stdout, /省钱结论：比最贵方案省 ¥0\.18（90\.0%）/);
  assert.match(result.stdout, /提示词优化：输入 900 → 600 tokens/);
  assert.match(result.stdout, /T1/);
  assert.match(result.stdout, /T2/);
  assert.match(result.stdout, /建议提示词/);
  assert.match(result.stdout, /本次扣 0\.2 积分/);
});

test('route 在没有 Key 时不会发起请求', async () => {
  const out = json(await run(['route', '--prompt', '测试'], makeHome()));
  assert.equal(out.state, 'need_key');
});