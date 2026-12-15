// Scores a practice conversation with Claude on Ence's 10 sales steps (same rules as the prototype).
import { passcodeOk, json } from '../lib/guard.js';
import { scoringPrompt, normalizeScorecard, isScorable } from '../lib/scoring.js';

const readBody = req => new Promise(resolve => { let d = ''; req.on('data', c => { d += c; if (d.length > 200000) req.destroy(); }); req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch { resolve({}); } }); });

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Use POST' });
  if (!passcodeOk(req)) return json(res, 401, { error: 'passcode', message: 'Enter the demo passcode.' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json(res, 503, { error: 'not_configured', message: 'Scoring is off: ANTHROPIC_API_KEY is not set in Vercel.' });
  const body = req.body && typeof req.body === 'object' ? req.body : await readBody(req);
  const transcript = String(body.transcript ?? '').slice(0, 30000);
  if (transcript.split(/\s+/).filter(Boolean).length < 20) return json(res, 400, { error: 'too_short', message: 'Talk a little longer before scoring.' });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.SCORING_MODEL || 'claude-haiku-5-5', max_tokens: 2500, messages: [{ role: 'user', content: scoringPrompt(transcript) }] }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) return json(res, 502, { error: 'claude', message: out?.error?.message || `Claude said ${r.status}` });
    const text = (out.content ?? []).filter(c => c.type === 'text').map(c => c.text).join('');
    const sc = normalizeScorecard(text, transcript);
    if (!isScorable(sc)) return json(res, 422, { error: 'unscorable', message: 'Claude couldn\'t score this conversation. Try again.' });
    return json(res, 200, sc);
  } catch (e) { return json(res, 502, { error: 'claude', message: 'Could not reach Claude.' }); }
}
