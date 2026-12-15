// Mints a 30-second Deepgram token for the browser. The API key stays on the server.
import { passcodeOk, json } from '../lib/guard.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Use POST' });
  if (!passcodeOk(req)) return json(res, 401, { error: 'passcode', message: 'Enter the demo passcode.' });
  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) return json(res, 503, { error: 'not_configured', message: 'DEEPGRAM_API_KEY is not set in Vercel.' });
  try {
    const r = await fetch('https://api.deepgram.com/v1/auth/grant', { method: 'POST', headers: { Authorization: `Token ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl_seconds: 30 }) });
    const body = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) return json(res, 502, { error: 'deepgram_key', message: 'Deepgram refused the API key: it needs the Member role or higher to start voice sessions. In the Deepgram console, create a new key with the Member (or Admin) role, put it in Vercel as DEEPGRAM_API_KEY, and redeploy.' });
    if (!r.ok || !body.access_token) return json(res, 502, { error: 'deepgram', message: body.err_msg || `Deepgram said ${r.status}` });
    return json(res, 200, { access_token: body.access_token });
  } catch (e) { return json(res, 502, { error: 'deepgram', message: 'Could not reach Deepgram.' }); }
}
