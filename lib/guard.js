// Optional demo passcode so strangers can't spend the Deepgram/Claude credit.
export function passcodeOk(req) {
  const need = process.env.DEMO_PASSCODE;
  if (!need) return true;
  return (req.headers['x-demo-code'] ?? '') === need;
}
export const json = (res, status, body) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };
