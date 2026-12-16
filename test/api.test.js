import { test } from 'node:test';
import assert from 'node:assert/strict';
import token from '../api/token.js';
import score from '../api/score.js';

const call = async (h, { method = 'POST', headers = {}, body } = {}) => {
  const res = { statusCode: 0, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); } };
  await h({ method, headers, body }, res); return res;
};
test('token: missing key is a clear 503', async () => { delete process.env.DEEPGRAM_API_KEY; const r = await call(token); assert.equal(r.statusCode, 503); });
test('token: passcode enforced when set', async () => {
  process.env.DEMO_PASSCODE = 'ence'; process.env.DEEPGRAM_API_KEY = 'k';
  assert.equal((await call(token)).statusCode, 401);
  global.fetch = async (url, o) => { assert.equal(o.headers.Authorization, 'Token k'); return { ok: true, json: async () => ({ access_token: 'jwt', expires_in: 30 }) }; };
  const r = await call(token, { headers: { 'x-demo-code': 'ence' } });
  assert.equal(r.statusCode, 200); assert.equal(r.body.access_token, 'jwt'); assert.equal(r.headers['Cache-Control'], 'no-store');
  delete process.env.DEMO_PASSCODE;
});
test('score: fabricated quote becomes no_evidence; unreadable answer is 422', async () => {
  process.env.ANTHROPIC_API_KEY = 'a';
  const t = 'Brooke: Welcome in, what are your names? Buyer: We are the Mendes family. Brooke: Have you talked with a lender about a rate buydown yet? Buyer: Not yet, rates scare us. Brooke: Can we set a time Saturday to meet our lender?';
  global.fetch = async () => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: JSON.stringify({ steps: [{ id: 'value_before_price', result: 'hit', quote: 'Have you talked with a lender about a rate buydown yet?' }, { id: 'summary_solution', result: 'hit', quote: 'solar is included on every home' }], strength: 's' }) }] }) });
  const r = await call(score, { body: { transcript: t } });
  assert.equal(r.statusCode, 200);
  assert.equal(r.body.steps.find(s => s.id === 'value_before_price').result, 'hit');
  assert.equal(r.body.steps.find(s => s.id === 'summary_solution').result, 'no_evidence');
  global.fetch = async () => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: 'sorry' }] }) });
  assert.equal((await call(score, { body: { transcript: t } })).statusCode, 422);
});
test('token: a Deepgram key without permission gets a plain explanation', async () => {
  process.env.DEEPGRAM_API_KEY = 'k';
  global.fetch = async () => ({ ok: false, status: 403, json: async () => ({ err_code: 'FORBIDDEN', err_msg: 'Insufficient permissions.' }) });
  const r = await call(token);
  assert.equal(r.statusCode, 502); assert.match(r.body.message, /Member role/);
});
