// Sales coaching: Ence's starter first-visit steps, the scoring prompt, and checking Claude's answer.
// Every result must be backed by an exact quote from the transcript; anything else is "no_evidence".
export const NOT_ENOUGH = 'Not enough evidence';

export const STEPS = [
  { id: 'greet', name: 'Warm greeting and names', weight: 6, criteria: 'Welcomes the visitors and learns their names.' },
  { id: 'register', name: 'Registration', weight: 6, criteria: 'Asks the visitor to register or sign in.' },
  { id: 'discover', name: 'Discovery', weight: 16, criteria: 'Asks about timing, motivation, current housing and must-haves.' },
  { id: 'financing', name: 'Financing and lender', weight: 14, criteria: 'Asks about financing, pre-approval or a preferred lender.' },
  { id: 'demo', name: 'Plan tied to needs', weight: 12, criteria: 'Presents a plan and connects it to what the visitor said they need.' },
  { id: 'homesite', name: 'Homesite walk or map', weight: 8, criteria: 'Shows a lot or homesite, in person or on the map.' },
  { id: 'value', name: 'Included features and incentives', weight: 8, criteria: 'Explains included features or current incentives.' },
  { id: 'competition', name: 'Competition and resale', weight: 6, criteria: 'Asks what else they are looking at or compares with resale.' },
  { id: 'urgency', name: 'Urgency without pressure', weight: 8, criteria: 'Gives an honest reason to act soon without pressure.' },
  { id: 'nextstep', name: 'Ask for the next step', weight: 16, criteria: 'Asks for a return visit, lender call, deposit or contract and confirms how to follow up.' },
];
export const RESULTS = ['hit', 'partial', 'missed', 'no_evidence'];
export const RESULT_LABEL = { hit: 'Hit', partial: 'Partial', missed: 'Missed', no_evidence: NOT_ENOUGH };
const FLAG_FOR = { financing: 'no_financing', nextstep: 'no_next_step', homesite: 'no_homesite' };

const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

export function quoteInTranscript(quote, transcript) {
  const q = norm(quote);
  if (q.split(' ').filter(Boolean).length < 3) return false;
  return norm(transcript).includes(q);
}

export function totalScore(steps) {
  const w = Object.fromEntries(STEPS.map(s => [s.id, s.weight]));
  return Math.round(steps.reduce((a, s) => a + (s.result === 'hit' ? w[s.id] : s.result === 'partial' ? w[s.id] / 2 : 0), 0));
}

function parse(raw) {
  if (raw && typeof raw === 'object') return raw;
  const t = String(raw ?? ''), a = t.indexOf('{'), b = t.lastIndexOf('}');
  try { return a >= 0 && b > a ? JSON.parse(t.slice(a, b + 1)) : {}; } catch { return {}; }
}
const text = v => (typeof v === 'string' && v.trim() ? v.trim() : NOT_ENOUGH);

export function normalizeScorecard(raw, transcript) {
  const o = parse(raw);
  const given = Array.isArray(o.steps) ? o.steps : [];
  const readable = given.length > 0;
  const steps = STEPS.map(s => {
    const g = given.find(x => x && x.id === s.id) ?? {};
    let result = RESULTS.includes(g.result) ? g.result : 'no_evidence';
    const quote = typeof g.quote === 'string' ? g.quote.trim() : '';
    // hit/partial need a real quote; "missed" may stand without one (it's about what wasn't said)
    if ((result === 'hit' || result === 'partial') && !quoteInTranscript(quote, transcript)) result = 'no_evidence';
    if (result === 'missed' && !String(transcript ?? '').trim()) result = 'no_evidence';
    return { id: s.id, result, quote: result === 'hit' || result === 'partial' ? quote : '', reason: typeof g.reason === 'string' ? g.reason.trim() : '' };
  });
  const flags = steps.filter(s => s.result === 'missed' && FLAG_FOR[s.id]).map(s => FLAG_FOR[s.id]);
  return {
    steps, total: totalScore(steps), flags, readable,
    summary: text(o.summary), strength: text(o.strength), growthArea: text(o.growthArea), nextStep: text(o.nextStep),
    topics: Array.isArray(o.topics) ? o.topics.filter(t => typeof t === 'string').slice(0, 8) : [],
  };
}

// A scorecard worth saving: Claude's answer was readable and at least one step has a result.
export const isScorable = sc => Boolean(sc && sc.readable && sc.steps.some(s => s.result !== 'no_evidence'));

export function scoringPrompt(transcript) {
  const shape = '{"steps":[{"id":"<step id>","result":"hit|partial|missed|no_evidence","quote":"<exact words from the transcript>","reason":"<one short sentence>"}],"summary":"<2 sentences>","strength":"<one sentence>","growthArea":"<one sentence>","nextStep":"<one concrete thing to do next visit>","topics":["competitors|incentives|rate buydowns|HOA|resale comparisons"]}';
  return `You are a sales coach scoring one Ence Homes model home visit against Ence's sales steps.
Return ONLY JSON with this shape: ${shape}
Include all ${STEPS.length} steps, in this order:
${STEPS.map(s => `- ${s.id}: ${s.name}. ${s.criteria}`).join('\n')}
Rules:
- "hit" = clearly done; "partial" = started but incomplete; "missed" = the conversation shows it was not done; "no_evidence" = you can't tell.
- For hit and partial, "quote" must be copied word for word from the transcript (at least 4 words). Never paraphrase. If you can't quote it, use "no_evidence".
- Never guess. Use only what was said.
- Never include prices, budgets or dollar figures in the feedback or reasons.
- Feedback is for the sales agent: specific, kind, practical. topics lists only topics actually discussed.

TRANSCRIPT:
${String(transcript).slice(0, 30000)}`;
}
