// Shared application state. One reducer; every screen derives what it shows from it.
import { createContext, useContext, useMemo, useReducer } from 'react';
import { APPLICANTS, APPLICANT, OPPORTUNITY, DEMO_FILES, DEMO_STEPS, NODE, Q, SUMMARY_ROWS } from './data.js';
import { CRUXES, FIELD_LABEL, LENSES, PRECEDENTS, REFINE, TESTS } from './lenses.js';
import {
  applyStep, bktToy, blankInterview, buildMemo, claimStatus, cruxState, deriveNodes, lensFinding, makeEvidence, memoSections, nextStep, planAnswered, planTotal,
  precedentRefs, profileOf, relevanceFor, revisedProposal, routing, runInterview, STEP_ORDER, stepIdx, suggestNextStep, summarize, PREREQS, DEPENDENTS, STATE,
} from './engine.js';

const LIVE = 'B'; // the applicant whose interview is run live in the demo
const NAME = APPLICANT[LIVE].name;
const DEFAULT_LENS = 'control'; // matches the fictional funding call

let uid = 0;
const logItem = (audience, text) => ({ id: ++uid, audience, text, read: false });
const toast = (state, text) => [...state.toasts.slice(-1), { id: ++uid, text }]; // at most two on screen
const blankHuman = () => ({ prelim: '', prelimSaved: false, revealed: false, references: '', context: '', notes: '', verification: '', unquant: '', final: '' });

const lensOf = (state, app) => state.lenses.find((l) => l.id === (app.lensId || state.lensId)) || state.lenses[0];
function ctxFor(state, id) {
  return { relevance: relevanceFor(APPLICANT[id], state.opp.mandatory, state.opp.criteria), lens: lensOf(state, state.apps[id]), cruxes: state.cruxes };
}

export function initialState() {
  const base = {
    role: 'evaluator', page: 'overview', sel: LIVE, tab: 'overview', focusNode: null, focusEvidence: null,
    dev: false, demo: { on: false, step: 0 },
    opp: { criteria: OPPORTUNITY.criteria.map((c) => ({ ...c })), mandatory: [...OPPORTUNITY.mandatory] },
    // Evaluator-side configuration. Never shown to applicants; only approved crux wording reaches an interview.
    lenses: LENSES.map((l) => ({ ...l, weights: l.weights.map((w) => ({ ...w })) })), precedents: PRECEDENTS.map((p) => ({ ...p })), cruxes: CRUXES.map((c) => ({ ...c })),
    lensId: DEFAULT_LENS, compare: LENSES.map((l) => l.id),
    apps: {},
    live: { phase: 'prep', mode: 'audio', delta: null },
    application: { files: DEMO_FILES.map((f) => ({ ...f, status: 'Analysed' })), analysed: true },
    roadmap: { status: {}, consent: false },
    rowReviewers: Object.fromEntries(SUMMARY_ROWS.map((r) => [r.id, r.reviewer])),
    log: [logItem('evaluator', `Application received: ${NAME}. Analysis complete, interview not started.`), logItem('applicant', 'Your application was analysed. The interview is ready when you are.')],
    toasts: [],
  };
  APPLICANTS.forEach((a) => {
    base.apps[a.id] = { ...blankInterview(), graphReady: !a.live, reviewer: a.reviewer, overrides: {}, notes: {}, nextStep: null, requested: false, shared: false, cruxStatus: {}, verified: {}, human: blankHuman() };
  });
  // The other three fictional applicants have already been interviewed, under the default lens.
  APPLICANTS.filter((a) => !a.live).forEach((a) => { base.apps[a.id] = runInterview(a, base.apps[a.id], ctxFor(base, a.id)); });
  return base;
}

const graded = (step) => ['anchor', 'adaptive', 'crux', 'transfer'].includes(step.kind);
const baseline = (evidence) => evidence.filter((e) => e.source === 'interview' && e.track === 'baseline');

// Record one interview step for the live applicant and describe what changed (the developer view shows this).
function answer(state, input) {
  if (state.live.phase !== 'live') return state;
  const a = APPLICANT[LIVE]; const app = state.apps[LIVE]; const ctx = ctxFor(state, LIVE);
  const step = nextStep(a, app, ctx);
  if (!step) return state;
  if (graded(step) && !input.quality) return state;
  if (step.kind === 'review' && !input.accept && app.revisions.some((r) => r.status === 'proposed')) return state;
  const next = applyStep(a, app, step, ctx, input);
  const after = nextStep(a, next, ctx);
  const ev = next.evidence[next.evidence.length - 1];
  let delta = { kind: step.kind };
  const log = [...state.log];
  if (step.kind === 'discovery') {
    delta = { ...delta, field: step.field.label, text: next.discovery[step.field.key].text };
    if (step.n === 1) log.unshift(logItem('evaluator', `Interview started: ${NAME}. Evidence will appear as answers are submitted.`));
  } else if (step.kind === 'review') {
    const acc = next.revisions.filter((r) => r.status === 'accepted').length;
    delta = { ...delta, accepted: acc, rejected: next.revisions.length - acc };
    log.unshift(logItem('evaluator', `${NAME} reviewed the proposed changes: ${acc} approved, ${next.revisions.length - acc} rejected. The original proposal is kept.`));
  } else if (step.kind === 'refine') {
    delta = { ...delta, evidence: ev.id, node: ev.node, assist: ev.assist, field: step.turn.change ? FIELD_LABEL[step.turn.change.field] : null, origin: step.turn.change?.origin };
  } else {
    const before = deriveNodes(baseline(app.evidence)); const now = deriveNodes(baseline(next.evidence));
    const n = ev.node;
    const open = ctx.cruxes.filter((c) => c.lens === ctx.lens.id).map((c) => cruxState(c, { applicant: a, evidence: next.evidence, revisions: next.revisions, override: next.cruxStatus[c.id] })).filter((c) => c.open);
    delta = {
      ...delta, evidence: ev.id, node: n, topic: ev.topic, quality: ev.quality, track: ev.track,
      from: n ? before[n].state : null, to: n ? now[n].state : null, strength: n ? now[n].strength : null, conflict: n ? now[n].conflict : false, mixed: n ? now[n].mixed : false,
      supported: n && ev.track === 'baseline' && ev.quality === 'strong' ? PREREQS[n].filter((p) => now[p].state === 'unassessed') : [],
      probed: n && ev.track === 'baseline' && ev.quality === 'weak' ? PREREQS[n].filter((p) => !now[p].direct.length) : [],
      dependents: n && ev.track === 'baseline' ? DEPENDENTS[n].filter((d) => !now[d].direct.length) : [],
      bkt: n && ev.track === 'baseline' ? { before: bktToy(before[n].direct), after: bktToy(now[n].direct) } : null,
      analysis: {
        claims: n ? a.claims.filter((c) => c.nodes.includes(n)).map((c) => c.text) : [],
        competencies: n && ev.quality === 'strong' && ev.track === 'baseline' ? [NODE[n].name] : [],
        unclear: ev.missing,
        more: ev.quality !== 'strong' || (n ? now[n].strength !== 'high' : false),
        cruxes: open.map((c) => c.crux.q),
        next: !after ? 'Interview complete' : after.q ? TESTS[after.q.etype] : after.kind === 'refine' ? 'Guided refinement (assisted)' : 'Applicant review of proposed changes',
      },
    };
    if (step.kind === 'crux') log.unshift(logItem('evaluator', `Crux evidence recorded for ${NAME}: “${step.crux.q}” The crux status, lens findings and memo have been updated.`));
  }
  if (!after) {
    log.unshift(logItem('evaluator', `Interview completed: ${NAME}. Evidence, cruxes, lens findings and the memo have been updated.`));
    log.unshift(logItem('applicant', 'Interview complete. Your knowledge graph and learning roadmap are ready.'));
  }
  return { ...state, log, apps: { ...state.apps, [LIVE]: { ...next, graphReady: true } }, live: { ...state.live, phase: after ? 'live' : 'done', delta } };
}

const begin = (state) => (state.live.phase !== 'prep' ? state : { ...state, live: { ...state.live, phase: 'live', delta: null }, apps: { ...state.apps, [LIVE]: { ...state.apps[LIVE], lensId: state.lensId } } });

// Run the live interview along the preset path until it reaches a stage ('refine', 'review', 'transfer' or 'done').
function autoplay(state, to = 'done') {
  let s = begin(state);
  if (s.live.phase !== 'live') return s;
  const a = APPLICANT[LIVE]; const ctx = ctxFor(s, LIVE);
  const was = s.apps[LIVE];
  const app = runInterview(a, was, ctx, to);
  if (app === was) return s;
  const log = [...s.log];
  if (!planAnswered(was)) log.unshift(logItem('evaluator', `Interview started: ${NAME}. Evidence will appear as answers are submitted.`));
  if (app.done) {
    log.unshift(logItem('evaluator', `Interview completed: ${NAME}. Evidence, cruxes, lens findings and the memo have been updated.`));
    log.unshift(logItem('applicant', 'Interview complete. Your knowledge graph and learning roadmap are ready.'));
  }
  s = { ...s, log, apps: { ...s.apps, [LIVE]: { ...app, graphReady: true } }, live: { ...s.live, phase: app.done ? 'done' : 'live', delta: null } };
  return s;
}

function nav(state, go) {
  const s = { ...state };
  ['role', 'page', 'sel', 'tab', 'dev', 'focusNode', 'focusEvidence'].forEach((k) => { if (go[k] !== undefined) s[k] = go[k]; });
  if (go.page && go.focusNode === undefined) s.focusNode = null;
  if (go.page && go.focusEvidence === undefined) s.focusEvidence = null;
  return s;
}

const patchApp = (state, id, patch) => ({ ...state, apps: { ...state.apps, [id]: { ...state.apps[id], ...patch } } });
const patchItem = (list, id, patch) => list.map((x) => (x.id === id ? { ...x, ...patch } : x));

function reducer(state, a) {
  switch (a.type) {
    case 'NAV': return nav(state, a.go);
    case 'DEV': return { ...state, dev: !state.dev };
    case 'DEMO_START': return nav({ ...state, demo: { on: true, step: 0 } }, DEMO_STEPS[0].go);
    case 'DEMO_STEP': {
      const step = Math.max(0, Math.min(DEMO_STEPS.length - 1, a.step));
      let s = { ...state, demo: { on: true, step } };
      const go = DEMO_STEPS[step].go;
      if (step > 4 && !s.apps[LIVE].graphReady) s = patchApp(s, LIVE, { graphReady: true });
      if (go.needs) s = autoplay(s, go.needs);
      return nav(s, go);
    }
    case 'DEMO_EXIT': return { ...state, demo: { ...state.demo, on: false } };
    case 'RESET': return { ...initialState(), toasts: [{ id: ++uid, text: 'Demo reset. All simulated evidence was cleared.' }] };
    case 'OPP_WEIGHT': return { ...state, opp: { ...state.opp, criteria: state.opp.criteria.map((c) => (c.key === a.key ? { ...c, weight: a.weight } : c)) } };
    case 'OPP_LABEL': return { ...state, opp: { ...state.opp, criteria: state.opp.criteria.map((c) => (c.key === a.key ? { ...c, label: a.label } : c)) } };
    case 'OPP_ADD': return { ...state, opp: { ...state.opp, criteria: [...state.opp.criteria, { key: `c${++uid}`, label: 'New criterion', weight: 5, nodes: [] }] } };
    case 'OPP_REMOVE': return { ...state, opp: { ...state.opp, criteria: state.opp.criteria.filter((c) => c.key !== a.key) } };
    case 'OPP_MANDATORY': {
      const has = state.opp.mandatory.includes(a.node);
      return { ...state, opp: { ...state.opp, mandatory: has ? state.opp.mandatory.filter((n) => n !== a.node) : [...state.opp.mandatory, a.node] } };
    }
    case 'GEN_GRAPH': return patchApp(state, a.id, { graphReady: true });

    // ---- Evaluation frameworks: lenses, precedents, cruxes (evaluator-side only)
    case 'LENS_SELECT': return { ...state, lensId: a.id, toasts: toast(state, `Interview lens set to ${state.lenses.find((l) => l.id === a.id).name}. It applies to interviews that have not started.`) };
    case 'LENS_COMPARE': return { ...state, compare: state.compare.includes(a.id) ? state.compare.filter((x) => x !== a.id) : state.lenses.map((l) => l.id).filter((x) => x === a.id || state.compare.includes(x)) };
    case 'LENS_ADD': {
      const id = `lens${++uid}`;
      const lens = { id, name: 'New lens', short: 'New lens', custom: true, cruxLed: false, openLabel: 'Additional evidence required', description: '', priorities: [], toc: '', domains: [], criteria: [], weights: LENSES[3].weights.map((w) => ({ ...w })), assumptions: [], fund: [], more: [] };
      return { ...state, lenses: [...state.lenses, lens], compare: [...state.compare, id] };
    }
    case 'LENS_EDIT': return { ...state, lenses: patchItem(state.lenses, a.id, a.patch.name !== undefined && state.lenses.find((l) => l.id === a.id).custom ? { ...a.patch, short: a.patch.name || 'New lens' } : a.patch) };
    case 'LENS_WEIGHT': return { ...state, lenses: state.lenses.map((l) => (l.id === a.id ? { ...l, weights: l.weights.map((w) => (w.key === a.key ? { ...w, weight: a.weight } : w)) } : l)) };
    case 'PREC_ADD': return { ...state, precedents: [...state.precedents, { id: `p${++uid}x`, lens: a.lens, title: 'New precedent', decision: 'Borderline', summary: '', rationale: '', factors: '', change: '', dims: [], origin: 'evaluator', approved: true }] };
    case 'PREC_EDIT': return { ...state, precedents: patchItem(state.precedents, a.id, a.patch) };
    case 'PREC_REMOVE': return { ...state, precedents: state.precedents.filter((p) => p.id !== a.id) };
    case 'PREC_APPROVE': return { ...state, precedents: patchItem(state.precedents, a.id, { approved: true }), toasts: toast(state, 'Precedent approved by the evaluator. It can now be referenced on applicant pages.') };
    case 'PREC_SUGGEST': {
      // A draft only. It carries no weight until an evaluator approves it on the Evaluation Frameworks page.
      const v = computeView(state, a.id, 'evaluator');
      const f = v.findings.find((x) => x.lens.id === a.lens);
      const draft = {
        id: `p${++uid}x`, lens: a.lens, title: v.applicant.project, decision: 'Borderline', origin: 'ai', approved: false, from: a.id,
        summary: `Original objective: ${v.original.objective}`, rationale: `Suggested from interview evidence: ${f.label}. The decision is a placeholder for the evaluator to set.`,
        factors: f.reasons.slice(0, 2).join(' '), change: f.followups[0] || 'Not stated.', dims: f.lens.weights.filter((w) => w.nodes.some((n) => f.gaps.includes(n) || f.developing.includes(n))).map((w) => w.key),
      };
      return { ...state, precedents: [...state.precedents, draft], toasts: toast(state, 'Saved as an AI-suggested draft. It has no effect until an evaluator approves it on Evaluation Frameworks.') };
    }
    case 'CRUX_ADD': return { ...state, cruxes: [...state.cruxes, { id: `c${++uid}x`, lens: a.lens, q: 'New crux question', why: '', evidence: '', strengthen: '', weaken: '', ask: '', openText: 'Not yet established.', followup: 'New crux question', approved: false, origin: 'evaluator', custom: true }] };
    case 'CRUX_EDIT': {
      const c = state.cruxes.find((x) => x.id === a.id);
      // Changing the applicant-facing wording withdraws approval: new wording has to be approved again before it is asked.
      const patch = { ...a.patch, ...(a.patch.q !== undefined && c.custom ? { followup: a.patch.q } : {}), ...(a.patch.ask !== undefined && a.patch.ask !== c.ask ? { approved: false, t: undefined, custom: true } : {}) };
      return { ...state, cruxes: patchItem(state.cruxes, a.id, patch) };
    }
    case 'CRUX_REMOVE': return { ...state, cruxes: state.cruxes.filter((c) => c.id !== a.id) };
    case 'CRUX_APPROVE': return { ...state, cruxes: patchItem(state.cruxes, a.id, { approved: a.on }) };
    case 'CRUX_STATUS': {
      const cruxStatus = { ...state.apps[a.id].cruxStatus };
      if (a.status) cruxStatus[a.crux] = { status: a.status, by: 'Evaluator (demo)' }; else delete cruxStatus[a.crux];
      return patchApp(state, a.id, { cruxStatus });
    }

    // ---- Interview
    case 'INTERVIEW_START': return begin(state);
    case 'INTERVIEW_MODE': return { ...state, live: { ...state.live, mode: a.mode } };
    case 'ANSWER': return answer(state, a.input || {});
    case 'AUTOPLAY': return autoplay(state, a.to || 'done');
    case 'REV_SET': {
      const app = state.apps[LIVE];
      if (app.reviewed) return state;
      return patchApp(state, LIVE, { revisions: app.revisions.map((r) => (r.id === a.id ? { ...r, status: a.status, text: a.text !== undefined ? a.text : r.text, edited: a.text !== undefined ? a.text !== r.to : r.edited } : r)) });
    }

    // ---- Human reviewer
    case 'OVERRIDE': {
      const app = state.apps[a.id];
      const overrides = { ...app.overrides };
      if (a.state) overrides[a.node] = { state: a.state, reason: a.reason, by: 'Evaluator (demo)' }; else delete overrides[a.node];
      return { ...patchApp(state, a.id, { overrides }), toasts: toast(state, a.state ? `Override saved: ${NODE[a.node].name} set to ${STATE[a.state].label}.` : `Override removed from ${NODE[a.node].name}.`) };
    }
    case 'NOTE': {
      const app = state.apps[a.id];
      return patchApp(state, a.id, { notes: { ...app.notes, [a.evidence]: [...(app.notes[a.evidence] || []), a.text] } });
    }
    case 'VERIFY': return patchApp(state, a.id, { verified: { ...state.apps[a.id].verified, [a.evidence]: a.on } });
    case 'HUMAN': return patchApp(state, a.id, { human: { ...state.apps[a.id].human, ...a.patch } });
    case 'HUMAN_REVEAL': return { ...patchApp(state, a.id, { human: { ...state.apps[a.id].human, revealed: true, prelimSaved: a.recorded } }), log: [logItem('evaluator', a.recorded ? `Preliminary assessment recorded for ${APPLICANT[a.id].name} before the AI findings were shown.` : `AI findings for ${APPLICANT[a.id].name} were revealed without a preliminary assessment on record.`), ...state.log] };
    case 'ASSIGN': {
      if (state.apps[a.id]) return { ...patchApp(state, a.id, { reviewer: a.reviewer }), toasts: a.quiet ? state.toasts : [...state.toasts, { id: ++uid, text: a.reviewer ? 'Reviewer assigned.' : 'Reviewer unassigned.' }] };
      return { ...state, rowReviewers: { ...state.rowReviewers, [a.id]: a.reviewer } };
    }
    case 'NEXTSTEP': return patchApp(state, a.id, { nextStep: a.value });
    case 'REQUEST': return { ...patchApp(state, a.id, { requested: true }), log: [logItem('applicant', 'The evaluator requested additional supporting evidence for your application.'), ...state.log], toasts: toast(state, 'Request recorded (simulated). The applicant sees it in their notifications.') };
    case 'FILE_ADD': return { ...state, application: { ...state.application, analysed: false, files: [...state.application.files, ...a.files] } };
    case 'FILE_REMOVE': return { ...state, application: { ...state.application, analysed: false, files: state.application.files.filter((f) => f.id !== a.id) } };
    case 'ANALYSED': return { ...state, application: { analysed: true, files: state.application.files.map((f) => ({ ...f, status: f.demo === false ? 'Stored, not parsed in this prototype' : 'Analysed' })) } };
    case 'STUDY': return { ...state, roadmap: { ...state.roadmap, status: { ...state.roadmap.status, [a.node]: a.status } } };
    case 'REASSESS': {
      // Study and reassessment are tutoring. The result is its own record and never rewrites the interview baseline.
      const app = state.apps[LIVE];
      const ev = makeEvidence(APPLICANT[LIVE], Q[a.qid], a.quality, { n: app.evidence.filter((e) => e.source === 'reassessment').length + 1, source: 'reassessment', node: a.node });
      const log = state.roadmap.consent ? [logItem('evaluator', `Reassessment shared by ${NAME}: ${NODE[a.node].name}. Recorded separately from the interview baseline.`), ...state.log] : state.log;
      return { ...patchApp(state, LIVE, { evidence: [...app.evidence, ev] }), log, roadmap: { ...state.roadmap, status: { ...state.roadmap.status, [a.node]: 'reassessed' } } };
    }
    case 'CONSENT': return { ...state, roadmap: { ...state.roadmap, consent: a.on }, log: a.on && state.apps[LIVE].evidence.some((e) => e.source === 'reassessment') ? [logItem('evaluator', `${NAME} shared updated reassessment evidence.`), ...state.log] : state.log };
    case 'LOG_READ': return { ...state, log: state.log.map((l) => (l.audience === state.role ? { ...l, read: true } : l)) };
    case 'TOAST': return { ...state, toasts: toast(state, a.text) };
    case 'TOAST_DONE': return { ...state, toasts: state.toasts.filter((t) => t.id !== a.id) };
    default: return state;
  }
}

const Ctx = createContext(null);
export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, initialState);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useStore = () => useContext(Ctx);
export const LIVE_ID = LIVE;
export { STEP_ORDER, stepIdx };

// Everything one screen needs about one applicant, for one audience.
// The evaluator sees reassessment evidence only when the applicant has consented to share it, and then as a separate
// record: node states in the evaluator's graph always come from the independent interview baseline.
export function computeView(state, id, audience = 'evaluator') {
  const applicant = APPLICANT[id];
  const app = state.apps[id];
  const ctx = ctxFor(state, id);
  const { relevance, lens } = ctx;
  const evaluator = audience === 'evaluator';
  const visible = evaluator && !(id === LIVE && state.roadmap.consent) ? app.evidence.filter((e) => e.source === 'interview') : app.evidence;
  const evidence = evaluator ? visible.map((e) => (app.verified[e.id] ? { ...e, basis: 'verified' } : e)) : visible;
  const nodes = deriveNodes(evidence, evaluator ? app.overrides : {}, { reassess: !evaluator });
  const summary = summarize(nodes, relevance);
  const claims = applicant.claims.map((c) => ({ ...c, status: claimStatus(c, nodes) }));
  const step = nextStep(applicant, app, ctx);
  const answered = planAnswered(app);
  const total = app.done ? answered : Math.max(answered + 1, planTotal(applicant, ctx));
  const complete = app.done;
  const status = complete ? 'complete' : answered ? 'in-progress' : 'awaiting';
  const suggested = suggestNextStep({ complete, summary, claims, proposal: applicant.proposal });
  const nextStepValue = app.requested ? 'evidence' : app.nextStep || suggested;
  const memo = buildMemo({ applicant, nodes, relevance, summary, claims, complete });
  const routes = routing({ nodes, relevance, proposal: applicant.proposal });
  const original = REFINE[id].original;
  const revised = revisedProposal(id, app.revisions);
  const profile = profileOf(evidence);
  const cruxAll = state.cruxes.map((c) => cruxState(c, { applicant, evidence, revisions: app.revisions, override: app.cruxStatus[c.id] }));
  const compared = state.lenses.filter((l) => state.compare.includes(l.id));
  const findings = compared.map((l) => lensFinding(l, { nodes, complete, cruxStates: cruxAll.filter((c) => c.crux.lens === l.id), revisions: app.revisions }));
  const cruxStates = cruxAll.filter((c) => state.compare.includes(c.crux.lens));
  const refs = findings.flatMap((f) => precedentRefs(f.lens, f, state.precedents).map((x) => ({ ...x, lens: f.lens })));
  const v = {
    id, applicant, app, relevance, evidence, nodes, summary, claims, answered, total, complete, status, suggested, nextStep: nextStepValue, memo, routes,
    lens, step, stage: step ? step.stage : 5, discovery: app.discovery, original, revised, revisions: app.revisions, reviewed: app.reviewed, profile, cruxAll, cruxStates, findings, refs, human: app.human,
  };
  v.sections = memoSections(v);
  return v;
}
export function useView(id, audience = 'evaluator') {
  const { state } = useStore();
  return useMemo(() => computeView(state, id, audience), [state.apps[id], state.opp, state.roadmap.consent, state.lenses, state.cruxes, state.precedents, state.compare, state.lensId, id, audience]); // eslint-disable-line react-hooks/exhaustive-deps
}
export function useAllViews() {
  const { state } = useStore();
  return useMemo(() => APPLICANTS.map((a) => computeView(state, a.id, 'evaluator')), [state.apps, state.opp, state.roadmap.consent, state.lenses, state.cruxes, state.precedents, state.compare, state.lensId]); // eslint-disable-line react-hooks/exhaustive-deps
}
