// Evaluator-side review of one applicant: capability profile, proposal evolution, lens findings, crux explorer, human-only notes.
import { useState } from 'react';
import { ArrowRight, Eye, Lock, Scale } from 'lucide-react';
import { NODE } from './data.js';
import { ASSIST, CRUX_STATUS, DECISIONS, ETYPE, FIELDS, FIELD_LABEL, PROFILE_STATE, TRACK } from './lenses.js';
import { QUALITY_LABEL, QUALITY_STATE, STATE, lensDisagreement } from './engine.js';
import { useStore } from './store.jsx';
import { Btn, Bullets, Card, CardHead, DemoTag, Disclosure, Pill, Select, cx } from './ui.jsx';

const subject = (e) => (e.node ? NODE[e.node].name : e.topic || 'Project');
const ORIGIN = { applicant: ['Applicant-originated', 'ok'], interviewer: ['Interviewer-suggested', 'accent'] };
const REV_STATUS = { accepted: ['Approved by the applicant', 'ok'], rejected: ['Rejected by the applicant', 'bad'], proposed: ['Awaiting the applicant', 'plain'] };

function EvidenceLine({ e, onEvidence }) {
  return (
    <div className="rounded-md border border-line p-2.5 text-[12.5px]" data-ev-track={e.track}>
      <div className="mb-1 flex flex-wrap items-center gap-1.5">
        <b className="font-medium">{subject(e)}</b>
        {e.track === 'assisted' ? <Pill tone="accent">Help L{e.assist}</Pill> : <Pill tone={STATE[QUALITY_STATE[e.quality]].tone}>{QUALITY_LABEL[e.quality]}</Pill>}
        <span className="text-[11.5px] text-muted">{ETYPE[e.etype].label}{e.track !== 'assisted' && e.assist ? ' · question reworded (L1)' : ''}</span>
      </div>
      <p className="text-ink-2">“{e.excerpt}”</p>
      {e.assist >= 1 && e.assistText && <p className="mt-1 text-[12px] text-muted">Help given, exactly: {e.assistText}</p>}
      {onEvidence && <button type="button" onClick={() => onEvidence(e.id)} className="mt-1 text-[12px] font-medium text-accent hover:underline">Open evidence record</button>}
    </div>
  );
}

export function CapabilityTab({ v, onEvidence }) {
  const tracks = ['baseline', 'assisted', 'after', 'reassessment'].map((k) => [k, v.evidence.filter((e) => e.track === k)]).filter(([k, list]) => k !== 'reassessment' || list.length);
  if (!v.evidence.length) return <Card className="p-8 text-center"><h2 className="text-[15px] font-semibold">No interview evidence yet</h2><p className="mx-auto mt-1.5 max-w-[52ch] text-[13px] text-ink-2">The research reasoning profile is built from interview evidence. Nothing is inferred from the written application.</p></Card>;
  return (
    <div className="grid gap-5">
      <Card data-profile>
        <CardHead title="Research reasoning profile" hint="A description of the evidence collected in this interview, by kind of reasoning. Expand a row to see what it rests on." right={<DemoTag>Simulated interview</DemoTag>} />
        <div className="grid">
          {v.profile.map((p) => (
            <Disclosure key={p.key} className="border-b border-line px-4 py-2.5 last:border-0" summary={(
              <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1" data-profile-dim={p.key} data-profile-state={p.state}>
                <span className="text-[13.5px] font-medium">{p.label}</span>
                <span className="flex flex-wrap items-center gap-1.5">
                  {p.helped > 0 && <Pill tone="accent">{p.helped} with help</Pill>}
                  <span className="text-[11.5px] text-muted">{p.items.length} {p.items.length === 1 ? 'record' : 'records'}</span>
                  <Pill tone={PROFILE_STATE[p.state].tone} dot>{PROFILE_STATE[p.state].label}</Pill>
                </span>
              </span>
            )}>
              <div className="grid gap-2 pb-1.5 sm:grid-cols-2">
                {p.items.length ? p.items.map((e) => <EvidenceLine key={e.id} e={e} onEvidence={onEvidence} />) : <p className="text-[12.5px] text-muted">No question in this interview produced evidence for this dimension. That is an absence of evidence, not a gap.</p>}
              </div>
            </Disclosure>
          ))}
        </div>
        <p className="border-t border-line px-4 py-3 text-[12px] text-muted">This profile does not assess personality, intelligence, integrity or future performance. “Insufficient evidence” means a single partial answer; “Not assessed” means nothing was collected.</p>
      </Card>
      <Card data-tracks>
        <CardHead title="Independent and assisted evidence" hint="Three separate records. Success reached with substantial help is never counted as independent mastery." />
        <div className={cx('grid gap-px bg-line', tracks.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
          {tracks.map(([k, list]) => (
            <div key={k} className="grid content-start gap-2 bg-surface p-4" data-track-col={k}>
              <div><div className="flex items-baseline justify-between gap-2"><h3 className="text-[13px] font-semibold">{TRACK[k].label}</h3><span className="num text-[12px] text-muted">{list.length}</span></div><p className="text-[11.5px] text-muted">{TRACK[k].hint}</p></div>
              {list.length ? list.map((e) => <EvidenceLine key={e.id} e={e} onEvidence={onEvidence} />) : <p className="text-[12.5px] text-muted">{v.complete ? 'None recorded.' : 'Not reached yet.'}</p>}
            </div>
          ))}
        </div>
        <p className="border-t border-line px-4 py-3 text-[12px] text-muted">Spoken answers are a way to interact. They are not proof that no outside assistance was used, and nothing here claims so. The system makes no cheating accusation: anything unclear is a question for a human reviewer.</p>
      </Card>
    </div>
  );
}

// Original submission beside the applicant-approved revision, with the history of every change.
export function ProposalEvolution({ v, onEvidence }) {
  const decided = v.revisions.filter((r) => r.status !== 'proposed');
  return (
    <div className="grid gap-5" data-evolution>
      <Card>
        <CardHead title="Proposal evolution" hint="Left: what was submitted. Right: the version the applicant approved after the guided phase. The original is never overwritten." right={<DemoTag>Scripted scenario</DemoTag>} />
        <div className="grid gap-px bg-line">
          <div className="grid grid-cols-2 gap-px bg-line max-sm:hidden">
            <div className="bg-surface-2 px-4 py-2 text-[12px] font-semibold">Original submission</div>
            <div className="bg-surface-2 px-4 py-2 text-[12px] font-semibold">Applicant-approved revision</div>
          </div>
          {FIELDS.map(([key, label]) => {
            const r = v.revised.changed[key];
            return (
              <div key={key} className="grid gap-px bg-line sm:grid-cols-2" data-field={key} data-changed={r ? 1 : 0}>
                <div className="bg-surface px-4 py-3"><div className="eyebrow mb-1">{label}<span className="sm:hidden"> · original</span></div><p className="text-[13px] text-ink-2">{v.original[key]}</p></div>
                <div className={cx('px-4 py-3', r ? 'bg-accent-soft/50' : 'bg-surface')}>
                  <div className="mb-1 flex flex-wrap items-center gap-1.5"><span className="eyebrow">{label}<span className="sm:hidden"> · revised</span></span>{r && <Pill tone={ORIGIN[r.origin][1]}>{ORIGIN[r.origin][0]}</Pill>}{r && r.edited && <Pill tone="plain">Edited by the applicant</Pill>}</div>
                  <p className={cx('text-[13px]', r ? 'text-ink' : 'text-muted')}>{r ? r.text : 'Unchanged.'}</p>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
      <Card>
        <CardHead title="Revision history" hint="What changed, why, which exchange triggered it, who originated it, and whether the applicant approved it." />
        {v.revisions.length ? (
          <ol className="grid">
            {v.revisions.map((r, i) => {
              const ev = v.evidence.find((e) => e.id === r.evidence);
              return (
                <li key={r.id} className="grid gap-1.5 border-b border-line px-4 py-3 last:border-0" data-rev={r.field} data-rev-status={r.status}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="num text-[12px] text-muted">{i + 1}</span><b className="text-[13px] font-semibold">{FIELD_LABEL[r.field]}</b>
                    <Pill tone={ORIGIN[r.origin][1]}>{ORIGIN[r.origin][0]}</Pill>
                    {r.assist >= 2 && <Pill tone="plain">After help L{r.assist}: {ASSIST[r.assist].label}</Pill>}
                    <span className="ml-auto"><Pill tone={REV_STATUS[r.status][1]} dot>{REV_STATUS[r.status][0]}{r.edited ? ', edited' : ''}</Pill></span>
                  </div>
                  <p className="text-[13px] text-ink-2"><span className="text-muted">Changed to:</span> {r.text}</p>
                  <p className="text-[12.5px] text-ink-2"><span className="text-muted">Why:</span> {r.why}</p>
                  <p className="text-[12px] text-muted">{ev ? <>Triggered by the exchange on {subject(ev).toLowerCase()}: “{ev.text}”{onEvidence && <button type="button" onClick={() => onEvidence(ev.id)} className="ml-1.5 font-medium text-accent hover:underline">Open evidence record</button>}</> : 'Drafted by the interviewer after the last exchange, as a consequence of the changes above.'}</p>
                </li>
              );
            })}
          </ol>
        ) : <p className="p-4 text-[12.5px] text-muted">{v.complete ? 'The guided phase produced no change to the proposal.' : 'Changes appear here once the guided phase has run.'}</p>}
        {v.revisions.length > 0 && !v.reviewed && <p className="border-t border-line px-4 py-3 text-[12px] text-muted">{decided.length} of {v.revisions.length} decided. Nothing enters the revised proposal until the applicant approves it.</p>}
      </Card>
    </div>
  );
}

const HUMAN_FIELDS = [
  ['references', 'References'], ['context', 'Confidential context'], ['notes', 'Independent reviewer notes'],
  ['verification', 'External verification'], ['unquant', 'Considerations that cannot be quantified'], ['final', 'Final human judgment'],
];

export function LensesTab({ v, onEvidence }) {
  const { state, dispatch } = useStore();
  const [lens, setLens] = useState(v.lens.id);
  const h = v.human;
  const patch = (p) => dispatch({ type: 'HUMAN', id: v.id, patch: p });
  const disagreement = lensDisagreement(v.findings);
  const human = v.cruxStates.filter((c) => c.status === 'human' || c.status === 'verify');
  const Private = (
    <Card data-human-only>
      <CardHead title="Human-only section" icon={Lock} hint="Private to reviewers. Never sent to the interviewer, never used to write applicant-facing questions, never shown to the applicant." />
      <div className="grid gap-3 p-4 sm:grid-cols-2">
        {h.prelimSaved && <div className="sm:col-span-2 rounded-md border border-line bg-surface-2/60 px-3 py-2 text-[12.5px]"><span className="eyebrow mr-2">Preliminary assessment, recorded before the AI findings were shown</span><span className="text-ink-2">{h.prelim}</span></div>}
        {HUMAN_FIELDS.map(([key, label]) => (
          <label key={key} htmlFor={`human-${key}`} className={cx('grid gap-1 text-[12.5px] font-medium', key === 'final' && 'sm:col-span-2')}>{label}
            <textarea id={`human-${key}`} rows={key === 'final' ? 3 : 2} value={h[key]} onChange={(e) => patch({ [key]: e.target.value })} placeholder={key === 'final' ? 'Written by the reviewer. The system does not propose a funding decision.' : 'Reviewer only.'} className="rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-[13px] font-normal placeholder:text-muted" />
          </label>
        ))}
      </div>
    </Card>
  );
  if (!h.revealed) {
    return (
      <div className="grid gap-5">
        <Card className="mx-auto grid w-full max-w-[720px] gap-4 p-6" data-gate>
          <div>
            <h2 className="text-[16px] font-semibold">Record your own view before seeing the AI findings</h2>
            <p className="mt-1.5 text-[13px] text-ink-2">Reading a system’s finding first tends to pull a reviewer’s judgment toward it. Write a short preliminary assessment from the application and the transcripts, then reveal the lens findings. Your note is stored in the human-only section and is never used to generate questions.</p>
          </div>
          <label htmlFor="prelim" className="grid gap-1 text-[12.5px] font-medium">Preliminary assessment
            <textarea id="prelim" rows={4} value={h.prelim} onChange={(e) => patch({ prelim: e.target.value })} placeholder="For example: capable engineer, measurement design unconvincing, want to know who would use the benchmark." className="rounded-md border border-line-strong bg-surface px-3 py-2 text-[13.5px] font-normal placeholder:text-muted" />
          </label>
          <div className="flex flex-wrap gap-2">
            <Btn variant="primary" icon={Eye} disabled={!h.prelim.trim()} onClick={() => dispatch({ type: 'HUMAN_REVEAL', id: v.id, recorded: true })} data-testid="reveal-recorded">Save and reveal AI findings</Btn>
            <Btn onClick={() => dispatch({ type: 'HUMAN_REVEAL', id: v.id, recorded: false })} data-testid="reveal-skip">Reveal without recording</Btn>
          </div>
        </Card>
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      <Card data-findings>
        <CardHead title="Findings by evaluation lens" icon={Scale} hint="One finding per lens, side by side. They are not combined into a single score."
          right={<button type="button" onClick={() => dispatch({ type: 'NAV', go: { page: 'frameworks' } })} className="inline-flex items-center gap-1 text-[12.5px] font-medium text-accent hover:underline">Configure lenses <ArrowRight size={12} /></button>} />
        {v.findings.length ? (
          <div className="grid gap-px bg-line md:grid-cols-2">
            {v.findings.map((f) => (
              <div key={f.lens.id} className="grid content-start gap-2 bg-surface p-4" data-finding={f.lens.id} data-finding-label={f.label}>
                <div className="flex flex-wrap items-center gap-1.5"><h3 className="text-[13.5px] font-semibold">{f.lens.name}</h3>{f.lens.id === v.lens.id && <Pill tone="plain">Interview lens</Pill>}</div>
                <div><Pill tone={f.tone} dot className="!text-[12.5px]">{f.label}</Pill></div>
                <p className="text-[12px] text-muted">Heaviest stated preference: {f.top.label.toLowerCase()} ({f.share}% of this lens’s weights).</p>
                <Bullets items={f.reasons.slice(0, 4)} />
              </div>
            ))}
          </div>
        ) : <p className="p-4 text-[12.5px] text-muted">No lens is selected for comparison. Choose lenses on the Evaluation Frameworks page.</p>}
        <div className="grid gap-2 border-t border-line px-4 py-3 text-[12.5px] text-ink-2">
          {disagreement && <p data-disagreement><b className="font-medium text-ink">Why the lenses differ.</b> {disagreement}</p>}
          <p className="text-[12px] text-muted">A lens is a set of explicit preferences an evaluator wrote down. It is not a learned model of any reviewer and does not reproduce how a person would decide. Labels are produced by simple rules over the evidence in this demonstration.</p>
        </div>
      </Card>
      <Card data-cruxes>
        <CardHead title="Decision cruxes" hint="Questions that could change a funding decision under a lens. Status is set from interview evidence, and a reviewer can change it." />
        <div className="grid">
          {v.cruxStates.map((c) => {
            const lensName = state.lenses.find((l) => l.id === c.crux.lens)?.short;
            return (
              <Disclosure key={c.crux.id} className="border-b border-line px-4 py-3 last:border-0" summary={(
                <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1" data-crux={c.crux.id} data-crux-status={c.status}>
                  <span className="min-w-0 flex-1 basis-[300px] text-[13.5px] font-medium">{c.crux.q}</span>
                  <span className="flex flex-wrap items-center gap-1.5"><Pill tone="plain">{lensName}</Pill><Pill tone={CRUX_STATUS[c.status].tone} dot>{CRUX_STATUS[c.status].label}</Pill></span>
                </span>
              )}>
                <div className="grid gap-3 pb-1.5 text-[12.5px] sm:grid-cols-2">
                  <div><div className="eyebrow mb-1">Why it matters</div><p className="text-ink-2">{c.crux.why}</p></div>
                  <div><div className="eyebrow mb-1">Evidence required</div><p className="text-ink-2">{c.crux.evidence}</p></div>
                  <div><div className="eyebrow mb-1">What the interview found</div><p className="text-ink-2">{c.note}</p>
                    {c.evidence && <><p className="mt-1 text-ink-2">“{c.evidence.excerpt}”</p><button type="button" onClick={() => onEvidence(c.evidence.id)} className="mt-1 text-[12px] font-medium text-accent hover:underline">Open evidence record</button></>}
                  </div>
                  <div><div className="eyebrow mb-1">Missing evidence</div><p className="text-ink-2">{c.open || c.status === 'verify' ? c.crux.openText : 'Nothing further flagged.'}</p></div>
                  <div><div className="eyebrow mb-1">Recommended human follow-up</div><p className="text-ink-2">{c.crux.followup}</p></div>
                  <div>
                    <div className="eyebrow mb-1">Status</div>
                    <Select id={`crux-status-${c.crux.id}`} label={`Status of crux: ${c.crux.q}`} value={c.override ? c.status : ''} onChange={(val) => dispatch({ type: 'CRUX_STATUS', id: v.id, crux: c.crux.id, status: val || null })}
                      options={[{ value: '', label: `From evidence: ${CRUX_STATUS[c.machine].label}` }, ...Object.entries(CRUX_STATUS).map(([k, s]) => ({ value: k, label: `Set to: ${s.label}` }))]} />
                    {c.override && <p className="mt-1 text-[12px] text-muted">Set by {c.override.by}. Evidence alone gave “{CRUX_STATUS[c.machine].label}”.</p>}
                  </div>
                </div>
              </Disclosure>
            );
          })}
          {!v.cruxStates.length && <p className="p-4 text-[12.5px] text-muted">No crux is configured for the compared lenses.</p>}
        </div>
      </Card>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card data-precedents>
          <CardHead title="Precedent references" hint="Evaluator-approved precedents that share an open dimension with this application. Reference only: a precedent is not a rule and is not applied automatically." />
          {v.refs.length ? (
            <div className="grid">
              {v.refs.map(({ p, shared, lens: l }) => (
                <div key={p.id} className="grid gap-1 border-b border-line px-4 py-3 text-[12.5px] last:border-0" data-ref={p.id}>
                  <div className="flex flex-wrap items-center gap-1.5"><b className="text-[13px] font-semibold">{p.title}</b><Pill tone={DECISIONS[p.decision]} dot>{p.decision}</Pill><Pill tone="plain">{l.short}</Pill></div>
                  <p className="text-ink-2">{p.rationale}</p>
                  <p className="text-muted">Shares: {shared.join(', ').toLowerCase()}. What would have changed that decision: {p.change}</p>
                </div>
              ))}
            </div>
          ) : <p className="p-4 text-[12.5px] text-muted">{v.complete ? 'No approved precedent shares an open dimension with this application.' : 'References appear once the interview is complete.'}</p>}
          {v.complete && (
            <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 text-[12.5px]">
              <Select id="prec-lens" label="Lens for the suggested precedent" value={lens} onChange={setLens} options={v.findings.map((f) => ({ value: f.lens.id, label: f.lens.short }))} />
              <Btn size="sm" disabled={!v.findings.some((f) => f.lens.id === lens)} onClick={() => dispatch({ type: 'PREC_SUGGEST', id: v.id, lens })} data-testid="prec-suggest">Suggest this case as a precedent (draft)</Btn>
              <span className="text-[12px] text-muted">Saved as AI-suggested. It is not policy until an evaluator approves it.</span>
            </div>
          )}
        </Card>
        <Card data-human-required>
          <CardHead title="Human judgment required" hint="What this system cannot settle." />
          <div className="p-4">
            <Bullets items={[
              ...human.map((c) => `${CRUX_STATUS[c.status].label}: ${c.crux.q}`),
              ...v.evidence.filter((e) => e.basis === 'cited').map((e) => `A source the applicant cited on ${subject(e).toLowerCase()} has not been checked by anyone.`),
              'Whether the applicant wrote the application and can carry out the work: the interview is evidence, not proof.',
              'How to weigh the lenses against each other. The system does not rank or combine them.',
              'References, confidential context and anything that cannot be quantified.',
              'The funding decision.',
            ]} />
          </div>
        </Card>
      </div>
      {Private}
    </div>
  );
}
