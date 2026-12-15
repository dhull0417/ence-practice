// Lists the AI models Deepgram's voice agent can use with this account, so the page picks one that works.
import { passcodeOk, json } from '../lib/guard.js';

export default async function handler(req, res) {
  if (!passcodeOk(req)) return json(res, 401, { error: 'passcode' });
  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) return json(res, 503, { error: 'not_configured' });
  try {
    const r = await fetch('https://agent.deepgram.com/v1/agent/settings/think/models', { headers: { Authorization: `Token ${key}` } });
    if (!r.ok) return json(res, 502, { error: 'deepgram', status: r.status });
    return json(res, 200, await r.json());
  } catch { return json(res, 502, { error: 'deepgram' }); }
}
