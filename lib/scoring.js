// Sales coaching: Ence's starter first-visit steps, the scoring prompt, and checking Claude's answer.
// Every result must be backed by an exact quote from the transcript; anything else is "no_evidence".
export const NOT_ENOUGH = 'Not enough evidence';

// Ence's first-visit steps, built on Jeff Shore's 4:2 Formula (4 discovery categories, 2 vision agreements)
// and Myers Barnes' new home sales methods. Inspired by, not endorsed by, either author.
export const STEPS = [
  { id: 'relationship', name: 'Relationship', weight: 6, source: 'Shore 4:2 (Relationship) · Barnes (greeting)',
    criteria: 'Warm welcome, learns and uses names, an easy personal question before any product talk.' },
  { id: 'motivation', name: 'Motivation: why move, why now', weight: 12, source: 'Shore 4:2 (Motivation) · Barnes (the why)',
    criteria: 'Asks what is prompting the move and why now, instead of jumping to bedrooms or budget.' },
  { id: 'dissatisfaction', name: 'Current Dissatisfaction', weight: 14, source: 'Shore 4:2 (Current Dissatisfaction)',
    criteria: 'Asks what is not working in their current home and digs deeper with follow-up questions.' },
  { id: 'future_promise', name: 'Future Promise: must-haves and why', weight: 10, source: 'Shore 4:2 (Future Promise) · Barnes (why it matters)',
    criteria: 'Asks about must-haves for the next home and why each one matters to them.' },
  { id: 'summary_dissatisfaction', name: 'Vision agreement: Summary Dissatisfaction', weight: 10, source: 'Shore 4:2 (Summary Dissatisfaction) · Barnes (sum it up)',
    criteria: 'Restates the buyer\'s problems with staying where they are and gets their agreement.' },
  { id: 'summary_solution', name: 'Vision agreement: Summary Solution', weight: 12, source: 'Shore 4:2 (Summary Solution) · Barnes (sell the lifestyle)',
    criteria: 'Previews the home that solves their problems, then ties the plan, rooms or homesite to their own words.' },
  { id: 'value_before_price', name: 'Value before price', weight: 8, source: 'Shore (defer price, no incentive reflex) · Barnes (value, not price)',
    criteria: 'When price, rates or incentives come up early, acknowledges, defers until value is clear and returns to discovery; never leads with incentives.' },
  { id: 'objections', name: 'Objections as signposts', weight: 6, source: 'Barnes (objection steps) · Shore (closing cycle)',
    criteria: 'Hears the concern out, restates it, answers it, and confirms it is resolved.' },
  { id: 'urgency', name: 'Why today', weight: 8, source: 'Barnes (why buy today) · Shore (cost of waiting)',
    criteria: 'Gives an honest reason to act now, tied to their timeline or to the dissatisfaction that will not go away.' },
  { id: 'ask', name: 'Ask for the sale or the return appointment', weight: 14, source: 'Shore (ask for the return appointment) · Barnes (always ask)',
    criteria: 'Asks for the commitment, or names the next step, why it matters and offers two specific times. "Call me if you need anything" or a buyer-initiated next step is partial at best.' },
];

// How a sales manager would coach each gap, in the spirit of Shore and Barnes (paraphrased, not their scripts).
export const COACHING_TIPS = {
  relationship: 'Role-play the first 60 seconds with no product talk: names, then one easy personal question.',
  motivation: 'Practice turning any early question back to "What\'s prompting the move right now?"',
  dissatisfaction: 'Drill three layers of "tell me more" on one thing that isn\'t working in their current home.',
  future_promise: 'For every must-have, follow with "Why is that important to you?"',
  summary_dissatisfaction: 'Before touring, recap their problems with staying put in one sentence and get a yes.',
  summary_solution: 'Name the two needs this plan solves before the tour and point back to them in each room and at the homesite.',
  value_before_price: 'Rehearse acknowledge, defer, gain agreement, back to discovery for every early price or incentive question.',
  objections: 'Rehearse the six most common objections: hear it out, restate, confirm, answer, confirm it\'s resolved, then close.',
  urgency: 'Build the timeline back from their move date with them, and connect waiting to what isn\'t working now.',
  ask: 'End every visit with a named next step and two specific times, then send a personal follow-up within 30 minutes.',
};
export const NOT_HEARD = 'Not heard';
export const RESULTS = ['hit', 'partial', 'missed', 'no_evidence'];
export const RESULT_LABEL = { hit: 'Hit', partial: 'Partial', missed: 'Missed', no_evidence: NOT_ENOUGH };
const FLAG_FOR = { dissatisfaction: 'no_dissatisfaction', ask: 'no_ask', value_before_price: 'price_first' };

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
const heard = v => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 200) : NOT_HEARD);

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
    formula: { dissatisfaction: heard(o.formula?.dissatisfaction), promise: heard(o.formula?.promise), cost: heard(o.formula?.cost), fear: heard(o.formula?.fear) },
  };
}

// A scorecard worth saving: Claude's answer was readable and at least one step has a result.
export const isScorable = sc => Boolean(sc && sc.readable && sc.steps.some(s => s.result !== 'no_evidence'));

export function scoringPrompt(transcript) {
  const shape = '{"steps":[{"id":"<step id>","result":"hit|partial|missed|no_evidence","quote":"<exact words from the transcript>","reason":"<one short sentence naming the principle>"}],"summary":"<2 sentences>","strength":"<one sentence>","growthArea":"<one sentence>","nextStep":"<one concrete thing to do next visit>","formula":{"dissatisfaction":"<what was heard, or Not heard>","promise":"<what was heard, or Not heard>","cost":"<what was heard, or Not heard>","fear":"<what was heard, or Not heard>"},"topics":["competitors|incentives|rate buydowns|HOA|resale comparisons"]}';
  return `You are a new home sales coach scoring one Ence Homes model home visit. Coach in the spirit of Jeff Shore's 4:2 Formula and Myers Barnes' new home sales methods:
- The buyer is on a mission to improve their life. Discovery comes first: Relationship, Motivation, Current Dissatisfaction, Future Promise (the 4). They lead to two vision agreements: Summary Dissatisfaction and Summary Solution (the 2).
- Buyers act when Current Dissatisfaction × Future Promise outweighs Cost + Fear. Dissatisfaction is the strongest motivator.
- Keep asking why a feature matters; sum up what you heard and get agreement; sell the lifestyle, not the house.
- Value before price: defer early price or incentive questions until value is clear; incentives are a price apology.
- Objections are signposts that show interest: hear, restate, confirm, answer, confirm, then close.
- Every buyer needs to know why today. Customers need to be led: always ask for the sale, or for a return appointment with a reason and two specific times.
Return ONLY JSON with this shape: ${shape}
Include all ${STEPS.length} steps, in this order:
${STEPS.map(s => `- ${s.id}: ${s.name}. ${s.criteria}`).join('\n')}
Rules:
- "hit" = clearly done; "partial" = started but incomplete; "missed" = the conversation shows it was not done; "no_evidence" = you can't tell (for objections, use no_evidence if the buyer raised none).
- For hit and partial, "quote" must be copied word for word from the transcript (at least 4 words). Never paraphrase. If you can't quote it, use "no_evidence".
- Never guess. Use only what was said.
- The formula read lists what the buyer actually said about each factor, or "Not heard".
- Feedback is for the sales agent: specific, kind and practical, and names the principle (for example "Summary Dissatisfaction" or "why today").
- Never include prices, budgets or dollar figures in the feedback, reasons or formula.
- topics lists only topics actually discussed.

TRANSCRIPT:
${String(transcript).slice(0, 30000)}`;
}
