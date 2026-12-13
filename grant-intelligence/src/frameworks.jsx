// Evaluation Frameworks: evaluator-defined lenses, decision precedents and decision cruxes. Evaluator-only.
import { useState } from 'react';
import { Check, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { CRUX_STATUS, DECISIONS } from './lenses.js';
import { LIVE_ID, useAllViews, useStore } from './store.jsx';
import { Btn, Card, CardHead, DemoTag, PageHead, Pill, Select, cx } from './ui.jsx';

const LISTS = [['priorities', 'Research priorities'], ['domains', 'Preferred research domains'], ['criteria', 'Mandatory criteria'], ['assumptions', 'Important assumptions'], ['fund', 'Typical reasons for funding'], ['more', 'Common reasons for requesting more evidence']];
const inputCls = 'rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-[13px] font-normal placeholder:text-muted';

function TextField({ id, label, value, onChange, rows, placeholder, className }) {
  return (
    <label htmlFor={id} className={cx('grid gap-1 text-[12.5px] font-medium', className)}>{label}
      {rows ? <textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputCls} />
        : <input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cx(inputCls, 'h-8 py-0')} />}
    </label>
  );
}

function Precedent({ p, lens }) {
  const { dispatch } = useStore();
  const [edit, setEdit] = useState(false);
  const set = (patch) => dispatch({ type: 'PREC_EDIT', id: p.id, patch });
  const dims = p.dims.map((d) => lens.weights.find((w) => w.key === d)?.label).filter(Boolean);
  return (
    <li className="grid gap-2 border-b border-line px-4 py-3 last:border-0" data-precedent={p.id} data-approved={p.approved ? 1 : 0} data-origin={p.origin}>
      <div className="flex flex-wrap items-center gap-1.5">
        <b className="text-[13.5px] font-semibold">{p.title}</b>
        <Pill tone={DECISIONS[p.decision]} dot>{p.decision}</Pill>
        {p.approved ? <Pill tone="ok">{p.origin === 'ai' ? 'AI-suggested, approved by an evaluator' : 'Evaluator-approved'}</Pill> : <Pill tone="warn" className="border-dashed">AI-suggested · not policy</Pill>}
        <span className="ml-auto flex flex-wrap gap-1.5">
          {!p.approved && <Btn size="sm" variant="primary" icon={Check} onClick={() => dispatch({ type: 'PREC_APPROVE', id: p.id })} data-testid="prec-approve">Approve</Btn>}
          <Btn size="sm" icon={Pencil} onClick={() => setEdit(!edit)} aria-pressed={edit} data-testid="prec-edit">{edit ? 'Done' : 'Edit'}</Btn>
          <Btn size="sm" icon={Trash2} onClick={() => dispatch({ type: 'PREC_REMOVE', id: p.id })} data-testid="prec-remove">{p.approved ? 'Remove' : 'Dismiss'}</Btn>
        </span>
      </div>
      {edit ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <TextField id={`${p.id}-title`} label="Project title" value={p.title} onChange={(x) => set({ title: x })} />
          <label htmlFor={`${p.id}-decision`} className="grid gap-1 text-[12.5px] font-medium">Decision<Select id={`${p.id}-decision`} label="Decision" value={p.decision} onChange={(x) => set({ decision: x })} options={Object.keys(DECISIONS).map((d) => ({ value: d, label: d }))} /></label>
          <TextField id={`${p.id}-summary`} label="Summary" rows={2} value={p.summary} onChange={(x) => set({ summary: x })} />
          <TextField id={`${p.id}-rationale`} label="Evaluator rationale" rows={2} value={p.rationale} onChange={(x) => set({ rationale: x })} />
          <TextField id={`${p.id}-factors`} label="Decisive factors" rows={2} value={p.factors} onChange={(x) => set({ factors: x })} />
          <TextField id={`${p.id}-change`} label="What would have changed the decision" rows={2} value={p.change} onChange={(x) => set({ change: x })} />
          <fieldset className="sm:col-span-2"><legend className="mb-1 text-[12.5px] font-medium">Relevant evaluation dimensions</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">{lens.weights.map((w) => <label key={w.key} className="inline-flex items-center gap-1.5 text-[12.5px]"><input type="checkbox" checked={p.dims.includes(w.key)} onChange={() => set({ dims: p.dims.includes(w.key) ? p.dims.filter((d) => d !== w.key) : [...p.dims, w.key] })} />{w.label}</label>)}</div>
          </fieldset>
        </div>
      ) : (
        <dl className="grid gap-x-5 gap-y-1.5 text-[12.5px] sm:grid-cols-2">
          <div className="sm:col-span-2 text-ink-2">{p.summary || <span className="text-muted">No summary yet.</span>}</div>
          <div><dt className="eyebrow">Rationale</dt><dd className="text-ink-2">{p.rationale || 'Not stated.'}</dd></div>
          <div><dt className="eyebrow">Decisive factors</dt><dd className="text-ink-2">{p.factors || 'Not stated.'}</dd></div>
          <div><dt className="eyebrow">Would have changed the decision</dt><dd className="text-ink-2">{p.change || 'Not stated.'}</dd></div>
          <div><dt className="eyebrow">Dimensions</dt><dd className="text-ink-2">{dims.length ? dims.join(', ') : 'None linked.'}</dd></div>
        </dl>
      )}
      {!p.approved && <p className="text-[12px] text-muted">Drafted by the system from interview findings. It is not referenced anywhere and has no effect on any assessment until an evaluator approves it.</p>}
    </li>
  );
}

function Crux({ c, views }) {
  const { dispatch } = useStore();
  const [edit, setEdit] = useState(false);
  const set = (patch) => dispatch({ type: 'CRUX_EDIT', id: c.id, patch });
  return (
    <li className="grid gap-2 border-b border-line px-4 py-3 last:border-0" data-crux-config={c.id} data-approved={c.approved ? 1 : 0}>
      <div className="flex flex-wrap items-start gap-1.5">
        <b className="min-w-0 flex-1 basis-[280px] text-[13.5px] font-semibold">{c.q}</b>
        <span className="flex flex-wrap gap-1.5">
          <Btn size="sm" icon={Pencil} onClick={() => setEdit(!edit)} aria-pressed={edit} data-testid="crux-edit">{edit ? 'Done' : 'Edit'}</Btn>
          <Btn size="sm" icon={Trash2} onClick={() => dispatch({ type: 'CRUX_REMOVE', id: c.id })} data-testid="crux-remove">Remove</Btn>
        </span>
      </div>
      {edit ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <TextField id={`${c.id}-q`} label="Question" value={c.q} onChange={(x) => set({ q: x })} className="sm:col-span-2" />
          <TextField id={`${c.id}-why`} label="Why it matters" rows={2} value={c.why} onChange={(x) => set({ why: x })} />
          <TextField id={`${c.id}-evidence`} label="Evidence required to resolve it" rows={2} value={c.evidence} onChange={(x) => set({ evidence: x })} />
          <TextField id={`${c.id}-strengthen`} label="What would strengthen the proposal" rows={2} value={c.strengthen} onChange={(x) => set({ strengthen: x })} />
          <TextField id={`${c.id}-weaken`} label="What would weaken the proposal" rows={2} value={c.weaken} onChange={(x) => set({ weaken: x })} />
        </div>
      ) : (
        <dl className="grid gap-x-5 gap-y-1.5 text-[12.5px] sm:grid-cols-2">
          <div><dt className="eyebrow">Why it matters</dt><dd className="text-ink-2">{c.why || 'Not stated.'}</dd></div>
          <div><dt className="eyebrow">Evidence required</dt><dd className="text-ink-2">{c.evidence || 'Not stated.'}</dd></div>
          <div><dt className="eyebrow">Would strengthen</dt><dd className="text-ink-2">{c.strengthen || 'Not stated.'}</dd></div>
          <div><dt className="eyebrow">Would weaken</dt><dd className="text-ink-2">{c.weaken || 'Not stated.'}</dd></div>
        </dl>
      )}
      <div className="grid gap-2 rounded-md border border-line bg-surface-2/50 p-3">
        <TextField id={`${c.id}-ask`} label="Applicant-facing wording (the only part of this crux an applicant ever sees)" rows={2} value={c.ask} onChange={(x) => set({ ask: x })} placeholder="Write a neutral question. Leave out weights, rationale and what a good answer contains." />
        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={c.approved} disabled={!c.ask.trim()} onChange={(e) => dispatch({ type: 'CRUX_APPROVE', id: c.id, on: e.target.checked })} data-testid="crux-approve" />Approved as non-confidential, may be asked in interviews</label>
          <Pill tone={c.approved ? 'ok' : 'plain'} dot>{c.approved ? 'Can be asked' : 'Not asked: wording not approved'}</Pill>
        </div>
        <p className="text-[12px] text-muted">Changing the wording withdraws approval until it is approved again. Edited wording has no scripted transcript in this demo and uses placeholder responses.</p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted"><span>Status per demo applicant:</span>
        {views.map((v) => { const s = v.cruxAll.find((x) => x.crux.id === c.id); return s ? <Pill key={v.id} tone={v.complete ? CRUX_STATUS[s.status].tone : 'idle'}>{v.id} · {v.complete ? CRUX_STATUS[s.status].label : 'Interview not complete'}</Pill> : null; })}
      </div>
    </li>
  );
}

export function Frameworks() {
  const { state, dispatch } = useStore();
  const views = useAllViews();
  const [sel, setSel] = useState(state.lensId);
  const lens = state.lenses.find((l) => l.id === sel) || state.lenses[0];
  const set = (patch) => dispatch({ type: 'LENS_EDIT', id: lens.id, patch });
  const total = lens.weights.reduce((s, w) => s + w.weight, 0) || 1;
  const precedents = state.precedents.filter((p) => p.lens === lens.id);
  const cruxes = state.cruxes.filter((c) => c.lens === lens.id);
  const liveLens = state.apps[LIVE_ID].lensId;
  const started = views.find((v) => v.id === LIVE_ID).answered > 0;
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Evaluation frameworks" title="Evaluation lenses" sub="A lens writes down what one kind of reviewer cares about: priorities, criteria, weights, precedents and the questions that could change a decision. It is an explicit, editable statement of preferences. It is not a replica of any evaluator and does not predict how a person would decide." right={<DemoTag>Fictional lenses</DemoTag>} />
      <p className="flex items-start gap-2 rounded-md border border-line bg-surface px-3 py-2.5 text-[12.5px] text-ink-2"><Lock size={14} className="mt-[2px] shrink-0 text-muted" aria-hidden="true" /><span><b className="font-medium text-ink">Evaluator-only.</b> Applicants never see lenses, weights, precedents, rankings, reviewer notes or answer rubrics. The only thing that reaches an applicant is crux wording an evaluator has approved as non-confidential.</span></p>
      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Card className="content-start self-start">
          <CardHead title="Lenses" right={<Btn size="sm" icon={Plus} onClick={() => dispatch({ type: 'LENS_ADD' })} data-testid="lens-add">New</Btn>} />
          <div className="grid">
            {state.lenses.map((l) => (
              <div key={l.id} className={cx('grid gap-1.5 border-b border-line px-4 py-3 last:border-0', l.id === lens.id && 'bg-surface-2')} data-lens={l.id}>
                <button type="button" onClick={() => setSel(l.id)} aria-current={l.id === lens.id} className="text-left text-[13px] font-medium hover:underline">{l.name}</button>
                <div className="flex flex-wrap items-center gap-1.5">
                  {l.id === state.lensId && <Pill tone="accent">Interview lens</Pill>}
                  <label className="inline-flex items-center gap-1.5 text-[12px] text-ink-2"><input type="checkbox" checked={state.compare.includes(l.id)} onChange={() => dispatch({ type: 'LENS_COMPARE', id: l.id })} />Compare on applicant pages</label>
                </div>
              </div>
            ))}
          </div>
          <p className="border-t border-line px-4 py-3 text-[12px] text-muted">The interview lens decides which cruxes are asked and how adaptive questions are ordered. Compared lenses each read the finished evidence separately.</p>
        </Card>
        <div className="grid min-w-0 content-start gap-5">
          <Card data-lens-editor={lens.id}>
            <CardHead title={lens.name} hint="Edit any field. Changes apply to every applicant page straight away."
              right={lens.id === state.lensId ? <Pill tone="accent" dot>Used for new interviews</Pill> : <Btn size="sm" variant="primary" onClick={() => dispatch({ type: 'LENS_SELECT', id: lens.id })} data-testid="lens-select">Use for new interviews</Btn>} />
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <TextField id="lens-name" label="Name" value={lens.name} onChange={(x) => set({ name: x })} />
              <TextField id="lens-toc" label="Theory of change" value={lens.toc} onChange={(x) => set({ toc: x })} />
              <TextField id="lens-desc" label="Description" rows={2} value={lens.description} onChange={(x) => set({ description: x })} className="sm:col-span-2" />
              {LISTS.map(([key, label]) => <TextField key={key} id={`lens-${key}`} label={`${label} (one per line)`} rows={3} value={lens[key].join('\n')} onChange={(x) => set({ [key]: x.split('\n') })} />)}
            </div>
            {started && lens.id !== liveLens && lens.id === state.lensId && <p className="border-t border-line px-4 py-3 text-[12px] text-muted">The live demo interview has already started under “{state.lenses.find((l) => l.id === liveLens)?.name}” and keeps that lens. Reset the demo to interview under this one.</p>}
          </Card>
          <Card data-weights>
            <CardHead title="Weights" hint="Illustrative explicit preferences, not learned evaluator weights." />
            <div className="grid gap-3 p-4">
              {lens.weights.map((w) => (
                <label key={w.key} htmlFor={`w-${w.key}`} className="grid gap-1 text-[12.5px] sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)_84px] sm:items-center sm:gap-3">
                  <span className="font-medium">{w.label}</span>
                  <input id={`w-${w.key}`} type="range" min={0} max={40} step={5} value={w.weight} onChange={(e) => dispatch({ type: 'LENS_WEIGHT', id: lens.id, key: w.key, weight: Number(e.target.value) })} data-weight={w.key} className="min-w-0" />
                  <span className="num text-ink-2">{w.weight} · {Math.round((w.weight / total) * 100)}%</span>
                </label>
              ))}
              <p className="text-[12px] text-muted">Weights are typed in by an evaluator. Nothing here was fitted to past decisions. They order adaptive questions (as “decision impact”) and decide which gaps a lens reports first. They never produce a score.</p>
            </div>
          </Card>
          <Card data-crux-list>
            <CardHead title="Decision cruxes" hint="Questions whose answer could materially change a funding decision under this lens." right={<Btn size="sm" icon={Plus} onClick={() => dispatch({ type: 'CRUX_ADD', lens: lens.id })} data-testid="crux-add">Add crux</Btn>} />
            {cruxes.length ? <ul className="grid">{cruxes.map((c) => <Crux key={c.id} c={c} views={views} />)}</ul> : <p className="p-4 text-[12.5px] text-muted">No crux yet for this lens.</p>}
          </Card>
          <Card data-precedent-list>
            <CardHead title="Decision precedents" hint="Past cases an evaluator chose to write down. AI-suggested drafts are kept apart and are not policy until approved." right={<Btn size="sm" icon={Plus} onClick={() => dispatch({ type: 'PREC_ADD', lens: lens.id })} data-testid="prec-add">Add precedent</Btn>} />
            {precedents.length ? <ul className="grid">{precedents.map((p) => <Precedent key={p.id} p={p} lens={lens} />)}</ul> : <p className="p-4 text-[12.5px] text-muted">No precedent recorded for this lens.</p>}
            <p className="border-t border-line px-4 py-3 text-[12px] text-muted">Fictional examples. Predicting a past funding decision is not the same as predicting research success, so precedents are shown to reviewers for reference and never applied automatically.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
