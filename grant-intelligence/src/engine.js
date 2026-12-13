// Assessment engine: pure functions. Node states are always derived from the evidence list,
// so every screen (graph, dashboard, memo, roadmap) reads the same source.
import { NODES, NODE, EDGES, QUESTIONS, Q, AREAS, REVIEWERS, PROPOSAL_DIMENSIONS, RESOURCES, OPPORTUNITY } from './data.js';
import { ADAPTIVE_COUNT, ANCHORS, ASSIST, CLARIFICATION, CRUXES, CRUX_STATUS, DISCOVERY, DISCOVERY_ANSWERS, ETYPE, FIELD_LABEL, PLACEHOLDER_T, PROFILE, REFINE, TESTS, TRANSFER } from './lenses.js';

export const PREREQS = {}; export const DEPENDENTS = {};
NODES.forEach((n) => { PREREQS[n.id] = []; DEPENDENTS[n.id] = []; });
EDGES.forEach(([a, b]) => { PREREQS[b].push(a); DEPENDENTS[a].push(b); });

export function ancestors(id, seen = new Set()) { PREREQS[id].forEach((p) => { if (!seen.has(p)) { seen.add(p); ancestors(p, seen); } }); return seen; }
export function descendants(id, seen = new Set()) { DEPENDENTS[id].forEach((p) => { if (!seen.has(p)) { seen.add(p); descendants(p, seen); } }); return seen; }

export const STATE = {
  demonstrated: { label: 'Demonstrated', long: 'Demonstrated understanding', tone: 'ok' },
  partial: { label: 'Developing', long: 'Partial or developing understanding', tone: 'warn' },
  gap: { label: 'Gap observed', long: 'Knowledge gap observed', tone: 'bad' },
  unassessed: { label: 'Not assessed', long: 'Not yet assessed', tone: 'idle' },
};
export const STATE_ORDER = ['demonstrated', 'partial', 'gap', 'unassessed'];
export const QUALITY_STATE = { strong: 'demonstrated', partial: 'partial', weak: 'gap' };
export const QUALITY_LABEL = { strong: 'Strong', partial: 'Partial', weak: 'Weak' };
export const STRENGTH_LABEL = { none: 'None', low: 'Low', moderate: 'Moderate', high: 'High' };
const REL_WEIGHT = { critical: 1, supporting: 0.7, peripheral: 0.4 };
const UNCERTAINTY = { none: 1, low: 0.8, moderate: 0.45, high: 0.15 };

// Relevance of each node to one applicant's proposal. Funder-mandatory competencies are always critical.
// How the funder's criteria move relevance. A criterion weighted at or above CRITERION_RAISE lifts the
// competencies it covers one level; one set to 0 or removed lowers them one level. Mandatory competencies
// are always critical. The default weights sit between the two thresholds, so they change nothing.
export const CRITERION_RAISE = 30;
const REL_LEVELS = ['peripheral', 'supporting', 'critical'];
export function criterionEffect(c) { return !c.nodes?.length ? 'none' : c.weight >= CRITERION_RAISE ? 'raise' : c.weight === 0 ? 'lower' : 'hold'; }

export function relevanceFor(applicant, mandatory, criteria = OPPORTUNITY.criteria) {
  const shift = {};
  OPPORTUNITY.criteria.forEach((base) => {
    const live = criteria.find((c) => c.key === base.key);
    const effect = criterionEffect({ nodes: base.nodes, weight: live ? live.weight : 0 });
    const d = effect === 'raise' ? 1 : effect === 'lower' ? -1 : 0;
    base.nodes.forEach((id) => { shift[id] = Math.max(-1, Math.min(1, (shift[id] || 0) + d)); });
  });
  const out = {};
  NODES.forEach((n) => {
    const base = REL_LEVELS.indexOf(applicant.rel[n.id] || n.rel);
    out[n.id] = mandatory.includes(n.id) ? 'critical' : REL_LEVELS[Math.max(0, Math.min(2, base + (shift[n.id] || 0)))];
  });
  return out;
}

export function questionText(q, applicant) {
  return q.text.replace('{claim}', applicant.ctx.claim).replace('{prior}', applicant.ctx.prior).replace('{signal}', applicant.ctx.signal);
}

const firstSentence = (t) => (t.match(/^[^.?!]*[.?!]/) || [t])[0];
const lowerFirst = (t) => t.charAt(0).toLowerCase() + t.slice(1);

// One evidence record. It is a self-contained snapshot: the question, what a good answer contains, the response,
// what was missing, and whether any help was given. Screens read the record, never the question bank.
// track: baseline (independent, stages 2 to 4) | assisted (stage 5) | after (stage 6) | reassessment (after study).
export function makeEvidence(applicant, q, quality, o = {}) {
  const source = o.source || 'interview';
  const transcript = q.t[quality];
  const expected = q.els || [q.look];
  const missing = quality === 'strong' ? [] : quality === 'partial' ? (q.missP || [`Only partly present: ${lowerFirst(q.look)}`]) : expected;
  const assist = o.assist || 0;
  return {
    id: `${applicant.id}-${source === 'interview' ? 'e' : 'r'}${o.n}`, qid: q.id, node: o.node !== undefined ? o.node : q.node, topic: q.topic || null,
    text: questionText(q, applicant), context: q.context, category: source === 'reassessment' ? 'Independent reassessment' : q.category, etype: q.etype, prof: q.prof || [],
    look: q.look, miss: q.miss, secondary: q.secondary || [], quality, source, stage: o.stage ?? null, track: o.track || (source === 'reassessment' ? 'reassessment' : 'baseline'),
    assist, assistText: assist ? CLARIFICATION : null, crux: o.crux || null, cruxQ: o.cruxQ ?? null, lens: o.lens || null, mode: o.mode || null, why: o.why || null,
    transcript, excerpt: firstSentence(transcript), expected, missing, basis: q.basis ? q.basis[quality] : null, typed: o.typed || null,
    reasoning: quality === 'strong' ? `Met the rubric. ${q.look}` : quality === 'partial' ? `Partly met the rubric. ${q.miss}` : `Did not meet the rubric. Expected: ${lowerFirst(q.look)}`,
    seconds: Math.round(transcript.split(/\s+/).length / 2.3),
  };
}
// A guided-refinement exchange. Always on the assisted track, whatever the level of help, because it happens inside a phase where help is allowed.
export function makeTurnEvidence(applicant, turn, o = {}) {
  const level = Math.max(turn.assist, o.assist || 0);
  const assistText = level === 0 ? null : level === turn.assist ? turn.assistText : level === 2 ? turn.cue : CLARIFICATION;
  return {
    id: `${applicant.id}-e${o.n}`, qid: `refine:${turn.id}`, node: turn.node, topic: null, text: turn.ask, context: `Guided refinement: ${turn.type.toLowerCase()}.`, category: 'Assisted elicitation', etype: 'assisted', prof: ['critic'],
    look: turn.look, miss: '', secondary: [], quality: 'strong', source: 'interview', stage: 4, track: 'assisted', assist: level, assistText, crux: null, lens: o.lens || null, mode: 'scripted', why: null,
    transcript: turn.answer, excerpt: firstSentence(turn.answer), expected: [turn.look], missing: [], basis: null, typed: o.typed || null, turn: turn.id,
    reasoning: level >= 2 ? `Reached with help: Level ${level}, ${ASSIST[level].label.toLowerCase()}. Not counted as independent evidence.` : 'Answered without a substantive hint, inside the guided phase. Kept apart from the independent baseline.',
    seconds: Math.round(turn.answer.split(/\s+/).length / 2.3),
  };
}

// Derive every node's assessment from evidence. Mastery state and evidence strength are separate:
// a strong answer on a dependent gives its direct prerequisites indirect support (strength Low) but never marks them demonstrated.
// Colour and state come from the independent baseline only. Assisted, after-guidance and reassessment evidence are kept
// in their own lists. `reassess: true` (the applicant's own view) lets a reassessment replace the baseline for that node.
export function deriveNodes(evidence, overrides = {}, opts = {}) {
  const rec = {};
  NODES.forEach((n) => { rec[n.id] = { id: n.id, direct: [], touched: [], support: [], probe: [], assisted: [], after: [], re: [] }; });
  evidence.forEach((ev) => {
    const r = ev.node && rec[ev.node];
    if (!r) return;
    if (ev.track === 'assisted') { r.assisted.push(ev); return; }
    if (ev.track === 'after') { r.after.push(ev); return; }
    if (ev.track === 'reassessment') { r.re.push(ev); if (!opts.reassess) return; }
    r.direct.push(ev);
    if (ev.source === 'interview') (ev.secondary || []).forEach((sid) => { if (sid !== ev.node && rec[sid]) rec[sid].touched.push(ev); });
    if (ev.quality === 'strong') PREREQS[ev.node].forEach((p) => rec[p].support.push(ev));
    if (ev.quality === 'weak') PREREQS[ev.node].forEach((p) => rec[p].probe.push(ev));
  });
  NODES.forEach((n) => {
    const r = rec[n.id];
    const re = opts.reassess ? r.re : [];
    const basis = re.length ? [re[re.length - 1]] : r.direct;
    r.reassessed = r.re.length > 0;
    r.reState = r.re.length ? QUALITY_STATE[r.re[r.re.length - 1].quality] : null;
    r.conflict = false; r.mixed = false;
    if (!basis.length) {
      r.state = 'unassessed';
      r.strength = r.support.length || r.touched.length ? 'low' : 'none';
    } else {
      const quals = [...new Set(basis.map((e) => e.quality))];
      if (quals.length === 1) {
        r.state = QUALITY_STATE[quals[0]];
        // Agreement from a second source raises strength: a related question, or a dependent concept answered the same way.
        const agreeing = basis.length + r.touched.filter((e) => e.quality === quals[0]).length + (quals[0] === 'strong' ? r.support.length : quals[0] === 'weak' ? r.probe.length : 0);
        r.strength = agreeing >= 2 ? 'high' : 'moderate';
      } else {
        // Different results on different kinds of evidence (recall strong, application weak) is a pattern, not a contradiction.
        // Different results on the same kind of evidence is a conflict for a reviewer to resolve.
        const groups = {};
        basis.forEach((e) => { (groups[ETYPE[e.etype]?.group || 'application'] ||= new Set()).add(e.quality); });
        r.conflict = Object.values(groups).some((g) => g.size > 1);
        r.mixed = !r.conflict;
        r.state = 'partial'; r.strength = 'moderate';
      }
    }
    // Coverage by kind of evidence. Transfer shown after guidance is flagged so it is never read as baseline.
    const last = (group, list) => { const hit = list.filter((e) => ETYPE[e.etype]?.group === group); return hit.length ? QUALITY_STATE[hit[hit.length - 1].quality] : null; };
    const baseT = last('transfer', r.direct);
    r.cover = { concept: last('concept', r.direct), application: last('application', r.direct), transfer: baseT || (r.after.length ? QUALITY_STATE[r.after[r.after.length - 1].quality] : null), transferAfter: !baseT && r.after.length > 0 };
    r.machineState = r.state;
    if (overrides[n.id]) { r.state = overrides[n.id].state; r.override = overrides[n.id]; }
  });
  // Execution Readiness Frontier: the boundary between what has been shown (or indirectly supported) and what has not.
  const inside = (id) => rec[id].state === 'demonstrated' || (rec[id].state === 'unassessed' && rec[id].support.length > 0 && !rec[id].probe.length);
  NODES.forEach((n) => { rec[n.id].inside = inside(n.id); rec[n.id].frontier = !inside(n.id) && PREREQS[n.id].some(inside); });
  return rec;
}
export const isFrontierEdge = (nodes, a, b) => nodes[a].inside && !nodes[b].inside;

// Adaptive question priority = project relevance × current uncertainty × decision impact × expected information gain.
// Decision impact comes from the weights of the selected evaluation lens. All four are unitless heuristics used to
// order questions. They are not calibrated probabilities.
export function selectNext({ applicant, evidence, relevance, lens }) {
  const base = evidence.filter((e) => e.source === 'interview' && e.track === 'baseline');
  const adaptive = base.filter((e) => e.stage === 2);
  const asked = new Set(base.map((e) => e.qid));
  const n = adaptive.length;
  if (n >= ADAPTIVE_COUNT) return null;
  const nodes = deriveNodes(base);
  const last = adaptive[n - 1];
  const lastQ = last && Q[last.qid];
  const pool = QUESTIONS.filter((q) => !asked.has(q.id) && q.id !== 'q_decep' && (n >= 2 || q.id !== 'q_claim') && (!q.only || q.only.includes(applicant.id)));
  const anc = last ? ancestors(last.node) : new Set();
  const siblings = new Set(last ? DEPENDENTS[last.node].flatMap((d) => PREREQS[d]) : []);
  const scored = pool.map((q) => {
    const r = nodes[q.node];
    const rel = REL_WEIGHT[relevance[q.node]];
    const transfer = ETYPE[q.etype].group === 'transfer';
    // A concept with direct evidence but no transfer evidence is still uncertain for a transfer question.
    const fresh = transfer && r.direct.length > 0 && !r.cover.transfer && r.state !== 'gap';
    const unc = r.probe.length ? 1 : r.conflict ? 0.9 : fresh ? 0.7 : UNCERTAINTY[r.strength];
    const dims = (lens?.weights || []).filter((w) => w.weight > 0 && w.nodes.includes(q.node));
    const impact = 1 + Math.min(40, dims.reduce((sum, w) => sum + w.weight, 0)) / 100;
    const open = [...PREREQS[q.node], ...DEPENDENTS[q.node]].filter((x) => !nodes[x].direct.length).length;
    let gain = 0.4 + 0.1 * Math.min(4, open);
    let why = `${open} neighbouring ${open === 1 ? 'concept has' : 'concepts have'} no direct evidence`;
    if (last && lastQ.next && lastQ.next[last.quality] === q.id) { gain += 2; why = `follows directly from the ${last.quality} answer on ${NODE[last.node].name}`; }
    else if (fresh) { gain += 0.6; why = `${NODE[q.node].name} has been assessed but not in a new setting, so a transfer question adds the most`; }
    else if (last && last.quality === 'strong' && NODE[q.node].level >= NODE[last.node].level) { gain += 0.5; why = 'strong answer: move to a concept at the same or a more advanced level'; }
    else if (last && last.quality === 'partial' && (siblings.has(q.node) || lastQ.secondary.includes(q.node) || PREREQS[last.node].includes(q.node))) { gain += 0.5; why = `partial answer: clarify a concept related to ${NODE[last.node].name}`; }
    else if (last && last.quality === 'weak' && anc.has(q.node)) { gain += 0.5; why = `weak answer: check a prerequisite of ${NODE[last.node].name}`; }
    return { qid: q.id, node: q.node, rel, unc, impact, gain, priority: rel * unc * impact * gain, why, relLabel: relevance[q.node], strength: r.strength, probed: r.probe.length > 0, dims: dims.map((w) => w.label), tests: TESTS[q.etype] };
  }).sort((a, b) => b.priority - a.priority);
  if (n === 0) return { qid: 'q_decep', mode: 'scheduled', reason: 'First adaptive question. It targets the capability the proposal is built on (Deception evaluation), so the answer decides which direction to probe.', candidates: scored.slice(0, 4) };
  if (n === 2 && !asked.has('q_claim')) return { qid: 'q_claim', mode: 'scheduled', reason: 'Claim verification is scheduled once per interview. It targets the highest-importance unverified claim about previous work.', candidates: scored.filter((c) => c.qid !== 'q_claim').slice(0, 4) };
  // Coverage rule: every interview gets at least one independent transfer question before the adaptive stage ends.
  const cover = n === ADAPTIVE_COUNT - 1 && !base.some((e) => ETYPE[e.etype].group === 'transfer') && scored.find((c) => ETYPE[Q[c.qid].etype].group === 'transfer');
  if (cover) return { qid: cover.qid, mode: 'coverage', reason: `Coverage rule: no transfer question has been asked yet, and every interview includes at least one. Among transfer questions, ${NODE[cover.node].name} has the highest priority.`, candidates: scored.slice(0, 4) };
  const top = scored[0];
  if (!top) return null;
  return { qid: top.qid, mode: 'priority', reason: `Highest priority among ${scored.length} remaining questions: ${NODE[top.node].name} is ${top.relLabel} to this proposal, ${nodes[top.node].probe.length ? 'its uncertainty was raised by a weak answer on a dependent concept' : `current evidence strength is ${STRENGTH_LABEL[top.strength].toLowerCase()}`}${top.dims.length ? `, the ${lens.short} lens weights ${top.dims.join(' and ')}` : ''}, and ${top.why}.`, candidates: scored.slice(0, 4) };
}

// ---- The six-stage interview plan. The next step is always derived from what has been recorded.
export const STEP_ORDER = ['discovery', 'anchor', 'adaptive', 'crux', 'refine', 'review', 'transfer', 'done'];
export const stepIdx = (step) => STEP_ORDER.indexOf(step ? step.kind : 'done');
export const blankInterview = () => ({ evidence: [], discovery: {}, revisions: [], reviewed: false, done: false, lensId: null });
// Only approved cruxes with an approved applicant-facing question are ever asked. At most two per interview.
export const cruxPlan = (cruxes, lensId) => cruxes.filter((c) => c.lens === lensId && c.approved && c.ask.trim()).slice(0, 2);
export function cruxQuestion(crux) {
  return {
    id: `crux:${crux.id}`, node: null, topic: 'Decision crux', secondary: [], category: 'Evaluator crux', etype: 'conceptual', prof: [], text: crux.ask,
    context: 'A question the funder has marked as important for this call.', look: crux.look || 'A specific answer with evidence a reviewer could check.', miss: crux.miss || 'A general answer without checkable specifics.',
    basis: crux.basis || null, t: crux.t || PLACEHOLDER_T,
  };
}
export function planTotal(applicant, ctx) { return DISCOVERY.length + ANCHORS.length + ADAPTIVE_COUNT + cruxPlan(ctx.cruxes, ctx.lens.id).length + REFINE[applicant.id].turns.length + 2; }
export function planAnswered(app) { return Object.keys(app.discovery).length + app.evidence.filter((e) => e.source === 'interview').length + (app.reviewed ? 1 : 0); }

export function nextStep(applicant, app, ctx) {
  if (app.done) return null;
  const ev = app.evidence.filter((e) => e.source === 'interview');
  const asked = new Set(ev.map((e) => e.qid));
  const field = DISCOVERY.find((d) => !app.discovery[d.key]);
  if (field) return { kind: 'discovery', stage: 0, field, n: Object.keys(app.discovery).length + 1, of: DISCOVERY.length, mode: 'discovery', reason: 'Project discovery. The answer fills the structured project model. Nothing is assessed at this stage.' };
  const anchor = ANCHORS.find((a) => !asked.has(a.id));
  if (anchor) {
    // Anchors are mandatory and asked in a fixed order. An adaptive question with a higher priority waits.
    const held = selectNext({ applicant, evidence: ev, relevance: ctx.relevance, lens: ctx.lens });
    return { kind: 'anchor', stage: 1, q: anchor, mode: 'anchor', held: held ? held.candidates.slice(0, 3) : [], reason: `Mandatory anchor ${ANCHORS.indexOf(anchor) + 1} of ${ANCHORS.length}. Every applicant gets it, in this order, with the same rubric. Adaptive candidates are held until the anchors are complete, whatever their priority.` };
  }
  const sel = selectNext({ applicant, evidence: ev, relevance: ctx.relevance, lens: ctx.lens });
  if (sel) return { kind: 'adaptive', stage: 2, q: Q[sel.qid], ...sel };
  const crux = cruxPlan(ctx.cruxes, ctx.lens.id).find((c) => !asked.has(`crux:${c.id}`));
  if (crux) return { kind: 'crux', stage: 3, q: cruxQuestion(crux), crux, mode: 'crux', reason: `Decision crux configured in the ${ctx.lens.short} lens: “${crux.q}” The applicant is asked only the approved, non-confidential wording.` };
  const scene = REFINE[applicant.id];
  const turn = scene.turns.find((t) => !asked.has(`refine:${t.id}`));
  if (turn) return { kind: 'refine', stage: 4, turn, n: scene.turns.indexOf(turn) + 1, of: scene.turns.length, mode: 'scripted', reason: `Guided refinement, exchange ${scene.turns.indexOf(turn) + 1} of ${scene.turns.length}: ${turn.type.toLowerCase()}. Help is permitted in this stage and its level is recorded. Nothing here counts as independent evidence.` };
  if (!app.reviewed) return { kind: 'review', stage: 4, mode: 'review', reason: 'The applicant accepts, rejects or edits each proposed change. Only approved changes enter the revised proposal.' };
  if (!asked.has(TRANSFER.id)) return { kind: 'transfer', stage: 5, q: TRANSFER, mode: 'transfer', reason: 'Independent transfer task. It checks whether ideas from the guided phase can be applied without help in a setting that was not discussed. Stored as its own record.' };
  return null;
}

// Apply one step and return the new interview record. `input`: quality (graded steps), typed text, assist level requested, accept (review).
export function applyStep(applicant, app, step, ctx, input = {}) {
  const n = app.evidence.filter((e) => e.source === 'interview').length + 1;
  let next = app;
  if (step.kind === 'discovery') {
    next = { ...app, discovery: { ...app.discovery, [step.field.key]: { text: input.typed || DISCOVERY_ANSWERS[applicant.id][step.field.key], typed: !!input.typed } } };
  } else if (step.kind === 'refine') {
    const ev = makeTurnEvidence(applicant, step.turn, { n, assist: input.assist, lens: ctx.lens.id, typed: input.typed });
    const scene = REFINE[applicant.id];
    const mk = (c, turn, k) => ({ id: `${applicant.id}-v${k}`, field: c.field, from: scene.original[c.field], to: c.to, text: c.to, why: c.why, origin: c.origin, turn, evidence: turn ? ev.id : null, assist: turn ? ev.assist : null, status: 'proposed', edited: false });
    const revisions = [...app.revisions];
    if (step.turn.change) revisions.push(mk(step.turn.change, step.turn.id, revisions.length + 1));
    // After the last exchange the interviewer drafts the changes that follow from the applicant's own revisions.
    if (step.n === step.of) scene.drafts.forEach((d) => revisions.push(mk(d, null, revisions.length + 1)));
    next = { ...app, evidence: [...app.evidence, ev], revisions };
  } else if (step.kind === 'review') {
    next = { ...app, reviewed: true, revisions: app.revisions.map((r) => (r.status === 'proposed' ? { ...r, status: input.accept ? 'accepted' : 'rejected' } : r)) };
  } else {
    const ev = makeEvidence(applicant, step.q, input.quality, { n, stage: step.stage, track: step.kind === 'transfer' ? 'after' : 'baseline', assist: input.assist ? 1 : 0, crux: step.crux?.id, cruxQ: step.crux?.q, lens: ctx.lens.id, typed: input.typed, mode: step.mode, why: step.reason });
    next = { ...app, evidence: [...app.evidence, ev] };
  }
  return nextStep(applicant, next, ctx) ? next : { ...next, done: true };
}

// Run an interview along the applicant's preset path, up to a stage (used for the pre-populated applicants and autoplay).
export function runInterview(applicant, app, ctx, to = 'done') {
  let cur = app.lensId ? app : { ...app, lensId: ctx.lens.id };
  const stop = STEP_ORDER.indexOf(to);
  for (let guard = 0; guard < 60; guard += 1) {
    const step = nextStep(applicant, cur, ctx);
    if (!step || stepIdx(step) >= stop) break;
    const key = step.q ? step.q.id : null;
    cur = applyStep(applicant, cur, step, ctx, { quality: applicant.path[key] || applicant.path.default, accept: true });
  }
  return cur;
}

// The proposal as it stands: the original with every applicant-approved change applied. The original is never overwritten.
export function revisedProposal(applicantId, revisions) {
  const out = { ...REFINE[applicantId].original };
  const changed = {};
  revisions.filter((r) => r.status === 'accepted').forEach((r) => { out[r.field] = r.text; changed[r.field] = r; });
  return { fields: out, changed };
}

// Research reasoning profile. A description of the evidence collected in this interview, by kind of reasoning.
// It says nothing about personality, intelligence, integrity or future performance.
const PTS = { strong: 2, partial: 1, weak: 0 };
export function profileOf(evidence) {
  return PROFILE.map(([key, label]) => {
    const items = evidence.filter((e) => e.track !== 'reassessment' && e.prof.includes(key));
    let state = 'none';
    if (items.length) {
      const avg = items.reduce((sum, e) => sum + PTS[e.quality], 0) / items.length;
      state = items.length === 1 && items[0].quality === 'partial' ? 'insufficient' : avg >= 1.5 ? 'demonstrated' : avg <= 0.5 ? 'gap' : 'developing';
    }
    return { key, label, state, items, helped: items.filter((e) => e.assist >= 2).length };
  });
}

// Status of one decision crux for one applicant. A reviewer's manual status always wins.
const RESOLVE = { strong: 'resolved', partial: 'partial', weak: 'unresolved' };
export const CRUX_OPEN = ['unresolved', 'partial', 'human'];
const CRUX_SEED = Object.fromEntries(CRUXES.map((c) => [c.id, c]));
// Evidence is tied to the wording that was actually asked. If an evaluator edits a crux afterwards, earlier answers and
// the hand-made demo mappings (anchor, revision, application) stop setting its status: the edited crux has not been answered.
export function cruxState(crux, { applicant, evidence, revisions, override }) {
  const answered = evidence.find((e) => e.crux === crux.id) || null;
  const stale = !!answered && (answered.text !== crux.ask || (answered.cruxQ != null && answered.cruxQ !== crux.q));
  const asked = stale ? null : answered;
  const drift = !!CRUX_SEED[crux.id] && CRUX_SEED[crux.id].q !== crux.q;
  const ev = asked || (!drift && crux.via && evidence.find((e) => e.qid === crux.via)) || null;
  const rev = drift ? [] : revisions.filter((r) => r.status === 'accepted' && (crux.fields || []).includes(r.field));
  let status; let basis; let note;
  if (stale) { status = 'human'; basis = 'stale'; note = `The applicant answered an earlier wording of this crux: “${answered.text}” That answer is kept as a record but does not set the status of the edited crux. It has not been asked in its current form.`; }
  else if (ev) { status = (crux.resolve || RESOLVE)[ev.quality]; basis = asked ? 'interview' : 'anchor'; note = `${asked ? 'Asked directly in the interview.' : 'Not asked as a crux in this interview. An anchor question bears on it.'} ${status === 'verify' ? 'The applicant gave a specific, checkable answer. It has not been checked.' : ev.reasoning}`; }
  else if (rev.length) { status = 'partial'; basis = 'revision'; note = `Not asked in this interview. The applicant-approved revision to ${rev.map((r) => FIELD_LABEL[r.field].toLowerCase()).join(' and ')} bears on it, but it was not probed.`; }
  else if (!drift && crux.prop && applicant.proposal[crux.prop]?.status === 'clear') { status = 'partial'; basis = 'application'; note = `Not asked in this interview. The written application addresses it: ${lowerFirst(applicant.proposal[crux.prop].note)} Nothing was tested.`; }
  else { status = 'unresolved'; basis = 'none'; note = drift ? 'This crux was edited after the interview. Evidence gathered for the earlier wording is not applied to it, and it has not been asked in its current form.' : 'Not asked in this interview, and the written application does not settle it.'; }
  const machine = status;
  if (override) status = override.status;
  return { crux, status, machine, basis, note, stale, evidence: ev || answered || null, revisions: rev, override: override || null, open: CRUX_OPEN.includes(status) };
}

// One finding per lens. Findings are never combined: there is no universal score.
export function lensFinding(lens, { nodes, complete, cruxStates, revisions }) {
  const total = lens.weights.reduce((sum, w) => sum + w.weight, 0) || 1;
  const top = [...lens.weights].sort((a, b) => b.weight - a.weight)[0];
  const head = { lens, top, share: top ? Math.round((top.weight / total) * 100) : 0, cruxes: cruxStates };
  if (!complete) return { ...head, label: 'Not yet assessed', tone: 'idle', reasons: ['The interview is not complete.'], followups: [], gaps: [], developing: [], demonstrated: [] };
  const focus = [...new Set(lens.weights.filter((w) => w.weight > 0).flatMap((w) => w.nodes))];
  const gaps = focus.filter((id) => nodes[id].state === 'gap');
  const developing = focus.filter((id) => nodes[id].state === 'partial');
  const demonstrated = focus.filter((id) => nodes[id].state === 'demonstrated');
  const assessed = focus.filter((id) => nodes[id].direct.length > 0);
  const open = cruxStates.filter((c) => c.open);
  const verify = cruxStates.filter((c) => c.status === 'verify');
  const accepted = revisions.filter((r) => r.status === 'accepted');
  let label; let tone;
  if (lens.cruxLed && open.length) { label = lens.openLabel; tone = 'warn'; }
  else if ((gaps.length || developing.length) && accepted.length) { label = 'Promising with methodological revisions'; tone = 'accent'; }
  else if (gaps.length) { label = 'Methodological concerns observed'; tone = 'bad'; }
  else if (assessed.length && demonstrated.length / assessed.length >= 0.6) { label = 'Evidence supports the case under this lens'; tone = 'ok'; }
  else { label = 'Mixed or limited evidence'; tone = 'plain'; }
  const names = (ids) => ids.map((id) => lower(NODE[id].name)).join(', ');
  const reasons = [];
  open.forEach((c) => reasons.push(`${CRUX_STATUS[c.status].label}: ${c.crux.openText}`));
  verify.forEach((c) => reasons.push(`Requires external verification: ${lowerFirst(c.crux.q)}`));
  if (gaps.length) reasons.push(`Gap observed in ${names(gaps)}.`);
  if (developing.length) reasons.push(`Developing: ${names(developing)}.`);
  if (demonstrated.length) reasons.push(`Demonstrated independently: ${names(demonstrated)}.`);
  if (accepted.length && (gaps.length || developing.length)) reasons.push(`${accepted.length} applicant-approved ${accepted.length === 1 ? 'revision addresses' : 'revisions change'} the proposal${accepted.some((r) => r.assist >= 2) ? ', at least one reached with a specific suggestion' : ''}.`);
  if (focus.length - assessed.length > 0) reasons.push(`${focus.length - assessed.length} of ${focus.length} competencies this lens weights were not assessed.`);
  const followups = [...open.map((c) => c.crux.followup), ...[...gaps, ...developing].slice(0, 2).map((id) => NODE[id].rq)].slice(0, 3);
  return { ...head, label, tone, reasons, followups, gaps, developing, demonstrated };
}
// Why the lenses differ, in plain words. The lenses read the same interview, so they are not independent opinions.
export function lensDisagreement(findings) {
  const done = findings.filter((f) => f.tone !== 'idle');
  if (done.length < 2) return null;
  const same = new Set(done.map((f) => f.label)).size === 1;
  const parts = done.map((f) => `${f.lens.short} puts most weight on ${lowerFirst(f.top.label)} (${f.share}%) and reads “${f.label}”`);
  return `${same ? 'The compared lenses reach the same finding, for different reasons.' : 'The lenses disagree because they weight different things.'} ${parts.join('; ')}. All lenses read the same interview evidence, so they are not independent assessments. They are reported side by side and never averaged.`;
}

// Approved precedents that share a weighted dimension with something still open under each lens. Reference only.
export function precedentRefs(lens, finding, precedents) {
  const openDims = new Set(lens.weights.filter((w) => w.weight > 0 && (w.nodes.length ? w.nodes.some((id) => finding.gaps.includes(id) || finding.developing.includes(id)) : finding.cruxes.some((c) => c.open))).map((w) => w.key));
  return precedents.filter((p) => p.lens === lens.id && p.approved)
    .map((p) => ({ p, shared: p.dims.filter((d) => openDims.has(d)).map((d) => lens.weights.find((w) => w.key === d)?.label).filter(Boolean) }))
    .filter((x) => x.shared.length).sort((a, b) => b.shared.length - a.shared.length).slice(0, 2);
}

// Toy Bayesian knowledge tracing estimate for the developer view. Parameters are illustrative and uncalibrated,
// and BKT on its own is not a complete model of what an applicant can do.
export const BKT = { init: 0.5, slip: 0.1, guess: 0.2 };
export function bktToy(evidence) {
  const up = (p, right) => (right ? (p * (1 - BKT.slip)) / (p * (1 - BKT.slip) + (1 - p) * BKT.guess) : (p * BKT.slip) / (p * BKT.slip + (1 - p) * (1 - BKT.guess)));
  return evidence.reduce((p, e) => (e.quality === 'strong' ? up(p, true) : e.quality === 'weak' ? up(p, false) : (up(p, true) + up(p, false)) / 2), BKT.init);
}

export function summarize(nodes, relevance) {
  const ids = NODES.map((n) => n.id);
  const by = (s) => ids.filter((id) => nodes[id].state === s).sort((a, b) => REL_WEIGHT[relevance[b]] - REL_WEIGHT[relevance[a]] || NODE[b].level - NODE[a].level);
  const core = ids.filter((id) => relevance[id] !== 'peripheral');
  const critical = ids.filter((id) => relevance[id] === 'critical');
  return {
    demonstrated: by('demonstrated'), partial: by('partial'), gap: by('gap'), unassessed: by('unassessed'),
    criticalGaps: critical.filter((id) => nodes[id].state === 'gap'),
    criticalOpen: critical.filter((id) => nodes[id].state === 'unassessed'),
    criticalTotal: critical.length, criticalDemonstrated: critical.filter((id) => nodes[id].state === 'demonstrated').length,
    assessed: core.filter((id) => nodes[id].direct.length > 0).length, total: core.length,
    conflicts: ids.filter((id) => nodes[id].conflict),
    frontier: ids.filter((id) => nodes[id].frontier),
  };
}

export const CLAIM_STATUS = {
  unverified: { label: 'Unverified', tone: 'idle' },
  supported: { label: 'Supported by interview', tone: 'ok' },
  uncertain: { label: 'Remains uncertain', tone: 'warn' },
  conflict: { label: 'Conflicts with interview evidence', tone: 'bad' },
};
export function claimStatus(claim, nodes) {
  const assessed = claim.nodes.filter((id) => nodes[id].direct.length > 0);
  if (!assessed.length) return 'unverified';
  if (assessed.some((id) => nodes[id].state === 'gap')) return 'conflict';
  // Supported only when every competency behind the claim was shown directly. Partial coverage stays uncertain.
  if (assessed.length === claim.nodes.length && assessed.every((id) => nodes[id].state === 'demonstrated')) return 'supported';
  return 'uncertain';
}

export const NEXT_STEPS = {
  pending: 'Research interview pending',
  ready: 'Ready for substantive human review',
  targeted: 'Targeted technical review needed',
  evidence: 'Additional evidence requested',
  mentorship: 'Development or mentorship pathway suggested',
};
// Suggested next step. A suggestion for a human; the system never accepts or rejects.
export function suggestNextStep({ complete, summary, claims, proposal }) {
  if (!complete) return 'pending';
  const conflicts = claims.filter((c) => c.status === 'conflict').length;
  const concerns = Object.values(proposal).filter((p) => p.status === 'concern').length;
  if (conflicts >= 2) return 'evidence';
  if (summary.criticalGaps.length >= 3) return 'mentorship';
  if (summary.criticalGaps.length || conflicts || concerns || summary.partial.length >= 2) return 'targeted';
  return 'ready';
}

export function reviewerFor(area) { return REVIEWERS.find((r) => r.tags.includes(area)); }

// Expert routing: send each unresolved issue to the expertise that can settle it.
export function routing({ nodes, relevance, proposal }) {
  const out = [];
  const seen = new Set();
  NODES.filter((n) => relevance[n.id] !== 'peripheral' && (nodes[n.id].state === 'gap' || nodes[n.id].state === 'partial' || nodes[n.id].conflict))
    .sort((a, b) => REL_WEIGHT[relevance[b.id]] - REL_WEIGHT[relevance[a.id]])
    .forEach((n) => { if (out.length < 4 && !seen.has(n.area)) { seen.add(n.area); out.push({ issue: n.name, detail: n.rq, area: n.area, expertise: AREAS[n.area], reviewer: reviewerFor(n.area), node: n.id }); } });
  PROPOSAL_DIMENSIONS.forEach(([key, label]) => {
    const p = proposal[key];
    if (p.status === 'clear' || out.length >= 5) return;
    const area = key === 'budget' || key === 'milestones' ? 'ops' : key === 'evaldesign' || key === 'feasibility' ? 'stats' : 'evals';
    if (seen.has(`p-${area}`)) return; seen.add(`p-${area}`);
    out.push({ issue: `${label} (proposal)`, detail: p.note, area, expertise: AREAS[area], reviewer: reviewerFor(area) });
  });
  return out;
}

// Sentence-case a concept name mid-sentence, keeping acronyms such as LLM.
const lower = (name) => (/^[A-Z]{2,}/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));

export function buildMemo({ applicant, nodes, relevance, summary, claims, complete }) {
  const strengths = summary.demonstrated.filter((id) => relevance[id] !== 'peripheral').slice(0, 4)
    .map((id) => ({ node: id, text: `Demonstrated understanding of ${lower(NODE[id].name)}`, strength: nodes[id].strength }));
  const concerns = [];
  summary.gap.filter((id) => relevance[id] !== 'peripheral').slice(0, 3).forEach((id) => concerns.push({ node: id, layer: 'Applicant', text: `Gap observed in ${lower(NODE[id].name)}: the applicant did not show they ${NODE[id].req.charAt(0).toLowerCase()}${NODE[id].req.slice(1).replace(/\.$/, '')}.` }));
  summary.criticalOpen.slice(0, 2).forEach((id) => complete && concerns.push({ node: id, layer: 'Applicant', text: `Limited evidence on ${lower(NODE[id].name)}: critical to the proposal and not directly assessed.` }));
  PROPOSAL_DIMENSIONS.forEach(([key, label]) => { const p = applicant.proposal[key]; if (p.status === 'concern') concerns.push({ layer: 'Proposal', text: `${label}: ${p.note}`, node: p.node }); });
  const questions = [];
  [...summary.gap, ...summary.partial, ...summary.criticalOpen].filter((id) => relevance[id] !== 'peripheral').slice(0, 3).forEach((id) => questions.push({ node: id, text: NODE[id].rq }));
  PROPOSAL_DIMENSIONS.forEach(([key, label]) => { const p = applicant.proposal[key]; if (p.status === 'unresolved' && questions.length < 4) questions.push({ text: `${label}: ${p.note} What would resolve this?` }); });
  const mitigations = [];
  const evalGaps = [...summary.gap, ...summary.partial].filter((id) => ['evals', 'stats'].includes(NODE[id].area));
  if (evalGaps.length >= 2) mitigations.push('Pair the applicant with an experienced evaluation researcher for the design phase.');
  if (summary.criticalGaps.length || applicant.proposal.feasibility.status !== 'clear') mitigations.push('Request a smaller pilot experiment with a stated stop condition before the full study.');
  if (applicant.proposal.evaldesign.status === 'concern') mitigations.push('Ask for a revised experimental design that addresses the evaluation-design concern.');
  if (claims.some((c) => c.status === 'conflict' || c.status === 'unverified')) mitigations.push('Request supporting artefacts for claims that are unverified or conflict with interview evidence.');
  if (applicant.proposal.feasibility.note.includes('mentorship')) mitigations.push('Consider a mentorship arrangement; the applicant has requested one.');
  if (!mitigations.length) mitigations.push('No mitigation suggested from the evidence collected.');
  const nStr = summary.demonstrated.length; const nGap = summary.gap.length;
  const propConcerns = Object.values(applicant.proposal).filter((p) => p.status !== 'clear').length;
  const executive = !complete
    ? `The research interview has not been completed${nStr + nGap + summary.partial.length ? `; ${nStr + nGap + summary.partial.length} competencies have direct evidence so far` : ''}. The application makes ${claims.length} checkable claims, none of which can be treated as verified yet. This memo will fill in as interview evidence arrives.`
    : `Direct interview evidence covers ${summary.assessed} of ${summary.total} competencies relevant to this proposal. ${nStr} ${summary.demonstrated.length === 1 ? 'was' : 'were'} demonstrated${summary.criticalGaps.length ? `, and ${summary.criticalGaps.length} critical ${summary.criticalGaps.length === 1 ? 'gap was' : 'gaps were'} observed` : nGap ? `, and ${nGap} non-critical ${nGap === 1 ? 'gap was' : 'gaps were'} observed` : ' and no gaps were observed'}. ${claims.filter((c) => c.status === 'supported').length} of ${claims.length} application claims are supported by what the applicant could explain${claims.some((c) => c.status === 'conflict') ? `; ${claims.filter((c) => c.status === 'conflict').length} conflict with it` : ''}. On the proposal itself, ${propConcerns ? `${propConcerns} of 9 dimensions carry a concern or an open question` : 'no dimension carries a concern'}. Applicant readiness and proposal quality are reported separately because they can diverge.`;
  return { strengths, concerns, questions, mitigations, executive };
}

// The one-page memo as ten short sections. The on-screen sheet and the copied text both render this list.
export const MEMO_DISCLAIMER = 'This memo reports evidence from one simulated interview. It does not establish authorship, integrity, future research success or funding eligibility. The decision rests with human reviewers.';
export function memoSections(v) {
  const a = v.applicant; const m = v.memo;
  const by = (state) => v.profile.filter((p) => p.state === state).map((p) => p.label.toLowerCase());
  const line = (label, list) => (list.length ? `${label}: ${list.join(', ')}.` : null);
  const turns = v.evidence.filter((e) => e.track === 'assisted');
  const top = turns.reduce((mx, e) => Math.max(mx, e.assist), 0);
  const after = v.evidence.find((e) => e.track === 'after');
  const accepted = v.revisions.filter((r) => r.status === 'accepted');
  const rejected = v.revisions.filter((r) => r.status === 'rejected');
  const open = v.cruxStates.filter((c) => c.open || c.status === 'verify');
  const questions = [...new Set([...v.findings.flatMap((f) => f.followups), ...m.questions.map((q) => q.text)])].slice(0, 4);
  const pending = 'Available when the interview is complete.';
  return [
    { n: 1, title: 'Applicant and original proposal', text: `${a.name}. ${a.project}. ${a.funding} over ${a.duration.toLowerCase()}. Original objective: “${v.original.objective}”` },
    { n: 2, title: 'Demonstrated independent technical capabilities', items: m.strengths.map((s) => ({ text: `${s.text} (${STRENGTH_LABEL[s.strength].toLowerCase()} evidence strength)`, node: s.node })), empty: v.complete ? 'None demonstrated independently in this interview.' : pending },
    { n: 3, title: 'Research reasoning and transfer findings', items: [line('Demonstrated', by('demonstrated')), line('Developing', by('developing')), line('Gap observed', by('gap')), line('Insufficient evidence', by('insufficient')), line('Not assessed', by('none'))].filter(Boolean).map((text) => ({ text })), empty: pending },
    { n: 4, title: 'Important observed knowledge gaps', items: m.concerns.filter((c) => c.layer === 'Applicant').slice(0, 3).map((c) => ({ text: c.text, node: c.node })), empty: v.complete ? 'No gap observed in a competency that matters for this proposal.' : pending },
    { n: 5, title: 'Response to criticism and guided proposal refinement', text: turns.length ? `${turns.length} ${turns.length === 1 ? 'challenge' : 'challenges'} in the guided phase. Highest level of help: Level ${top}, ${ASSIST[top].label.toLowerCase()}. ${after ? `Independent transfer task afterwards, with no hints: ${QUALITY_LABEL[after.quality].toLowerCase()} response.` : 'The independent transfer task has not been taken.'} Results reached with help are not counted as independent capability.` : pending },
    { n: 6, title: 'Material differences, original and revised proposal', items: accepted.map((r) => ({ text: `${FIELD_LABEL[r.field]}: ${r.text} (${r.origin === 'applicant' ? 'applicant-originated' : 'interviewer-suggested'}${r.edited ? ', edited by the applicant' : ''})` })), empty: v.reviewed ? `No applicant-approved changes${rejected.length ? `; ${rejected.length} proposed ${rejected.length === 1 ? 'change was' : 'changes were'} rejected` : ''}. The original proposal stands.` : pending, note: accepted.length && rejected.length ? `${rejected.length} proposed ${rejected.length === 1 ? 'change was' : 'changes were'} rejected by the applicant.` : null },
    { n: 7, title: 'Findings by evaluation lens (not combined)', gated: true, items: v.findings.map((f) => ({ text: `${f.lens.short}: ${f.label}.${f.reasons[0] ? ` ${f.reasons[0]}` : ''}` })), empty: 'No lens selected for comparison.' },
    { n: 8, title: 'Unresolved decision cruxes', items: open.slice(0, 4).map((c) => ({ text: `${c.crux.q} ${CRUX_STATUS[c.status].label}.` })), empty: 'No open crux under the compared lenses.' },
    { n: 9, title: 'Recommended questions for the human reviewer', items: questions.map((text) => ({ text })), empty: 'None suggested from the evidence collected.' },
    { n: 10, title: 'Potential pilot, mentorship or development pathways', items: m.mitigations.slice(0, 3).map((text) => ({ text })), empty: 'None suggested.' },
  ];
}

// Learning roadmap: only competencies that matter for this proposal, ordered so prerequisites come first.
export function buildRoadmap({ nodes, relevance }) {
  // Gaps and developing areas, plus any relevant concept a weak answer on a dependent called into question.
  // Those prerequisites are listed even though they were not assessed, so a dependent never comes before them.
  const want = NODES.filter((n) => relevance[n.id] !== 'peripheral' && (['gap', 'partial'].includes(nodes[n.id].state) || (nodes[n.id].state === 'unassessed' && nodes[n.id].probe.length > 0)));
  const depth = {};
  const depthOf = (id) => (depth[id] ??= 1 + Math.max(0, ...PREREQS[id].map(depthOf)));
  const item = (n) => ({
    id: n.id, node: n, state: nodes[n.id].state, relevance: relevance[n.id],
    have: PREREQS[n.id].filter((p) => nodes[p].inside), missing: PREREQS[n.id].filter((p) => !nodes[p].inside),
    resources: n.res.map((k) => RESOURCES[k]), hours: n.hours,
  });
  const stage = (title, levels) => ({ title, items: want.filter((n) => levels.includes(n.level)).sort((a, b) => a.level - b.level || depthOf(a.id) - depthOf(b.id) || REL_WEIGHT[relevance[b.id]] - REL_WEIGHT[relevance[a.id]]).map(item) });
  const stages = [stage('Strengthen foundations', [1, 2]), stage('Develop AI safety competencies', [3]), stage('Project-specific readiness', [4])];
  const skipped = NODES.filter((n) => nodes[n.id].state === 'unassessed' && !want.includes(n)).length;
  return { stages, skipped, total: want.length, hours: want.reduce((s, n) => s + n.hours, 0) };
}

// A practice question for reassessment: prefer one the interview did not ask.
export function practiceQuestion(nodeId, evidence, applicant) {
  const asked = new Set(evidence.map((e) => e.qid));
  const pool = QUESTIONS.filter((q) => q.node === nodeId && (!q.only || q.only.includes(applicant.id)));
  // Only a question that targets this concept directly. A question about another concept is never used as direct evidence here.
  return pool.find((q) => !asked.has(q.id)) || pool[0] || null;
}
