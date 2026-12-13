// Evaluator workspace: overview, grant opportunity, applications, applicant evaluation page, explorer, reports, validation and impact.
import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { ArrowLeft, ArrowRight, ChevronRight, FileText, Network, Pause, Play, Plus, RefreshCw, Route, Scale, Trash2 } from 'lucide-react';
import { APPLICANTS, AREAS, IMPACT, NODE, NODES, OPPORTUNITY, PROPOSAL_DIMENSIONS, QUESTIONS, READINESS_DIMENSIONS, REVIEWERS, SUMMARY_ROWS } from './data.js';
import { APPROACHES, ASSIST, BASIS, CHECKLIST, CRUX_STATUS, ETYPE, PROFILE, STAGES, TRACK, VALIDATION } from './lenses.js';
import { CLAIM_STATUS, NEXT_STEPS, QUALITY_LABEL, QUALITY_STATE, STATE, STATE_ORDER, STRENGTH_LABEL, CRITERION_RAISE, criterionEffect } from './engine.js';
import { useAllViews, useStore, useView } from './store.jsx';
import { CompetencyGraph } from './Graph.jsx';
import { MemoActions, MemoSheet } from './Memo.jsx';
import { CapabilityTab, LensesTab, ProposalEvolution } from './review.jsx';
import { Btn, Bullets, Card, CardHead, DemoTag, Disclosure, DOT, Field, PageHead, Pill, Seg, Select, StateBar, StatePill, StepLoader, Strength, Tabs, cx, fmtTime } from './ui.jsx';

const PRIORITY = {
  pending: { label: 'Awaiting interview', tone: 'idle' }, ready: { label: 'Ready for human review', tone: 'ok' }, targeted: { label: 'Targeted technical review', tone: 'warn' },
  evidence: { label: 'Additional evidence needed', tone: 'warn' }, mentorship: { label: 'Mentorship pathway', tone: 'accent' }, awaiting: { label: 'Awaiting interview', tone: 'idle' },
};
const STATUS = { awaiting: { label: 'Not started', tone: 'idle' }, 'in-progress': { label: 'In progress', tone: 'warn' }, complete: { label: 'Completed', tone: 'ok' } };
const reviewerOptions = [{ value: '', label: 'Unassigned' }, ...REVIEWERS.map((r) => ({ value: r.id, label: r.name }))];

// '5 Dec 2026' → sortable number
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const submittedAt = (d) => { const [day, mon, year] = String(d).split(' '); return Number(year) * 10000 + (MONTHS.indexOf(mon) + 1) * 100 + Number(day); };

function useRows() {
  const views = useAllViews();
  const { state } = useStore();
  return useMemo(() => [
    ...views.map((v) => ({ id: v.id, featured: true, name: v.applicant.name, project: v.applicant.project, domain: v.applicant.domain, status: v.status, demonstrated: v.summary.demonstrated.length, gaps: v.summary.criticalGaps.length, assessed: v.summary.assessed, total: v.summary.total, priority: v.nextStep, reviewer: v.app.reviewer, submitted: v.applicant.submitted, archetype: v.applicant.archetype })),
    ...SUMMARY_ROWS.map((r) => ({ ...r, reviewer: state.rowReviewers[r.id] })),
  ].sort((a, b) => submittedAt(b.submitted) - submittedAt(a.submitted)), [views, state.rowReviewers]);
}

export function ApplicationsTable({ limit }) {
  const rows = useRows();
  const { dispatch } = useStore();
  const [f, setF] = useState({ domain: '', status: '', stage: '', reviewer: '' });
  const set = (k) => (val) => setF({ ...f, [k]: val });
  const shown = rows.filter((r) => (!f.domain || r.domain === f.domain) && (!f.status || r.status === f.status) && (!f.stage || PRIORITY[r.priority].label === f.stage) && (!f.reviewer || (f.reviewer === 'none' ? !r.reviewer : r.reviewer === f.reviewer)));
  const open = (r) => (r.featured ? dispatch({ type: 'NAV', go: { page: 'applicant', sel: r.id, tab: 'overview' } }) : dispatch({ type: 'TOAST', text: `${r.name}: summary record only. Full evidence trails exist for the four demo profiles.` }));
  const uniq = (k) => [...new Set(rows.map((r) => r[k]))];
  return (
    <Card>
      <CardHead title="Applications" hint="Listed by submission date, newest first. There is no global score and no automatic ranking." right={<DemoTag />} />
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
        <Select id="f-domain" label="Filter by research domain" value={f.domain} onChange={set('domain')} options={[{ value: '', label: 'All domains' }, ...uniq('domain').map((d) => ({ value: d, label: d }))]} />
        <Select id="f-status" label="Filter by interview status" value={f.status} onChange={set('status')} options={[{ value: '', label: 'Any interview status' }, ...Object.entries(STATUS).map(([k, s]) => ({ value: k, label: `Interview: ${s.label.toLowerCase()}` }))]} />
        <Select id="f-stage" label="Filter by evaluation stage" value={f.stage} onChange={set('stage')} options={[{ value: '', label: 'Any evaluation stage' }, ...[...new Set(Object.values(PRIORITY).map((p) => p.label))].map((l) => ({ value: l, label: l }))]} />
        <Select id="f-reviewer" label="Filter by reviewer" value={f.reviewer} onChange={set('reviewer')} options={[{ value: '', label: 'Any reviewer' }, { value: 'none', label: 'Unassigned' }, ...REVIEWERS.map((r) => ({ value: r.id, label: r.name }))]} />
        <span className="ml-auto text-[12px] text-muted">{shown.length} of {rows.length}</span>
      </div>
      <div className="thin-scroll overflow-x-auto">
        <table className="w-full min-w-[980px] border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-muted">
              {['Applicant', 'Proposed research project', 'Domain', 'Interview', 'Demonstrated', 'Critical gaps', 'Evidence coverage', 'Suggested review priority', 'Reviewer'].map((h) => <th key={h} className="whitespace-nowrap border-b border-line px-3 py-2 font-semibold first:pl-4">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {(limit ? shown.slice(0, limit) : shown).map((r) => (
              <tr key={r.id} data-row={r.id} className="group border-b border-line last:border-0 hover:bg-surface-2/60">
                <td className="px-3 py-2.5 pl-4 align-top">
                  <button type="button" onClick={() => open(r)} className="text-left font-medium text-ink hover:underline">{r.name}</button>
                  {r.featured && <div className="mt-0.5 text-[11px] text-muted">Demo profile {r.id}</div>}
                </td>
                <td className="max-w-[260px] px-3 py-2.5 align-top text-ink-2">{r.project}</td>
                <td className="whitespace-nowrap px-3 py-2.5 align-top text-ink-2">{r.domain}</td>
                <td className="px-3 py-2.5 align-top"><Pill tone={STATUS[r.status].tone} dot>{STATUS[r.status].label}</Pill></td>
                <td className="num px-3 py-2.5 align-top">{r.status === 'awaiting' ? '–' : r.demonstrated}</td>
                <td className="num px-3 py-2.5 align-top">{r.status === 'awaiting' ? '–' : <span className={r.gaps ? 'font-medium text-bad' : ''}>{r.gaps}</span>}</td>
                <td className="px-3 py-2.5 align-top">
                  <div className="num">{r.assessed}/{r.total}</div>
                  <div className="mt-1 h-1 w-20 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-ink-2" style={{ width: `${(r.assessed / r.total) * 100}%` }} /></div>
                </td>
                <td className="px-3 py-2.5 align-top"><Pill tone={PRIORITY[r.priority].tone}>{PRIORITY[r.priority].label}</Pill></td>
                <td className="px-3 py-2.5 align-top"><Select id={`rev-${r.id}`} label={`Reviewer for ${r.name}`} value={r.reviewer || ''} onChange={(val) => dispatch({ type: 'ASSIGN', id: r.id, reviewer: val || null, quiet: true })} options={reviewerOptions} /></td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={9} className="px-4 py-6 text-center text-muted">No application matches these filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

const GAP_BASELINE = { shift: 2, exp: 2, aware: 1, inf: 1, threat: 1 }; // from the summary-only records

export function EvaluatorOverview() {
  const rows = useRows();
  const views = useAllViews();
  const { state, dispatch } = useStore();
  const completed = rows.filter((r) => r.status === 'complete').length;
  const awaiting = rows.filter((r) => r.status !== 'complete').length;
  const targeted = rows.filter((r) => ['targeted', 'evidence', 'mentorship'].includes(r.priority)).length;
  const hours = rows.reduce((s, r) => s + (r.status !== 'complete' ? 3 : r.priority === 'ready' ? 1 : 1.5), 0);
  const gapCounts = useMemo(() => {
    const c = { ...GAP_BASELINE };
    views.forEach((v) => [...v.summary.gap, ...v.summary.partial].forEach((id) => { c[id] = (c[id] || 0) + 1; }));
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [views]);
  const max = Math.max(...gapCounts.map(([, n]) => n));
  const tiles = [
    ['Applications received', rows.length, 'this cycle'], ['Interviews completed', completed, `of ${rows.length}`], ['Awaiting assessment', awaiting, 'interview not finished'],
    ['Need targeted expert review', targeted, 'unresolved after interview'], ['Estimated reviewer workload', `${hours.toFixed(1)} h`, `against ${(rows.length * 3).toFixed(0)} h application-only`],
  ];
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Evaluator workspace · Meridian Safety Fund (fictional)" title="Evaluation overview" sub="Evidence from evaluator-aware research interviews, organised around what each proposal requires. The platform collects evidence and routes open questions to people. It does not accept or reject anyone." right={<DemoTag>All figures are demonstration data</DemoTag>} />
      <Card className="flex flex-wrap items-center justify-between gap-5 p-5">
        <div className="min-w-0 max-w-[62ch]">
          <h2 className="text-[19px] font-semibold leading-snug">Better grantmaking through demonstrated capability, not merely declared credentials.</h2>
          <p className="mt-1.5 text-[13px] text-ink-2">Follow one fictional application from written claims, through an adaptive interview and an evolving knowledge graph, to an evaluator memo and a learning roadmap.</p>
        </div>
        <div className="grid justify-items-start gap-1.5">
          <Btn variant="primary" size="lg" icon={Play} onClick={() => dispatch({ type: 'DEMO_START' })} data-testid="launch-demo">Launch interactive demo</Btn>
          <span className="text-[12px] text-muted">About five minutes · 12 steps · nothing is uploaded</span>
        </div>
      </Card>
      <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-surface sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([label, value, sub]) => (
          <div key={label} className="-mb-px -mr-px border-b border-r border-line px-4 py-3.5">
            <div className="text-[12px] text-muted">{label}</div>
            <div className="num mt-1 text-[24px] font-medium leading-none">{value}</div>
            <div className="mt-1.5 text-[11.5px] text-muted">{sub}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHead title="Demo profiles" hint="Four fictional applicants that show why written credentials and demonstrated understanding come apart." />
            <div className="grid">
              {APPLICANTS.map((a) => {
                const v = views.find((x) => x.id === a.id);
                return (
                  <button key={a.id} type="button" onClick={() => dispatch({ type: 'NAV', go: { page: 'applicant', sel: a.id, tab: 'overview' } })} className="flex items-center gap-3 border-b border-line px-4 py-2.5 text-left last:border-0 hover:bg-surface-2/60">
                    <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line-strong text-[12px] font-medium">{a.id}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{a.archetype}</span><span className="block truncate text-[12px] text-muted">{a.name} · {PRIORITY[v.nextStep].label}</span></span>
                    <ChevronRight size={14} className="shrink-0 text-muted" />
                  </button>
                );
              })}
            </div>
          </Card>
          <Card>
            <CardHead title="Competency gaps frequently observed" hint="Gaps and developing areas across interviewed applicants." right={<DemoTag>Demo</DemoTag>} />
            <div className="grid gap-2.5 p-4">
              {gapCounts.map(([id, n]) => (
                <div key={id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-[12.5px]">
                  <span className="truncate">{NODE[id].name}</span><span className="num text-ink-2">{n}</span>
                  <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-ink-2" style={{ width: `${(n / max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          </Card>
      </div>
      <ApplicationsTable />
      {state.demo.on ? null : <p className="text-[12px] text-muted">Tip: the workspace switch in the top bar shows the same application from the applicant’s side.</p>}
    </div>
  );
}

export function Opportunities() {
  const { state, dispatch } = useStore();
  const [busy, setBusy] = useState(false);
  const total = state.opp.criteria.reduce((s, c) => s + c.weight, 0) || 1;
  const options = [...new Set(QUESTIONS.map((q) => q.node))].map((id) => NODE[id]).sort((a, b) => a.level - b.level);
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Grant opportunities" title={OPPORTUNITY.title} sub={OPPORTUNITY.summary} right={<DemoTag>Fictional funding call</DemoTag>} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card>
          <CardHead title="Opportunity" icon={FileText} />
          <dl className="grid gap-4 p-4 sm:grid-cols-2">
            <Field label="Funder">{OPPORTUNITY.funder}</Field>
            <Field label="Project category">{OPPORTUNITY.category}</Field>
            <Field label="Funding range"><span className="num">{OPPORTUNITY.range}</span></Field>
            <Field label="Project duration">{OPPORTUNITY.duration}</Field>
            <Field label="Applications close">{OPPORTUNITY.closes}</Field>
            <Field label="Applications received"><span className="num">10</span></Field>
            <Field label="Interview lens for this call" className="sm:col-span-2"><button type="button" onClick={() => dispatch({ type: 'NAV', go: { page: 'frameworks' } })} className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline" data-testid="open-frameworks"><Scale size={13} />{state.lenses.find((l) => l.id === state.lensId).name}: open Evaluation Frameworks</button><span className="mt-0.5 block text-[12px] text-muted">An explicit, editable statement of preferences. Not a replica of any evaluator.</span></Field>
            <Field label="Expected project outcomes" className="sm:col-span-2"><Bullets items={OPPORTUNITY.outcomes} /></Field>
            <Field label="Required competencies" className="sm:col-span-2">
              <div className="flex flex-wrap gap-1.5">{state.opp.mandatory.map((id) => <Pill key={id} tone="ink">{NODE[id].name}</Pill>)}{!state.opp.mandatory.length && <span className="text-muted">None set.</span>}</div>
            </Field>
          </dl>
        </Card>
        <Card>
          <CardHead title="Evaluation requirements" hint={`Editable. A criterion at ${CRITERION_RAISE} or above raises the competencies it covers one relevance level in every target graph; at 0, or removed, it lowers them one level. That changes which questions are asked first. Weights are never combined into an applicant score.`} right={<Btn size="sm" icon={Plus} onClick={() => dispatch({ type: 'OPP_ADD' })}>Add criterion</Btn>} />
          <div className="grid gap-px">
            {state.opp.criteria.map((c) => (
              <div key={c.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-b border-line px-4 py-2.5 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)_56px_28px]">
                <input id={`crit-${c.key}`} aria-label="Criterion name" value={c.label} onChange={(e) => dispatch({ type: 'OPP_LABEL', key: c.key, label: e.target.value })} className="h-7 min-w-0 rounded-md border border-transparent bg-transparent px-1.5 text-[13px] font-medium hover:border-line focus:border-line-strong" />
                <input id={`w-${c.key}`} type="range" min="0" max="40" step="5" value={c.weight} aria-label={`Importance of ${c.label}`} onChange={(e) => dispatch({ type: 'OPP_WEIGHT', key: c.key, weight: Number(e.target.value) })} className="max-sm:order-3 max-sm:col-span-2" />
                <span className="num text-right text-[12.5px] text-ink-2">{Math.round((c.weight / total) * 100)}%</span>
                <button type="button" aria-label={`Remove ${c.label}`} onClick={() => dispatch({ type: 'OPP_REMOVE', key: c.key })} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-bad max-sm:hidden"><Trash2 size={13} /></button>
                <p className="col-span-full px-1.5 text-[11.5px] text-muted" data-criterion-effect={criterionEffect(c)}>
                  {c.nodes?.length ? <>Covers {c.nodes.map((id) => NODE[id].name).join(', ')}. {{ raise: <span className="font-medium text-accent">Raised one level.</span>, lower: <span className="font-medium text-warn">Lowered one level.</span>, hold: 'Relevance as authored.' }[criterionEffect(c)]}</> : 'Judged on the proposal itself. No competencies mapped, so it does not change the graph.'}
                </p>
              </div>
            ))}
          </div>
          <div className="grid gap-3 p-4">
            <div>
              <div className="text-[13px] font-medium">Mandatory competencies</div>
              <p className="mt-0.5 text-[12.5px] text-muted">Every proposal to this call must show these. They are marked Critical in each applicant’s target graph and move to the front of the interview.</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {options.map((n) => {
                const on = state.opp.mandatory.includes(n.id);
                return <button key={n.id} type="button" aria-pressed={on} onClick={() => dispatch({ type: 'OPP_MANDATORY', node: n.id })} className={cx('rounded-[5px] border px-2 py-1 text-[12px] font-medium', on ? 'border-ink bg-ink text-bg' : 'border-line-strong bg-surface text-ink-2 hover:bg-surface-2')}>{n.name}</button>;
              })}
            </div>
            {busy ? <StepLoader steps={['Reading criteria and mandatory competencies', 'Updating relevance in each target graph', 'Re-ordering the remaining interview questions']} stepMs={500} onDone={() => { setBusy(false); dispatch({ type: 'TOAST', text: 'Target graphs updated for all applications to this call.' }); }} />
              : (
                <div className="flex flex-wrap items-center gap-2">
                  <Btn icon={RefreshCw} onClick={() => setBusy(true)}>Regenerate target graphs</Btn>
                  <Btn variant="ghost" icon={Network} onClick={() => dispatch({ type: 'NAV', go: { page: 'explorer' } })}>Open Competency Explorer</Btn>
                </div>
              )}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function Applications() {
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Applications" title="Applications to this call" sub="Open one of the four demo profiles for its full evidence trail. The other six are summary records." />
      <ApplicationsTable />
    </div>
  );
}

export function Intelligence({ a, claims }) {
  const competencies = [...new Set(claims.flatMap((c) => c.nodes))];
  const List = ({ items }) => <ul className="grid gap-1">{items.map((x) => <li key={x} className="text-[13px] text-ink-2">{x}</li>)}</ul>;
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      <Field label="Education"><List items={a.education} /></Field>
      <Field label="Professional background"><List items={a.experience} /></Field>
      <Field label="Technical experience"><List items={a.technical} /></Field>
      <Field label="Previous research"><List items={a.research} /></Field>
      <Field label="Proposed project" className="sm:col-span-2"><span className="font-medium">{a.project}</span><span className="num ml-2 text-ink-2">{a.funding} · {a.duration}</span></Field>
      <Field label="Research objectives"><List items={a.objectives} /></Field>
      <Field label="Supporting artifacts"><List items={a.artifacts} /></Field>
      <Field label="Claimed competencies (implied by the application, not yet evidence)" className="sm:col-span-2">
        <div className="flex flex-wrap gap-1.5">{competencies.map((id) => <Pill key={id}>{NODE[id].name}</Pill>)}</div>
      </Field>
    </dl>
  );
}

export function ClaimRegistry({ v, audience = 'evaluator', onEvidence, onNode }) {
  return (
    <div className="grid" data-claims={v.id}>
      {v.claims.map((c) => {
        const linked = c.nodes.filter((id) => v.nodes[id].direct.length);
        return (
          <Disclosure key={c.id} className="border-b border-line px-4 py-3 last:border-0" summary={(
            <span className="grid gap-1.5">
              <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <span className="min-w-0 flex-1 basis-[320px] text-[13.5px] font-medium text-ink">“{c.text}”</span>
                <Pill tone={CLAIM_STATUS[c.status].tone} dot>{CLAIM_STATUS[c.status].label}</Pill>
              </span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                <span>Source: {c.source}</span><span>Project: {c.project}</span><span>Importance to proposal: <b className="font-medium text-ink-2">{c.importance}</b></span>
              </span>
              <span className="flex flex-wrap gap-1">{c.nodes.map((id) => <Pill key={id} tone={v.nodes[id].direct.length ? STATE[v.nodes[id].state].tone : 'plain'}>{NODE[id].name}</Pill>)}</span>
            </span>
          )}>
            <div className="grid gap-3 pb-1">
              <div>
                <div className="eyebrow mb-1">Original source</div>
                <blockquote className="border-l-2 border-line-strong pl-2.5 text-[12.5px] text-ink-2">{c.excerpt}<div className="mt-0.5 text-[11.5px] text-muted">{c.source}</div></blockquote>
              </div>
              <div>
                <div className="eyebrow mb-1">Interview evidence</div>
                {linked.length ? (
                  <div className="grid gap-2">
                    {linked.map((id) => v.nodes[id].direct.map((ev) => (
                      <div key={ev.id} className="rounded-md border border-line p-2.5 text-[12.5px]">
                        <div className="mb-1 flex flex-wrap items-center gap-2"><button type="button" onClick={() => onNode && onNode(id)} className="font-medium hover:underline">{NODE[id].name}</button><StatePill state={QUALITY_STATE[ev.quality]} /><span className="text-muted">{ev.quality === 'strong' ? 'Supports the claim' : ev.quality === 'weak' ? 'Contradicts the claim' : 'Leaves the claim uncertain'}</span></div>
                        <p className="text-ink-2">“{ev.excerpt}”</p>
                        {audience === 'evaluator' && onEvidence && <button type="button" onClick={() => onEvidence(ev.id)} className="mt-1 text-[12px] font-medium text-accent hover:underline">Open evidence record</button>}
                      </div>
                    )))}
                  </div>
                ) : <p className="text-[12.5px] text-muted">No interview evidence yet. The claim stays Unverified until the interview reaches one of its competencies.</p>}
                {c.nodes.length > linked.length && linked.length > 0 && <p className="mt-1.5 text-[12px] text-muted">Not assessed: {c.nodes.filter((id) => !linked.includes(id)).map((id) => NODE[id].name).join(', ')}.</p>}
              </div>
            </div>
          </Disclosure>
        );
      })}
    </div>
  );
}

function AudioPlayer({ seconds }) {
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  useEffect(() => {
    if (!playing) return undefined;
    const t = setInterval(() => setPos((p) => { if (p + 0.25 >= seconds) { setPlaying(false); return 0; } return p + 0.25; }), 250);
    return () => clearInterval(t);
  }, [playing, seconds]);
  const fmt = fmtTime;
  return (
    <div className="flex items-center gap-3 rounded-md border border-line bg-surface-2 px-2.5 py-2">
      <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause simulated recording' : 'Play simulated recording'} className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-bg">{playing ? <Pause size={13} /> : <Play size={13} />}</button>
      <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-line-strong"><div className="h-full bg-ink" style={{ width: `${(pos / seconds) * 100}%` }} /></div>
      <span className="num text-[12px] text-ink-2">{fmt(pos)} / {fmt(seconds)}</span>
      <span className="text-[11.5px] text-muted max-sm:hidden">Simulated recording, no audio</span>
    </div>
  );
}

const subject = (e) => (e.node ? NODE[e.node].name : e.topic || 'Project');

function EvidenceTab({ v }) {
  const { state, dispatch } = useStore();
  const [sel, setSel] = useState(state.focusEvidence);
  const [ov, setOv] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => { if (state.focusEvidence) setSel(state.focusEvidence); }, [state.focusEvidence]);
  const ev = v.evidence.find((e) => e.id === sel) || v.evidence[0];
  const canOverride = !!ev && !!ev.node && ev.track === 'baseline';
  useEffect(() => { const o = canOverride ? v.app.overrides[ev.node] : null; setOv(o ? o.state : ''); setReason(o ? o.reason : ''); setNote(''); }, [ev && ev.id, v.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = NODES.map((x) => v.nodes[x.id]);
  const buckets = [
    ['Demonstrated knowledge', n.filter((r) => r.state === 'demonstrated').length, 'ok', 'Shown independently in an answer.'],
    ['Observed gaps', n.filter((r) => r.state === 'gap').length, 'bad', 'An independent answer showed the understanding is missing.'],
    ['Insufficient evidence', n.filter((r) => r.state === 'partial' || (r.state === 'unassessed' && r.strength === 'low')).length, 'warn', 'Partial answers or indirect support only.'],
    ['Unassessed competencies', n.filter((r) => r.state === 'unassessed' && r.strength === 'none').length, 'idle', 'Nothing collected. Absence of evidence, not a gap.'],
  ];
  if (!ev) {
    return (
      <Card className="p-8 text-center">
        <h2 className="text-[15px] font-semibold">No interview evidence yet</h2>
        <p className="mx-auto mt-1.5 max-w-[52ch] text-[13px] text-ink-2">Evidence records appear here as the applicant submits answers. Switch to the applicant workspace to run the interview, or autoplay the scripted path.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Btn variant="primary" onClick={() => dispatch({ type: 'NAV', go: { role: 'applicant', page: 'interview' } })}>Go to the interview</Btn>
          <Btn onClick={() => dispatch({ type: 'AUTOPLAY' })}>Autoplay the interview</Btn>
        </div>
      </Card>
    );
  }
  const r = ev.node ? v.nodes[ev.node] : null;
  const assisted = ev.track === 'assisted';
  const others = r && ev.track === 'baseline' ? r.direct.filter((e) => e.id !== ev.id && e.quality !== ev.quality && ETYPE[e.etype].group === ETYPE[ev.etype].group) : [];
  const notes = v.app.notes[ev.id] || [];
  const rest = ev.transcript.slice(ev.excerpt.length);
  const marked = !!v.app.verified[ev.id];
  const Sec = ({ title, children, className }) => <div className={className}><div className="eyebrow mb-1">{title}</div>{children}</div>;
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-surface lg:grid-cols-4">
        {buckets.map(([label, count, tone, hint]) => (
          <div key={label} className="-mb-px -mr-px border-b border-r border-line px-4 py-3">
            <div className="flex items-center gap-2 text-[12.5px] font-medium"><span className={cx('h-2 w-2 rounded-full', DOT[tone])} />{label}</div>
            <div className="num mt-1 text-[20px] font-medium leading-none">{count}</div>
            <div className="mt-1 text-[11.5px] text-muted">{hint}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="content-start self-start">
          <CardHead title="Findings" hint={`${v.evidence.length} evidence ${v.evidence.length === 1 ? 'record' : 'records'}, in interview order`} />
          <div className="thin-scroll grid max-h-[720px] overflow-y-auto">
            {v.evidence.map((e) => (
              <button key={e.id} type="button" data-evidence={e.id} data-track={e.track} onClick={() => setSel(e.id)} aria-current={e.id === ev.id} className={cx('grid gap-1 border-b border-line px-4 py-2.5 text-left last:border-0', e.id === ev.id ? 'bg-surface-2' : 'hover:bg-surface-2/60')}>
                <span className="flex items-center justify-between gap-2"><span className="truncate text-[13px] font-medium">{subject(e)}</span>{e.track === 'assisted' ? <Pill tone="accent">Help L{e.assist}</Pill> : <StatePill state={QUALITY_STATE[e.quality]} />}</span>
                <span className="text-[11.5px] text-muted">{e.track === 'reassessment' ? 'After study' : `Stage ${e.stage + 1}`} · {e.category}{e.track !== 'baseline' ? ` · ${TRACK[e.track].label.toLowerCase()}` : ''}</span>
              </button>
            ))}
          </div>
        </Card>
        <Card data-evidence-detail={ev.id} data-detail-track={ev.track}>
          <CardHead title={subject(ev)} hint={`${ev.category} · ${ETYPE[ev.etype].label} · ${ev.track === 'reassessment' ? 'Reassessment after study, shared with consent' : STAGES[ev.stage]}`}
            right={<>{assisted ? <Pill tone="accent" dot>Assisted, Level {ev.assist}</Pill> : <StatePill state={QUALITY_STATE[ev.quality]} long />}{r && ev.track === 'baseline' && <Strength level={r.strength} />}</>} />
          <div className="grid gap-4 p-4">
            <div className="flex flex-wrap items-center gap-1.5"><Pill tone={ev.track === 'baseline' ? 'ink' : 'accent'}>{TRACK[ev.track].label}</Pill><span className="text-[12px] text-muted">{TRACK[ev.track].hint}{ev.track !== 'baseline' ? ' Does not change the baseline state of any node.' : ''}</span></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Sec title="Target capability"><p className="text-[13px] text-ink-2">{subject(ev)}{ev.prof.length ? `. Reasoning: ${ev.prof.map((k) => PROFILE.find(([x]) => x === k)[1].toLowerCase()).join(', ')}.` : '.'}</p></Sec>
              <Sec title="Required evidence"><p className="text-[13px] text-ink-2">{ev.look}</p></Sec>
            </div>
            <Sec title="Diagnostic task"><p className="text-[13.5px] text-ink">{ev.text}</p><p className="mt-1 text-[12px] text-muted">Context: {ev.context}{ev.why ? ` Selected because: ${ev.why}` : ''}</p></Sec>
            <Sec title="Actual response">
              <p className="text-[13px] leading-relaxed text-ink-2"><mark className="rounded-[3px] bg-accent-soft px-0.5 text-ink">{ev.excerpt}</mark>{rest}</p>
              <p className="mt-1 text-[11.5px] text-muted">Highlight: the excerpt the finding rests on. Simulated transcript.</p>
              {ev.typed && <p className="mt-2 rounded-md border border-dashed border-line-strong px-2.5 py-2 text-[12.5px] text-ink-2" data-typed><span className="eyebrow mr-2">Typed by the applicant</span>{ev.typed}<span className="mt-1 block text-[11.5px] text-muted">Saved as written. Not evaluated: this prototype has no assessment engine for free text. The finding below comes from the simulated response.</span></p>}
            </Sec>
            <AudioPlayer key={ev.id} seconds={ev.seconds} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Sec title="Expected reasoning elements"><Bullets items={ev.expected} /></Sec>
              <Sec title="Missing elements">{assisted ? <p className="text-[12.5px] text-muted">Not scored: help was permitted in this phase.</p> : <Bullets tone="warn" items={ev.missing} empty="None: every expected element was present." />}</Sec>
              <Sec title="Resulting finding"><p className="text-[13px] text-ink-2">{ev.reasoning}</p></Sec>
              <Sec title="Substantive assistance" >
                <p className="text-[13px] text-ink-2" data-assist={ev.assist}>Level {ev.assist}: {ASSIST[ev.assist].label}.</p>
                {ev.assistText && <p className="mt-1 text-[12.5px] text-ink-2"><span className="text-muted">Exact help given:</span> {ev.assistText}</p>}
              </Sec>
              <Sec title="Empirical basis">
                {ev.basis ? (
                  <div className="grid gap-1.5" data-basis={ev.basis}>
                    <div><Pill tone={BASIS[ev.basis].tone} dot>{BASIS[ev.basis].label}</Pill></div>
                    {(ev.basis === 'cited' || marked) && <label className="inline-flex items-center gap-2 text-[12.5px]"><input type="checkbox" checked={marked} onChange={(e) => dispatch({ type: 'VERIFY', id: v.id, evidence: ev.id, on: e.target.checked })} data-testid="verify" />A human reviewer checked the cited source</label>}
                    <p className="text-[12px] text-muted">This system has not looked up, verified or retrieved any paper or source. “Verified” is only ever set by a reviewer.</p>
                  </div>
                ) : <p className="text-[12.5px] text-muted">Conceptual explanation: a citation is not required, and its absence is not penalised.</p>}
              </Sec>
              <Sec title="Evidence strength">
                {r && ev.track === 'baseline' ? <p className="text-[12.5px] text-ink-2">{STRENGTH_LABEL[r.strength]} on this node. Strength reflects how much agreeing independent evidence exists, not how good the answer was.</p> : <p className="text-[12.5px] text-muted">{r ? 'Kept apart from the node’s baseline strength.' : 'Not tied to a graph node. Counts toward the reasoning profile.'}</p>}
              </Sec>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Sec title="Associated graph node">
                {ev.node ? <button type="button" onClick={() => dispatch({ type: 'NAV', go: { tab: 'graph', focusNode: ev.node } })} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-accent hover:underline"><Network size={13} />{NODE[ev.node].name}: open in graph</button> : <p className="text-[12.5px] text-muted">None. This question is about the project as a whole.</p>}
                {ev.crux && <p className="mt-1 text-[12px] text-muted">Asked for a decision crux: {v.cruxAll.find((c) => c.crux.id === ev.crux)?.crux.q || 'crux removed'} ({CRUX_STATUS[v.cruxAll.find((c) => c.crux.id === ev.crux)?.status || 'unresolved'].label.toLowerCase()}).</p>}
              </Sec>
              <Sec title="Conflicting evidence">
                {others.length ? <Bullets tone="warn" items={others.map((o) => `${QUALITY_LABEL[o.quality]} answer to “${o.category}”: ${o.excerpt}`)} /> : <p className="text-[12.5px] text-muted">None of the same kind recorded for this concept.</p>}
              </Sec>
            </div>
            <div className="grid gap-3 rounded-md border border-line bg-surface-2/50 p-3">
              <div className="text-[13px] font-medium">Reviewer correction</div>
              {canOverride ? (
                <>
                  {r.override && <p className="text-[12.5px] text-ink-2">Current override: <b className="font-medium">{STATE[r.override.state].label}</b> (system said {STATE[r.machineState].label}). Reason: {r.override.reason || 'none given'}.</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    <Select id="ov-state" label="Override assessment state" value={ov} onChange={setOv} options={[{ value: '', label: 'Keep system assessment' }, ...STATE_ORDER.map((st) => ({ value: st, label: `Set to: ${STATE[st].long}` }))]} />
                    <input id="ov-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for the correction" aria-label="Reason for the correction" className="h-7 min-w-[180px] flex-1 rounded-md border border-line-strong bg-surface px-2 text-[12.5px] placeholder:text-muted" />
                    <Btn size="sm" variant="ink" disabled={(!ov && !r.override) || (!!ov && !reason.trim())} onClick={() => dispatch({ type: 'OVERRIDE', id: v.id, node: ev.node, state: ov || null, reason: reason.trim() })}>{ov ? 'Save override' : 'Remove override'}</Btn>
                  </div>
                  <p className="text-[11.5px] text-muted">An override needs a reason. It changes the graph, the claim statuses and the memo, and is always shown as a reviewer decision.</p>
                </>
              ) : <p className="text-[12.5px] text-muted">{ev.node ? 'Node states are set from independent baseline evidence only, so an override is made from a baseline record.' : 'No node state to override. Add an annotation instead.'}</p>}
              <div className="grid gap-2 border-t border-line pt-3">
                {notes.map((t, i) => <p key={i} className="rounded-md border border-line bg-surface px-2.5 py-1.5 text-[12.5px] text-ink-2"><span className="text-muted">Evaluator note · </span>{t}</p>)}
                <div className="flex flex-wrap gap-2">
                  <input id="ev-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an annotation to this evidence record" aria-label="Annotation" className="h-7 min-w-[180px] flex-1 rounded-md border border-line-strong bg-surface px-2 text-[12.5px] placeholder:text-muted" />
                  <Btn size="sm" disabled={!note.trim()} onClick={() => { dispatch({ type: 'NOTE', id: v.id, evidence: ev.id, text: note.trim() }); setNote(''); }}>Add note</Btn>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

const PROP_STATUS = { clear: { label: 'Supported by the application', tone: 'ok' }, concern: { label: 'Concern', tone: 'bad' }, unresolved: { label: 'Open question', tone: 'warn' } };

function ReadinessBlock({ v }) {
  return (
    <div className="grid gap-2.5">
      {READINESS_DIMENSIONS.map(([label, ids]) => {
        const counts = Object.fromEntries(STATE_ORDER.map((s) => [s, ids.filter((id) => v.nodes[id].state === s).length]));
        const parts = STATE_ORDER.filter((s) => counts[s]).map((s) => `${counts[s]} ${STATE[s].label.toLowerCase()}`);
        return (
          <div key={label} className="grid gap-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="text-[13px]">{label}</span><span className="text-[11.5px] text-muted">{parts.join(' · ')}</span></div>
            <StateBar counts={counts} />
          </div>
        );
      })}
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px]"><span className="mr-1">Relevant capability gaps</span>{v.summary.gap.length ? v.summary.gap.map((id) => <Pill key={id} tone="bad">{NODE[id].name}</Pill>) : <span className="text-[12.5px] text-muted">{v.complete ? 'None observed.' : 'Not assessed yet.'}</span>}</div>
    </div>
  );
}

function OverviewTab({ v }) {
  const { dispatch } = useStore();
  const a = v.applicant;
  const prop = Object.values(a.proposal);
  const count = (s) => prop.filter((p) => p.status === s).length;
  const uncertain = [
    ...v.claims.filter((c) => c.status === 'unverified').map((c) => `Unverified claim: “${c.text}”`),
    ...v.claims.filter((c) => c.status === 'uncertain').map((c) => `Claim remains uncertain: “${c.text}”`),
    ...v.summary.criticalOpen.map((id) => `${NODE[id].name} is critical and not assessed`),
    ...v.summary.conflicts.map((id) => `Conflicting answers on ${NODE[id].name}`),
  ];
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <div className="grid content-start gap-5">
        <Card>
          <CardHead title="Application intelligence" hint="Extracted from the application documents. Declared, not yet demonstrated." right={<DemoTag>Simulated extraction</DemoTag>} />
          <div className="p-4"><Intelligence a={a} claims={v.claims} /></div>
        </Card>
        <Card>
          <CardHead title="Expert reviewer routing" icon={Route} hint="Each unresolved issue goes to the expertise that can settle it, instead of a general review." />
          {v.routes.length ? (
            <div className="grid">
              {v.routes.map((r) => (
                <div key={r.issue} className="grid gap-1.5 border-b border-line px-4 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <div className="text-[13px]"><span className="text-muted">Unresolved issue:</span> <span className="font-medium">{r.issue}</span></div>
                    <div className="text-[12.5px] text-ink-2"><span className="text-muted">Suggested reviewer expertise:</span> {r.expertise}</div>
                  </div>
                  <Btn size="sm" disabled={v.app.reviewer === r.reviewer.id} onClick={() => dispatch({ type: 'ASSIGN', id: v.id, reviewer: r.reviewer.id })}>{v.app.reviewer === r.reviewer.id ? `Assigned: ${r.reviewer.name}` : `Assign ${r.reviewer.name}`}</Btn>
                </div>
              ))}
            </div>
          ) : <p className="p-4 text-[12.5px] text-muted">{v.complete ? 'No unresolved issue needs specialist routing.' : 'Routing suggestions appear once interview evidence exists.'}</p>}
        </Card>
      </div>
      <div className="grid content-start gap-5">
        <Card>
          <CardHead title="Two-layer assessment" hint="The applicant and the proposal are assessed separately. A strong applicant can submit a weak plan, and the reverse." />
          <div className="grid gap-5 p-4 lg:grid-cols-2">
            <div><div className="eyebrow mb-2.5">Applicant execution readiness</div><ReadinessBlock v={v} /></div>
            <div>
              <div className="eyebrow mb-2.5">Proposal quality</div>
              <div className="mb-2.5 flex flex-wrap gap-1.5">{['clear', 'concern', 'unresolved'].map((s) => <Pill key={s} tone={PROP_STATUS[s].tone} dot>{count(s)} {PROP_STATUS[s].label.toLowerCase()}</Pill>)}</div>
              <Bullets items={PROPOSAL_DIMENSIONS.filter(([k]) => a.proposal[k].status !== 'clear').slice(0, 4).map(([k, label]) => <span key={k}><b className="font-medium text-ink">{label}.</b> {a.proposal[k].note}</span>)} empty="No concern or open question recorded." />
              <button type="button" onClick={() => dispatch({ type: 'NAV', go: { tab: 'proposal' } })} className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-accent hover:underline">All nine dimensions <ArrowRight size={12} /></button>
            </div>
          </div>
        </Card>
        <Card data-track-summary>
          <CardHead title="Independent and assisted evidence" hint="Kept as separate records. Only the independent baseline sets node states." right={<button type="button" onClick={() => dispatch({ type: 'NAV', go: { tab: 'capability' } })} className="inline-flex items-center gap-1 text-[12.5px] font-medium text-accent hover:underline">Capability profile <ArrowRight size={12} /></button>} />
          <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            {[['baseline', 'Independent baseline'], ['assisted', 'Assisted exchanges'], ['after', 'Independent after guidance'], ['revisions', 'Approved revisions']].map(([k, label]) => (
              <div key={k} className="bg-surface px-4 py-3"><dt className="text-[11.5px] text-muted">{label}</dt><dd className="num mt-1 text-[20px] font-medium leading-none">{k === 'revisions' ? v.revisions.filter((x) => x.status === 'accepted').length : v.evidence.filter((e) => e.track === k).length}</dd></div>
            ))}
          </dl>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[12.5px] text-ink-2">
            <span>{v.cruxStates.filter((c) => c.open || c.status === 'verify').length} open decision {v.cruxStates.filter((c) => c.open || c.status === 'verify').length === 1 ? 'crux' : 'cruxes'} across {v.findings.length} compared {v.findings.length === 1 ? 'lens' : 'lenses'}. Lens findings are never combined into one score.</span>
            <button type="button" onClick={() => dispatch({ type: 'NAV', go: { tab: 'lenses' } })} className="inline-flex items-center gap-1 font-medium text-accent hover:underline">Lenses and cruxes <ArrowRight size={12} /></button>
          </div>
        </Card>
        <Card>
          <CardHead title="Summary for the reviewer" right={<Pill tone={PRIORITY[v.nextStep].tone} dot>{NEXT_STEPS[v.nextStep]}</Pill>} />
          <div className="grid gap-4 p-4 sm:grid-cols-2">
            <div><div className="eyebrow mb-1.5">Demonstrated strengths</div><Bullets tone="ok" items={v.memo.strengths.map((s) => s.text)} empty={v.complete ? 'None demonstrated.' : 'Nothing demonstrated yet: the interview has not run.'} /></div>
            <div><div className="eyebrow mb-1.5">Critical gaps</div><Bullets tone="bad" items={v.summary.criticalGaps.map((id) => NODE[id].name)} empty={v.complete ? 'No critical gap observed.' : 'Not assessed yet.'} /></div>
            <div><div className="eyebrow mb-1.5">Unresolved uncertainties</div><Bullets tone="warn" items={uncertain.slice(0, 5)} empty="None." /></div>
            <div><div className="eyebrow mb-1.5">Recommended next steps</div><Bullets items={v.complete ? v.memo.mitigations.slice(0, 3) : ['Run the research interview to turn declared claims into evidence.']} /></div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function GraphTab({ v }) {
  const { state, dispatch } = useStore();
  const [busy, setBusy] = useState(false);
  if (!v.app.graphReady) {
    return (
      <Card className="mx-auto grid max-w-[640px] gap-4 p-6">
        <div>
          <h2 className="text-[16px] font-semibold">Generate the proposal-specific competency graph</h2>
          <p className="mt-1.5 text-[13px] text-ink-2">The graph lists the capabilities this proposal needs and how they depend on each other. It is built from the funder’s requirements and the applicant’s project description, so two proposals to the same call get different graphs.</p>
        </div>
        {busy ? <StepLoader steps={['Reading funder criteria and mandatory competencies', 'Extracting the capabilities the proposal requires', 'Linking prerequisite concepts', 'Marking relevance to this proposal']} onDone={() => dispatch({ type: 'GEN_GRAPH', id: v.id })} />
          : <div><Btn variant="primary" icon={Network} onClick={() => setBusy(true)} data-testid="gen-graph">Generate proposal-specific graph</Btn></div>}
      </Card>
    );
  }
  return (
    <div className="grid gap-3">
      {!v.evidence.length && <p className="rounded-md border border-dashed border-line-strong px-3 py-2 text-[12.5px] text-ink-2">Every node is grey: the application declares competencies, but nothing has been assessed. The graph fills in as the applicant answers interview questions.</p>}
      <CompetencyGraph key={v.id} v={v} audience="evaluator" initialNode={state.focusNode} onOpenEvidence={(id) => dispatch({ type: 'NAV', go: { tab: 'evidence', focusEvidence: id } })} />
    </div>
  );
}

function ProposalTab({ v }) {
  const { dispatch } = useStore();
  return (
    <div className="grid gap-5">
    <ProposalEvolution v={v} onEvidence={(id) => dispatch({ type: 'NAV', go: { tab: 'evidence', focusEvidence: id } })} />
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Card>
        <CardHead title="Assessment of the original submission" hint="Evidence and open questions about the plan as submitted, independent of who would carry it out." right={<DemoTag>Simulated analysis</DemoTag>} />
        <div className="grid">
          {PROPOSAL_DIMENSIONS.map(([key, label]) => {
            const p = v.applicant.proposal[key];
            return (
              <div key={key} className="grid gap-1.5 border-b border-line px-4 py-3 last:border-0 sm:grid-cols-[200px_minmax(0,1fr)_auto] sm:items-start sm:gap-4">
                <div className="text-[13px] font-medium">{label}</div>
                <div className="min-w-0 text-[13px] text-ink-2">{p.note}
                  {p.node && <button type="button" onClick={() => dispatch({ type: 'NAV', go: { tab: 'graph', focusNode: p.node } })} className="ml-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline">Related: {NODE[p.node].name} ({STATE[v.nodes[p.node].state].label.toLowerCase()})</button>}
                </div>
                <Pill tone={PROP_STATUS[p.status].tone} dot>{PROP_STATUS[p.status].label}</Pill>
              </div>
            );
          })}
        </div>
      </Card>
      <Card className="content-start self-start">
        <CardHead title="Applicant execution readiness" hint="Shown beside the proposal so the two are not merged." />
        <div className="p-4"><ReadinessBlock v={v} /></div>
      </Card>
    </div>
    </div>
  );
}

function ProfileSwitch() {
  const { state, dispatch } = useStore();
  return <Seg label="Demo profile" size="sm" value={state.sel} onChange={(id) => dispatch({ type: 'NAV', go: { sel: id, focusNode: null, focusEvidence: null } })} options={APPLICANTS.map((a) => ({ value: a.id, label: `${a.id} · ${a.name.replace('Dr. ', '')}`, title: a.archetype }))} />;
}

export function ApplicantPage() {
  const { state, dispatch } = useStore();
  const v = useView(state.sel, 'evaluator');
  const a = v.applicant;
  const tab = state.tab;
  return (
    <div className="grid gap-5" data-applicant-page={a.id}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => dispatch({ type: 'NAV', go: { page: 'applications' } })} className="inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-ink"><ArrowLeft size={13} />Applications</button>
        <ProfileSwitch />
      </div>
      <header className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2"><Pill tone="plain" className="border-dashed !whitespace-normal !text-muted">Demo profile {a.id} · {a.archetype}</Pill><Pill tone={STATUS[v.status].tone} dot>Interview: {STATUS[v.status].label.toLowerCase()}{v.status !== 'awaiting' ? ` (${v.answered}/${v.total})` : ''}</Pill></div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[22px] font-semibold leading-tight">{a.name}</h1>
            <p className="mt-1 max-w-[72ch] text-[13.5px] text-ink-2">{a.project}</p>
          </div>
          <dl className="flex flex-wrap gap-x-6 gap-y-2">
            <Field label="Funding requested"><span className="num">{a.funding}</span></Field>
            <Field label="Project duration">{a.duration}</Field>
            <Field label="Reviewer"><Select id="page-reviewer" label="Assigned reviewer" value={v.app.reviewer || ''} onChange={(val) => dispatch({ type: 'ASSIGN', id: v.id, reviewer: val || null })} options={reviewerOptions} /></Field>
          </dl>
        </div>
      </header>
      <Tabs value={tab} onChange={(t) => dispatch({ type: 'NAV', go: { tab: t, focusNode: null, focusEvidence: null } })} tabs={[
        { value: 'overview', label: 'Overview' }, { value: 'graph', label: 'Competency Graph' }, { value: 'evidence', label: 'Interview Evidence', count: v.evidence.length },
        { value: 'capability', label: 'Capability Profile' }, { value: 'claims', label: 'Claim Verification', count: v.claims.length }, { value: 'proposal', label: 'Proposal & Revisions', count: v.revisions.filter((x) => x.status === 'accepted').length || undefined },
        { value: 'lenses', label: 'Lenses & Cruxes' }, { value: 'memo', label: 'Evaluation Memo' },
      ]} />
      {tab === 'overview' && <OverviewTab v={v} />}
      {tab === 'graph' && <GraphTab v={v} />}
      {tab === 'evidence' && <EvidenceTab v={v} />}
      {tab === 'claims' && (
        <Card>
          <CardHead title="Claim registry" hint="Each claim in the application, the competencies it implies, and what the interview showed. Expand a claim for its source and evidence." right={<div className="flex flex-wrap gap-1.5">{Object.entries(CLAIM_STATUS).map(([k, s]) => { const c = v.claims.filter((x) => x.status === k).length; return c ? <Pill key={k} tone={s.tone} dot>{c} {s.label.toLowerCase()}</Pill> : null; })}</div>} />
          <ClaimRegistry v={v} onEvidence={(id) => dispatch({ type: 'NAV', go: { tab: 'evidence', focusEvidence: id } })} onNode={(id) => dispatch({ type: 'NAV', go: { tab: 'graph', focusNode: id } })} />
        </Card>
      )}
      {tab === 'capability' && <CapabilityTab v={v} onEvidence={(id) => dispatch({ type: 'NAV', go: { tab: 'evidence', focusEvidence: id } })} />}
      {tab === 'lenses' && <LensesTab key={v.id} v={v} onEvidence={(id) => dispatch({ type: 'NAV', go: { tab: 'evidence', focusEvidence: id } })} />}
      {tab === 'proposal' && <ProposalTab v={v} />}
      {tab === 'memo' && <div className="grid gap-4"><MemoActions v={v} /><MemoSheet v={v} onNode={(id) => dispatch({ type: 'NAV', go: { tab: 'graph', focusNode: id } })} /></div>}
    </div>
  );
}

export function Explorer() {
  const { state } = useStore();
  const v = useView(state.sel, 'evaluator');
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Competency Explorer" title="Proposal-specific competency graph" sub="Switch between what a proposal requires, what its applicant has shown, and the two overlaid. The model is illustrative: a domain map for this funding call, not a universal prerequisite structure." right={<ProfileSwitch />} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-ink-2"><span className="font-medium text-ink">{v.applicant.name}</span><span>{v.applicant.project}</span><span className="num">{v.summary.assessed}/{v.summary.total} relevant competencies with direct evidence</span></div>
      <CompetencyGraph key={v.id} v={v} audience="evaluator" height={600} />
    </div>
  );
}

export function Reports() {
  const { state, dispatch } = useStore();
  const views = useAllViews();
  const v = views.find((x) => x.id === state.sel) || views[0];
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Evaluation reports" title="One-page evaluator memos" sub="Each memo is generated from the evidence state and updates when evidence, overrides or claim statuses change." right={<DemoTag />} />
      <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
        <Card className="content-start self-start">
          {views.map((x) => (
            <button key={x.id} type="button" onClick={() => dispatch({ type: 'NAV', go: { sel: x.id } })} aria-current={x.id === v.id} className={cx('grid w-full gap-1 border-b border-line px-4 py-3 text-left last:border-0', x.id === v.id ? 'bg-surface-2' : 'hover:bg-surface-2/60')}>
              <span className="text-[13px] font-medium">{x.applicant.name}</span>
              <span className="line-clamp-2 text-[12px] text-muted">{x.applicant.project}</span>
              <span><Pill tone={PRIORITY[x.nextStep].tone} dot>{NEXT_STEPS[x.nextStep]}</Pill></span>
            </button>
          ))}
        </Card>
        <div className="grid min-w-0 content-start gap-4"><MemoActions v={v} /><MemoSheet v={v} onNode={(id) => dispatch({ type: 'NAV', go: { page: 'applicant', sel: v.id, tab: 'graph', focusNode: id } })} /></div>
      </div>
    </div>
  );
}

const APPROACH_FILL = ['var(--idle)', 'var(--muted)', 'var(--ink-2)', 'var(--accent)'];

export function Impact() {
  const [n, setN] = useState(200);
  const [manual, setManual] = useState(3);
  const [assisted, setAssisted] = useState(1.2);
  const manualH = n * manual; const assistedH = n * assisted; const saved = manualH - assistedH;
  const throughput = assisted > 0 ? manual / assisted : 0;
  const Num = ({ id, label, value, set, step, min, max, unit }) => (
    <label htmlFor={id} className="grid gap-1 text-[12.5px] text-ink-2">{label}
      <span className="flex items-center gap-2">
        <input id={id} type="number" inputMode="decimal" min={min} max={max} step={step} value={value} onChange={(e) => set(Math.max(min, Math.min(max, Number(e.target.value) || 0)))} className="num h-8 w-24 rounded-md border border-line-strong bg-surface px-2 text-[13px]" />
        <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="min-w-0 flex-1" />
        <span className="w-10 text-[12px] text-muted">{unit}</span>
      </span>
    </label>
  );
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Evaluation impact" title="What would have to be validated" sub="Nothing on this page has been measured. The first table lists what a validation study would compare. The charts further down are illustrative assumptions for the demonstration, labelled as such." right={<Pill tone="warn" dot>No empirical results</Pill>} />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px] text-ink-2">
        {APPROACHES.map((a, i) => <span key={a} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: APPROACH_FILL[i] }} />{i + 1}. {a}{i === 3 ? ' (this prototype)' : ''}</span>)}
      </div>
      <Card data-validation>
        <CardHead title="Validation framework" hint="Four approaches, eight things to measure. Every cell is empty until a study is run." right={<span className="flex flex-wrap gap-1.5"><Pill tone="plain" dot>Not yet measured</Pill><Pill tone="accent">Proposed validation study</Pill></span>} />
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-[12.5px]">
            <thead><tr className="text-[11px] uppercase tracking-wider text-muted"><th className="border-b border-line px-4 py-2 font-semibold">Measure</th>{APPROACHES.map((a, i) => <th key={a} className="border-b border-line px-3 py-2 font-semibold normal-case tracking-normal" title={a}><span className="mr-1.5 inline-block h-2 w-2 rounded-[2px]" style={{ background: APPROACH_FILL[i] }} />{i + 1}. {a}</th>)}</tr></thead>
            <tbody>
              {VALIDATION.map((m) => (
                <tr key={m.key} className="border-b border-line align-top last:border-0" data-measure={m.key}>
                  <th scope="row" className="max-w-[320px] px-4 py-2.5 font-normal"><div className="font-medium text-ink">{m.label}</div><div className="mt-0.5 text-[12px] text-ink-2"><Pill tone="accent" className="mr-1.5">Proposed validation study</Pill>{m.study}</div></th>
                  {APPROACHES.map((a, i) => <td key={a} className="px-3 py-2.5 text-muted" data-cell="unmeasured">{m.only && !m.only.includes(i) ? 'Not applicable' : 'Not yet measured'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-2 border-t border-line px-4 py-3 text-[12.5px] text-ink-2">
          <p><b className="font-medium text-ink">Predicting past funding decisions is not predicting research success.</b> A lens that matched every historical decision would only show agreement with earlier reviewers, including their mistakes. Whether funded work turns out well needs a separate, longer study: milestone completion, the quality of outputs, independent expert assessment of deliverables, reproducibility, and whether each project met its own stated objectives.</p>
          <p className="text-[12px] text-muted">The lenses in this prototype were written by hand and were not fitted to any decision data, so there is no fidelity figure to report.</p>
        </div>
      </Card>
      <Card data-checklist>
        <CardHead title="Validation checklist" hint="What should be done before any claim about accuracy or fairness." right={<Pill tone="plain" dot>0 of {CHECKLIST.length} done</Pill>} />
        <ul className="grid gap-px bg-line sm:grid-cols-2">
          {CHECKLIST.map(([title, text]) => (
            <li key={title} className="flex gap-2.5 bg-surface px-4 py-3 text-[12.5px]"><span className="mt-[3px] h-3 w-3 shrink-0 rounded-[3px] border border-line-strong" aria-hidden="true" /><span><b className="font-medium text-ink">{title}.</b> <span className="text-ink-2">{text}</span> <span className="text-muted">Not started.</span></span></li>
          ))}
        </ul>
      </Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Illustrative assumptions</h2>
        <Pill tone="warn" dot>Simulated demonstration · not measurements</Pill>
      </div>
      <p className="-mt-3 max-w-[90ch] text-[12.5px] text-ink-2">The six charts show the kind of difference each approach is designed to make. The numbers were chosen by hand to illustrate the idea. No study has been run, and they must not be quoted as results.</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {IMPACT.map((m) => {
          const data = m.values.map((val, i) => ({ name: `${i + 1}`, val }));
          return (
            <Card key={m.metric} className="p-4" data-illustrative>
              <div className="flex items-start justify-between gap-2"><h3 className="text-[13px] font-semibold leading-snug">{m.metric}</h3><span className="shrink-0 text-[11.5px] text-muted">{m.unit}{m.lowerIsBetter ? ' · lower is better' : ''}</span></div>
              <div className="mt-2 h-[150px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data} margin={{ top: 18, right: 4, bottom: 0, left: -22 }} barCategoryGap="28%">
                    <CartesianGrid vertical={false} stroke="var(--line)" />
                    <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: 'var(--line-strong)' }} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} domain={[0, 'auto']} />
                    <Bar dataKey="val" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                      {data.map((d, i) => <Cell key={d.name} fill={APPROACH_FILL[i]} />)}
                      <LabelList dataKey="val" position="top" fill="var(--ink)" fontSize={11.5} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 text-[11px] text-muted">Illustrative assumption, not a measurement.</p>
            </Card>
          );
        })}
      </div>
      <Card>
        <CardHead title="Reviewer workload calculator" hint="Put in your own numbers. The calculation is plain arithmetic on your inputs." />
        <div className="grid gap-5 p-4 lg:grid-cols-2">
          <div className="grid content-start gap-4">
            <Num id="calc-n" label="Number of applicants" value={n} set={setN} step={10} min={10} max={2000} unit="" />
            <Num id="calc-manual" label="Current review time per applicant" value={manual} set={setManual} step={0.25} min={0.25} max={12} unit="hours" />
            <Num id="calc-assisted" label="Estimated assisted review time per applicant" value={assisted} set={setAssisted} step={0.25} min={0.25} max={12} unit="hours" />
          </div>
          <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-line">
            {[['Total manual reviewer hours', manualH.toFixed(0)], ['Estimated assisted reviewer hours', assistedH.toFixed(0)], ['Potential reviewer hours saved', saved.toFixed(0)], ['Potential throughput improvement', `${throughput.toFixed(1)}×`]].map(([k, val]) => (
              <div key={k} className="-mb-px -mr-px border-b border-r border-line px-4 py-3.5"><dt className="text-[12px] text-muted">{k}</dt><dd className="num mt-1 text-[24px] font-medium leading-none" data-calc={k}>{val}</dd></div>
            ))}
            <p className="col-span-2 px-4 py-2.5 text-[11.5px] text-muted">Assisted time is your estimate. Applicant time spent in the interview is not counted here.</p>
          </dl>
        </div>
      </Card>
    </div>
  );
}

export { PRIORITY, STATUS, PROP_STATUS, AREAS };
