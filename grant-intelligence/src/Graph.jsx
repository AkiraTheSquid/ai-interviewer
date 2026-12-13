// Proposal-specific competency graph: interactive view (React Flow), node detail panel, and a small static SVG version.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, ReactFlowProvider, Background, Controls, Handle, Position, MarkerType, useReactFlow } from '@xyflow/react';
import { ExternalLink, Maximize2, Search, X } from 'lucide-react';
import { NODES, NODE, EDGES, LEVELS, OPPORTUNITY, QUESTIONS, RESOURCES } from './data.js';
import { ASSIST, ETYPE, EXAMPLE_TASKS, TRACK } from './lenses.js';
import { PREREQS, DEPENDENTS, STATE, STATE_ORDER, STRENGTH_LABEL, QUALITY_LABEL, QUALITY_STATE, ancestors, descendants, isFrontierEdge, questionText } from './engine.js';
import { Btn, Pill, Seg, StatePill, Strength, cx, DOT } from './ui.jsx';

const REL_LABEL = { critical: 'Critical to this proposal', supporting: 'Supporting', peripheral: 'Peripheral' };
const GX = 0.92; // horizontal spacing of the level columns
const gpos = (id) => ({ x: NODE[id].pos.x * GX, y: NODE[id].pos.y });
const TONE_VAR = { ok: 'var(--ok)', warn: 'var(--warn)', bad: 'var(--bad)', idle: 'var(--idle)' };

function CompNode({ data }) {
  const { n, r, rel, mode, dim, selected, frontier, flash } = data;
  const tone = mode === 'target' ? `target-${rel}` : STATE[r.state].tone;
  const support = mode !== 'target' && r.state === 'unassessed' && r.support.length > 0 && !r.probe.length;
  return (
    <div className="cnode" data-tone={tone} data-dim={dim ? 1 : 0} data-selected={selected ? 1 : 0} data-frontier={frontier ? 1 : 0} data-support={support ? 1 : 0} data-flash={flash ? 1 : 0} data-node={n.id} data-state={mode === 'target' ? 'target' : r.state}>
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />
      {mode !== 'applicant' && rel === 'critical' && <span className="crit">Critical</span>}
      <div className="nm">{n.name}</div>
      <div className="meta">
        {mode === 'target' ? <span>{REL_LABEL[rel].split(' ')[0]} · Level {n.level}</span> : (
          <>
            <span>{r.override ? 'Reviewer override' : support ? 'Indirect support' : STATE[r.state].label}</span>
            <Strength level={r.strength} label={false} />
            <Pips cover={r.cover} />
          </>
        )}
      </div>
    </div>
  );
}
// Three small marks: conceptual, application and transfer evidence. A hollow mark is transfer shown only after guidance.
const PIPS = [['concept', 'C', 'Conceptual'], ['application', 'A', 'Application'], ['transfer', 'T', 'Transfer']];
export function Pips({ cover, labels }) {
  return (
    <span className="pips" data-pips={PIPS.map(([k]) => (cover[k] ? 1 : 0)).join('')} role="img" aria-label={`Evidence coverage. ${PIPS.map(([k, , name]) => `${name}: ${cover[k] ? STATE[cover[k]].label.toLowerCase() : 'none'}${k === 'transfer' && cover.transferAfter ? ' (after guidance only)' : ''}`).join('. ')}.`}>
      {PIPS.map(([k, letter, name]) => (
        <span key={k} className="pip" data-on={cover[k] ? 1 : 0} data-after={k === 'transfer' && cover.transferAfter ? 1 : 0} style={cover[k] ? { '--pip': TONE_VAR[STATE[cover[k]].tone] } : undefined} title={`${name}: ${cover[k] ? STATE[cover[k]].label : 'no evidence'}${k === 'transfer' && cover.transferAfter ? ' (after guidance only)' : ''}`}>{labels ? name : letter}</span>
      ))}
    </span>
  );
}
const nodeTypes = { comp: CompNode };

export function Legend({ mode = 'overlay', compact }) {
  return (
    <div className={cx('flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-ink-2', compact && 'gap-x-3')}>
      {mode !== 'target' && STATE_ORDER.map((s) => <span key={s} className="inline-flex items-center gap-1.5"><span className={cx('h-2 w-2 rounded-full', DOT[STATE[s].tone])} />{STATE[s].long}</span>)}
      {mode !== 'target' && <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-3.5 rounded-[3px] border border-dashed border-ok" />Indirect support only (not assessed)</span>}
      {mode !== 'target' && <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-3.5 rounded-[3px] border-2 border-ink" />Execution Readiness Frontier</span>}
      {mode !== 'applicant' && <span className="inline-flex items-center gap-1.5"><span className="rounded-[3px] bg-ink px-1 text-[9px] font-semibold uppercase leading-[14px] tracking-wide text-bg">Critical</span>to this proposal</span>}
      {mode === 'target' && <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-3.5 rounded-[3px] border border-dashed border-line-strong" />Peripheral</span>}
      <span className="inline-flex items-center gap-1.5"><Strength level="moderate" label={false} />Evidence strength (separate from state)</span>
      {mode !== 'target' && <span className="inline-flex items-center gap-1.5"><span className="pips"><span className="pip" data-on="1" style={{ '--pip': 'var(--ink-2)' }}>C</span><span className="pip" data-on="1" style={{ '--pip': 'var(--ink-2)' }}>A</span><span className="pip" data-on="1" data-after="1" style={{ '--pip': 'var(--ink-2)' }}>T</span></span>Conceptual, application, transfer evidence (hollow: after guidance only). Colour is the independent baseline.</span>}
    </div>
  );
}

function FrontierPanel({ v, onSelect }) {
  const { summary, relevance, nodes } = v;
  const next = summary.frontier.filter((id) => relevance[id] !== 'peripheral');
  const List = ({ title, ids, tone, empty }) => (
    <div>
      <div className="eyebrow mb-1.5">{title}</div>
      {ids.length ? (
        <div className="grid gap-1">
          {ids.map((id) => (
            <button key={id} type="button" onClick={() => onSelect(id)} className="flex items-center justify-between gap-2 rounded-md border border-line px-2 py-1.5 text-left text-[12.5px] hover:bg-surface-2">
              <span className="flex min-w-0 items-center gap-2"><span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', DOT[tone || STATE[nodes[id].state].tone])} /><span className="truncate">{NODE[id].name}</span></span>
              <Strength level={nodes[id].strength} label={false} />
            </button>
          ))}
        </div>
      ) : <p className="text-[12.5px] text-muted">{empty}</p>}
    </div>
  );
  return (
    <div className="grid gap-x-6 gap-y-4 p-4 md:grid-cols-2 xl:grid-cols-[300px_repeat(3,minmax(0,1fr))]" data-frontier-panel>
      <div className="grid content-start gap-3">
        <div>
          <h3 className="text-[14px] font-semibold">Execution Readiness Frontier</h3>
          <p className="mt-1 text-[12.5px] text-ink-2">The boundary between what the applicant has shown and what still needs assessment or development. Read this summary instead of the whole graph.</p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[[summary.criticalDemonstrated, `of ${summary.criticalTotal} critical shown`], [summary.criticalGaps.length, 'critical gaps'], [summary.criticalOpen.length, 'critical not assessed']].map(([n, l]) => (
            <div key={l} className="rounded-md border border-line px-1 py-2"><div className="num text-[18px] font-medium leading-none">{n}</div><div className="mt-1 text-[10.5px] leading-tight text-muted">{l}</div></div>
          ))}
        </div>
      </div>
      <List title="Critical capability gaps" ids={summary.criticalGaps} tone="bad" empty="No critical gap observed so far." />
      <List title="On the frontier: assess or develop next" ids={next} empty={summary.demonstrated.length ? 'Nothing adjacent to demonstrated competencies remains open.' : 'The frontier appears once the first competency is demonstrated.'} />
      <List title="Critical, not yet assessed" ids={summary.criticalOpen.filter((id) => !next.includes(id))} empty="Every critical competency has direct evidence or sits on the frontier." />
    </div>
  );
}

export function NodePanel({ v, id, audience = 'evaluator', showRubric = true, onSelect, onClose, onOpenEvidence }) {
  const n = NODE[id]; const r = v.nodes[id]; const rel = v.relevance[id];
  const related = QUESTIONS.filter((q) => (q.node === id || q.secondary.includes(id)) && (!q.only || q.only.includes(v.id)));
  const askedIds = new Set(v.evidence.map((e) => e.qid));
  const unasked = related.filter((q) => !askedIds.has(q.id));
  const touching = v.evidence.filter((e) => e.node !== id && e.secondary.includes(id) && e.track === 'baseline');
  const base = r.direct.filter((e) => e.track === 'baseline');
  const evaluator = audience === 'evaluator';
  const requirements = [
    ...(v.relevance[id] === 'critical' && OPPORTUNITY.mandatory.includes(id) ? ['Mandatory competency for this funding call.'] : []),
    ...OPPORTUNITY.criteria.filter((c) => c.nodes.includes(id)).map((c) => `Funder criterion: ${c.label}.`),
    ...v.lens.weights.filter((w) => w.nodes.includes(id) && w.weight > 0).map((w) => `${v.lens.short} lens: ${w.label}.`),
    ...v.applicant.claims.filter((c) => c.nodes.includes(id)).map((c) => `Application claim ${c.id}: ${c.text}`),
  ];
  const uncertainty = !base.length ? (r.probe.length ? 'High: not assessed directly, and a weak answer on a dependent concept raised doubt.' : r.support.length ? 'High: indirect support only.' : 'High: no evidence.')
    : r.conflict ? 'High: answers of the same kind disagree.' : r.mixed ? 'Moderate: results differ by kind of evidence.'
      : `${r.strength === 'high' ? 'Lower' : 'Moderate'}: ${base.length} independent ${base.length === 1 ? 'record' : 'records'}${!r.cover.transfer || r.cover.transferAfter ? ', none of them a baseline transfer task' : ''}.`;
  const Rec = ({ ev, note }) => (
    <div className="rounded-md border border-line p-2.5" data-node-evidence={ev.track}>
      <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted">
        <span>{ETYPE[ev.etype].label}</span>
        {evaluator && ev.track !== 'assisted' && <Pill tone={STATE[QUALITY_STATE[ev.quality]].tone}>{QUALITY_LABEL[ev.quality]} answer</Pill>}
        {ev.assist > 0 && <Pill tone="accent">Help L{ev.assist}: {ASSIST[ev.assist].label}</Pill>}
        {note && <span>· {note}</span>}
      </div>
      <p className="text-[12.5px] text-ink">{ev.text}</p>
      <blockquote className="mt-1.5 border-l-2 border-line-strong pl-2.5 text-[12.5px] text-ink-2">“{ev.excerpt}”</blockquote>
      {onOpenEvidence && <button type="button" onClick={() => onOpenEvidence(ev.id)} className="mt-1.5 text-[12px] font-medium text-accent hover:underline">Open evidence record</button>}
    </div>
  );
  const Track = ({ k, list, empty }) => (
    <div data-track={k}>
      <div className="mb-1 flex flex-wrap items-baseline gap-x-2 text-[12.5px]"><b className="font-medium text-ink">{TRACK[k].label}</b><span className="text-[11.5px] text-muted">{TRACK[k].hint}</span></div>
      {list.length ? <div className="grid gap-2">{list.map((ev) => <Rec key={ev.id} ev={ev} />)}</div> : <p className="text-[12.5px] text-muted">{empty}</p>}
    </div>
  );
  const Chips = ({ ids }) => (ids.length ? (
    <div className="flex flex-wrap gap-1.5">
      {ids.map((p) => (
        <button key={p} type="button" onClick={() => onSelect(p)} className="inline-flex items-center gap-1.5 rounded-[5px] border border-line px-1.5 py-0.5 text-[12px] hover:bg-surface-2">
          <span className={cx('h-1.5 w-1.5 rounded-full', DOT[STATE[v.nodes[p].state].tone])} />{NODE[p].name}
        </button>
      ))}
    </div>
  ) : <span className="text-[12.5px] text-muted">None in this graph.</span>);
  const Sec = ({ title, children }) => <div><div className="eyebrow mb-1.5">{title}</div>{children}</div>;
  return (
    <div className="grid gap-4 p-4" data-panel-node={id}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11.5px] text-muted">Level {n.level} · {LEVELS[n.level]}</div>
          <h3 className="mt-0.5 text-[16px] font-semibold leading-tight">{n.name}</h3>
        </div>
        {onClose && <button type="button" onClick={onClose} aria-label="Close concept panel" className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"><X size={15} /></button>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatePill state={r.state} long />
        <Strength level={r.strength} />
        <Pill tone={rel === 'critical' ? 'ink' : 'plain'}>{REL_LABEL[rel]}</Pill>
      </div>
      {r.override && <p className="rounded-md border border-line bg-surface-2 px-2.5 py-2 text-[12.5px] text-ink-2">Reviewer override by {r.override.by}. System assessment was “{STATE[r.machineState].label}”. Reason: {r.override.reason || 'none given'}.</p>}
      {r.conflict && <p className="rounded-md border border-warn/40 bg-warn-soft px-2.5 py-2 text-[12.5px] text-warn">Conflicting evidence: answers of the same kind on this concept were of different quality. Treated as developing until a human reviews it.</p>}
      {r.mixed && <p className="rounded-md border border-line bg-surface-2 px-2.5 py-2 text-[12.5px] text-ink-2">Results differ by kind of evidence (for example, the idea explained but not applied). Reported as developing.</p>}
      {evaluator && r.reState && <p className="rounded-md border border-line bg-surface-2 px-2.5 py-2 text-[12.5px] text-ink-2">The applicant shared a reassessment after study: <b className="font-medium text-ink">{STATE[r.reState].label}</b>. It is recorded separately and does not change the baseline state above.</p>}
      {r.state === 'unassessed' && r.support.length > 0 && <p className="text-[12.5px] text-ink-2">Indirect support only: a strong answer on {NODE[r.support[0].node].name} depends on this concept. That raises evidence strength to Low. It does not mark the concept as demonstrated.</p>}
      {r.probe.length > 0 && !r.direct.length && <p className="text-[12.5px] text-ink-2">Uncertainty raised: a weak answer on {NODE[r.probe[0].node].name} depends on this concept.</p>}
      <Sec title="Description"><p className="text-[13px] text-ink-2">{n.desc}</p></Sec>
      <Sec title="Why it matters for this proposal"><p className="text-[13px] text-ink-2">{n.why}</p></Sec>
      <Sec title="Required understanding"><p className="text-[13px] text-ink-2">{n.req}</p></Sec>
      <Sec title="Prerequisite concepts"><Chips ids={PREREQS[id]} /></Sec>
      <Sec title="Concepts that depend on this"><Chips ids={DEPENDENTS[id]} /></Sec>
      <Sec title="Evidence by kind">
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-2"><Pips cover={r.cover} labels /><span className="text-[11.5px] text-muted">Simulated transcripts.</span></div>
          <Track k="baseline" list={base} empty="No independent evidence on this concept yet." />
          {touching.length > 0 && <div className="grid gap-2">{touching.map((ev) => <Rec key={ev.id} ev={ev} note={`asked about ${NODE[ev.node].name}, touches this concept`} />)}</div>}
          <Track k="assisted" list={r.assisted} empty="Not covered in the guided phase." />
          <Track k="after" list={r.after} empty="No independent task on this concept after guidance." />
          <Track k="reassessment" list={r.re} empty={evaluator ? 'None shared by the applicant.' : 'None yet. Use the learning roadmap to take one.'} />
          {(r.assisted.length > 0 || r.after.length > 0 || (evaluator && r.re.length > 0)) && <p className="rounded-md border border-dashed border-line-strong px-2.5 py-2 text-[12px] text-muted">The state and colour of this node come from the independent baseline only. Assisted work, the task after guidance{evaluator ? ' and reassessment after study' : ''} are shown here and never change {evaluator ? 'it' : 'the baseline reviewers see'}.</p>}
        </div>
      </Sec>
      <Sec title="Current uncertainty"><p className="text-[13px] text-ink-2">{uncertainty}</p></Sec>
      <Sec title="Relevant proposal requirements">{requirements.length ? <ul className="grid gap-1 text-[12.5px] text-ink-2">{requirements.map((t) => <li key={t} className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-line-strong" />{t}</li>)}</ul> : <p className="text-[12.5px] text-muted">No funder criterion or application claim rests on this concept directly.</p>}</Sec>
      {EXAMPLE_TASKS[id] && (
        <Sec title="The same concept, four kinds of evidence">
          <div className="grid gap-1.5">{EXAMPLE_TASKS[id].map(([k, t]) => <div key={k} className="rounded-md bg-surface-2 px-2.5 py-2 text-[12.5px]"><b className="font-medium">{ETYPE[k].label}.</b> <span className="text-ink-2">{t}</span></div>)}</div>
          <p className="mt-1.5 text-[11.5px] text-muted">Illustration. Knowing the definition, explaining it, applying it nearby and applying it far away are recorded as different evidence.</p>
        </Sec>
      )}
      <Sec title="Further questions in the bank">
        {unasked.length === 0 && <p className="text-[12.5px] text-muted">{related.length ? 'Every bank question on this concept has been asked.' : 'No question in the demo bank targets this concept directly. It can only gain indirect support.'}</p>}
        <div className="grid gap-2">
          {evaluator ? unasked.map((q) => (
            <div key={q.id} className="rounded-md border border-dashed border-line p-2.5">
              <div className="mb-1 text-[11.5px] text-muted">{q.category} · {ETYPE[q.etype].label} · not asked</div>
              <p className="text-[12.5px] text-ink-2">{questionText(q, v.applicant)}</p>
            </div>
          )) : unasked.length > 0 && <p className="text-[12px] text-muted">{unasked.length} further {unasked.length === 1 ? 'question' : 'questions'} in the bank {unasked.length === 1 ? 'is' : 'are'} not shown before being asked.</p>}
        </div>
      </Sec>
      {showRubric ? (
        <Sec title="Technical rubric">
          <div className="grid gap-1.5 text-[12.5px]">
            <div className="flex gap-2"><span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-ok" /><span><b className="font-medium">Demonstrated.</b> {n.req}</span></div>
            <div className="flex gap-2"><span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-warn" /><span><b className="font-medium">Developing.</b> Describes the idea but does not apply it to this proposal.</span></div>
            <div className="flex gap-2"><span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-bad" /><span><b className="font-medium">Gap.</b> Cannot explain it, or applies it incorrectly.</span></div>
            {base.map((ev) => <div key={ev.id} className="mt-1 rounded-md bg-surface-2 px-2.5 py-2 text-ink-2"><b className="font-medium text-ink">For the question asked ({ETYPE[ev.etype].label.toLowerCase()}):</b> {ev.look}</div>)}
          </div>
        </Sec>
      ) : <p className="rounded-md border border-dashed border-line px-2.5 py-2 text-[12px] text-muted">The technical rubric is hidden while the interview is in progress, so it cannot shape later answers.</p>}
      <Sec title="Recommended learning resources">
        <div className="grid gap-1.5">
          {n.res.map((k) => {
            const res = RESOURCES[k];
            return res.url ? (
              <a key={k} href={res.url} target="_blank" rel="noreferrer" className="flex items-start gap-1.5 text-[12.5px] text-accent hover:underline"><ExternalLink size={12} className="mt-[3px] shrink-0" />{res.title}</a>
            ) : <div key={k} className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-2">{res.title}<Pill tone="plain" className="border-dashed !text-muted">Placeholder resource</Pill></div>;
          })}
        </div>
      </Sec>
    </div>
  );
}

function GraphInner({ v, audience = 'evaluator', defaultMode = 'overlay', modes = ['target', 'applicant', 'overlay'], showRubric = true, height = 560, initialNode = null, onOpenEvidence, lockNote }) {
  const [mode, setMode] = useState(defaultMode);
  const [selected, setSelected] = useState(initialNode);
  const [query, setQuery] = useState('');
  const [states, setStates] = useState(STATE_ORDER);
  const [relFilter, setRelFilter] = useState('all');
  const [frontierOn, setFrontierOn] = useState(true);
  const [flash, setFlash] = useState([]);
  const rf = useReactFlow();
  const prev = useRef(null);

  useEffect(() => { if (initialNode) setSelected(initialNode); }, [initialNode]);
  // Flash nodes whose state changed since the last render of this graph.
  useEffect(() => {
    const now = Object.fromEntries(NODES.map((n) => [n.id, v.nodes[n.id].state]));
    if (prev.current && prev.current.id === v.id) {
      const changed = NODES.filter((n) => prev.current.states[n.id] !== now[n.id]).map((n) => n.id);
      if (changed.length) { setFlash(changed); const t = setTimeout(() => setFlash([]), 1200); prev.current = { id: v.id, states: now }; return () => clearTimeout(t); }
    }
    prev.current = { id: v.id, states: now };
    return undefined;
  }, [v.nodes, v.id]);

  const q = query.trim().toLowerCase();
  const matchIds = useMemo(() => (q ? NODES.filter((n) => n.name.toLowerCase().includes(q)).map((n) => n.id) : []), [q]);
  const anc = useMemo(() => (selected ? ancestors(selected) : new Set()), [selected]);
  const desc = useMemo(() => (selected ? descendants(selected) : new Set()), [selected]);

  const passes = (id) => {
    if (q && !matchIds.includes(id)) return false;
    if (mode !== 'target' && !states.includes(v.nodes[id].state)) return false;
    if (relFilter === 'critical' && v.relevance[id] !== 'critical') return false;
    if (relFilter === 'core' && v.relevance[id] === 'peripheral') return false;
    return true;
  };

  const rfNodes = useMemo(() => NODES.map((n) => ({
    id: n.id, type: 'comp', position: gpos(n.id), draggable: false, selectable: false,
    data: {
      n, r: v.nodes[n.id], rel: v.relevance[n.id], mode, selected: selected === n.id, flash: flash.includes(n.id),
      frontier: frontierOn && mode !== 'target' && v.nodes[n.id].frontier,
      dim: !passes(n.id) || (selected && selected !== n.id && !anc.has(n.id) && !desc.has(n.id)),
    },
  })), [v.nodes, v.relevance, mode, selected, flash, frontierOn, q, states, relFilter, anc, desc]); // eslint-disable-line react-hooks/exhaustive-deps

  const rfEdges = useMemo(() => EDGES.map(([a, b]) => {
    const up = selected && (b === selected || anc.has(b)) && anc.has(a);
    const down = selected && (a === selected || desc.has(a)) && desc.has(b);
    const front = frontierOn && mode !== 'target' && isFrontierEdge(v.nodes, a, b);
    const faded = (selected && !up && !down) || !passes(a) || !passes(b);
    const stroke = up ? 'var(--ink)' : down ? 'var(--accent)' : front ? 'var(--ink)' : 'var(--line-strong)';
    return {
      id: `${a}-${b}`, source: a, target: b, focusable: false, selectable: false, animated: front && !selected,
      style: { stroke, strokeWidth: up || down ? 2 : front ? 1.6 : 1.1, opacity: faded ? 0.12 : 1, strokeDasharray: front && !up && !down ? '5 4' : undefined },
      markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: stroke },
    };
  }), [v.nodes, selected, anc, desc, frontierOn, mode, q, states, relFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const select = (id) => {
    setSelected(id);
    if (!id) return;
    const p = gpos(id); const zoom = Math.max(rf.getZoom(), 0.8);
    // On wide screens the detail panel covers the right of the canvas, so centre the node in the part left of it.
    const shift = window.innerWidth >= 1024 ? 175 / zoom : 0;
    rf.setCenter(p.x + 98 + shift, p.y + 26, { zoom, duration: 350 });
  };
  const onSearch = (e) => {
    e.preventDefault();
    if (matchIds.length) select(matchIds[0]);
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {modes.length > 1 && <Seg label="Graph view" value={mode} onChange={setMode} size="sm" options={[{ value: 'target', label: 'Target graph', title: 'What the proposal requires' }, { value: 'applicant', label: 'Applicant knowledge', title: 'What the applicant has shown' }, { value: 'overlay', label: 'Overlay comparison', title: 'Requirements against demonstrated knowledge' }].filter((o) => modes.includes(o.value))} />}
        <form onSubmit={onSearch} className="relative">
          <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input id={`graph-search-${v.id}-${audience}`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search concepts" aria-label="Search concepts" list="concept-names"
            className="h-7 w-[170px] rounded-md border border-line-strong bg-surface pl-7 pr-2 text-[12.5px] placeholder:text-muted" />
          <datalist id="concept-names">{NODES.map((n) => <option key={n.id} value={n.name} />)}</datalist>
        </form>
        {mode !== 'target' && (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by assessment state">
            {STATE_ORDER.map((s) => {
              const on = states.includes(s);
              return (
                <button key={s} type="button" aria-pressed={on} onClick={() => setStates(on ? states.filter((x) => x !== s) : [...states, s])}
                  className={cx('inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[12px]', on ? 'border-line-strong bg-surface text-ink' : 'border-line bg-transparent text-muted line-through')}>
                  <span className={cx('h-1.5 w-1.5 rounded-full', DOT[STATE[s].tone])} />{STATE[s].label}
                </button>
              );
            })}
          </div>
        )}
        <select aria-label="Filter by project relevance" value={relFilter} onChange={(e) => setRelFilter(e.target.value)} className="h-7 rounded-md border border-line-strong bg-surface px-2 text-[12.5px]">
          <option value="all">All relevance</option><option value="critical">Critical only</option><option value="core">Critical + supporting</option>
        </select>
        {mode !== 'target' && <label className="inline-flex h-7 items-center gap-1.5 text-[12.5px] text-ink-2"><input type="checkbox" checked={frontierOn} onChange={(e) => setFrontierOn(e.target.checked)} />Frontier</label>}
        <Btn size="sm" icon={Maximize2} onClick={() => { setSelected(null); rf.fitView({ padding: 0.1, duration: 350 }); }}>Fit to view</Btn>
      </div>
      <div className="relative min-w-0">
        <div className="relative min-w-0 overflow-hidden rounded-lg border border-line bg-surface" style={{ height }} data-graph={v.id}>
          <ReactFlow nodes={rfNodes} edges={rfEdges} nodeTypes={nodeTypes} fitView fitViewOptions={{ padding: 0.05 }} minZoom={0.3} maxZoom={1.8}
            nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} zoomOnScroll={false} preventScrolling={false} zoomOnDoubleClick={false}
            onNodeClick={(_, node) => select(node.id)} onPaneClick={() => setSelected(null)}>
            <Background gap={22} size={1} color="var(--line)" />
            <Controls showInteractive={false} position="bottom-right" />
          </ReactFlow>
          <div className="pointer-events-none absolute left-3 top-2 rounded bg-surface/85 px-1.5 text-[11px] text-muted">Drag to pan · pinch or Ctrl + scroll to zoom · select a concept for details</div>
          {lockNote && <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-md border border-line bg-surface/95 px-3 py-2 text-center text-[12px] text-ink-2">{lockNote}</div>}
        </div>
        {selected && (
          <aside className="thin-scroll rise mt-3 min-w-0 overflow-y-auto rounded-lg border border-line bg-surface lg:absolute lg:bottom-3 lg:right-3 lg:top-3 lg:z-10 lg:mt-0 lg:w-[350px] lg:shadow-soft" aria-label="Concept details">
            <NodePanel v={v} id={selected} audience={audience} showRubric={showRubric} onSelect={select} onClose={() => setSelected(null)} onOpenEvidence={onOpenEvidence} />
          </aside>
        )}
      </div>
      <Legend mode={mode} />
      <section className="rounded-lg border border-line bg-surface">
        {mode === 'target' ? (
          <div className="grid gap-4 p-4 lg:grid-cols-[280px_minmax(0,1fr)]">
            <div>
              <h3 className="text-[14px] font-semibold">Target competency graph</h3>
              <p className="mt-1 text-[12.5px] text-ink-2">What this proposal requires, built from the funder’s criteria and the applicant’s own project description. It is an illustrative domain model, not a fixed curriculum.</p>
            </div>
            <div className="grid gap-3">
              {['critical', 'supporting', 'peripheral'].map((k) => (
                <div key={k}><div className="eyebrow mb-1">{REL_LABEL[k]} · {NODES.filter((n) => v.relevance[n.id] === k).length}</div>
                  <div className="flex flex-wrap gap-1">{NODES.filter((n) => v.relevance[n.id] === k).map((n) => <button key={n.id} type="button" onClick={() => select(n.id)} className="rounded-[5px] border border-line px-1.5 py-0.5 text-[12px] hover:bg-surface-2">{n.name}</button>)}</div>
                </div>
              ))}
            </div>
          </div>
        ) : <FrontierPanel v={v} onSelect={select} />}
      </section>
    </div>
  );
}

export function CompetencyGraph(props) {
  return <ReactFlowProvider><GraphInner {...props} /></ReactFlowProvider>;
}

// Static miniature of the same graph. Used in the interview developer view and the before / after comparison.
export function MiniGraph({ nodes, current, candidates = [], changed = [], label = [], height = 220, title }) {
  const cxy = (id) => [NODE[id].pos.x * 0.52, NODE[id].pos.y]; // columns pulled together so the miniature stays legible in a narrow panel
  const shown = new Set([current, ...label].filter(Boolean));
  return (
    <svg viewBox="-270 -330 1140 650" style={{ width: '100%', height }} role="img" aria-label={title || 'Competency graph miniature'}>
      {EDGES.map(([a, b]) => { const [x1, y1] = cxy(a); const [x2, y2] = cxy(b); return <line key={`${a}${b}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--line-strong)" strokeWidth="2" fill="none" />; })}
      {NODES.map((n) => {
        const [x, y] = cxy(n.id); const r = nodes[n.id];
        const support = r.state === 'unassessed' && r.support.length > 0 && !r.probe.length;
        return (
          <g key={n.id}>
            {candidates.includes(n.id) && <circle cx={x} cy={y} r="30" fill="none" stroke="var(--ink)" strokeWidth="3" strokeDasharray="7 6" />}
            {n.id === current && <circle cx={x} cy={y} r="32" fill="none" stroke="var(--ink)" strokeWidth="5" />}
            {changed.includes(n.id) && n.id !== current && <circle cx={x} cy={y} r="26" fill="none" stroke="var(--accent)" strokeWidth="4" />}
            <circle cx={x} cy={y} r="17" fill={r.state === 'unassessed' ? 'var(--idle-soft)' : TONE_VAR[STATE[r.state].tone]} stroke={support ? 'var(--ok)' : r.state === 'unassessed' ? 'var(--idle)' : TONE_VAR[STATE[r.state].tone]} strokeWidth="3" strokeDasharray={support ? '6 5' : undefined} />
          </g>
        );
      })}
      {NODES.filter((n) => shown.has(n.id)).map((n) => {
        const [x, y] = cxy(n.id);
        return <text key={n.id} x={x} y={y - 42} textAnchor="middle" fontSize="34" fontWeight="600" fill="var(--ink)" stroke="var(--surface)" strokeWidth="9" paintOrder="stroke" style={{ fontFamily: 'var(--font-display)' }}>{n.name}</text>;
      })}
    </svg>
  );
}

export { REL_LABEL, STRENGTH_LABEL };
