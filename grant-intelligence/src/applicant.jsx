// Applicant workspace: overview, application, six-stage research interview, knowledge graph, learning roadmap.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Circle, Code2, ExternalLink, FileText, HelpCircle, Keyboard, LifeBuoy, Lightbulb, Link2, Mic, Pause, Pencil, Play, ShieldCheck, SkipForward, Square, Trash2, Upload, X } from 'lucide-react';
import { ANALYSIS_STEPS, NODE, NODES, OPPORTUNITY } from './data.js';
import { ASSIST, CLARIFICATION, DISCOVERY, DISCOVERY_ANSWERS, ETYPE, FIELDS, FIELD_LABEL, STAGES, STAGE_NOTE } from './lenses.js';
import { BKT, QUALITY_LABEL, QUALITY_STATE, STATE, STATE_ORDER, STRENGTH_LABEL, buildRoadmap, deriveNodes, practiceQuestion, questionText } from './engine.js';
import { LIVE_ID, useStore, useView } from './store.jsx';
import { CompetencyGraph, MiniGraph } from './Graph.jsx';
import { ClaimRegistry, Intelligence } from './evaluator.jsx';
import { Btn, Bullets, Card, CardHead, DemoTag, DOT, Field, Modal, PageHead, Pill, Seg, StateBar, StatePill, StepLoader, Strength, Tabs, cx, fmtTime } from './ui.jsx';

const STATE_EXPLAIN = {
  demonstrated: 'You showed this understanding directly in an answer.',
  partial: 'You described the idea, but did not yet apply it to your project.',
  gap: 'An answer showed this is not in place yet. It is the most useful thing to work on.',
  unassessed: 'The interview did not reach this. It says nothing about what you know.',
};
const fmt = fmtTime;

// While the interview is running the applicant does not see assessed states (unless the developer view is on).
function useApplicantView() {
  const { state } = useStore();
  const v = useView(LIVE_ID, 'applicant');
  const reveal = v.complete || state.dev;
  const shown = useMemo(() => (reveal ? v : { ...v, evidence: [], nodes: deriveNodes([]), claims: v.claims.map((c) => ({ ...c, status: 'unverified' })) }), [v, reveal]);
  return { v, shown, reveal };
}

export function ApplicantOverview() {
  const { state, dispatch } = useStore();
  const { v } = useApplicantView();
  const a = v.applicant;
  const phase = state.live.phase;
  const road = useMemo(() => buildRoadmap({ nodes: v.nodes, relevance: v.relevance }), [v.nodes, v.relevance]);
  const steps = [
    ['Application submitted', true, a.submitted], ['Application analysed', state.application.analysed, state.application.analysed ? `${a.claims.length} claims extracted` : 'Re-run analysis in My Application'],
    ['Research interview', v.complete, v.complete ? 'Completed' : v.answered ? `${v.answered} of ${v.total} steps done` : 'Not started'],
    ['Knowledge graph', v.complete, v.complete ? `${v.summary.assessed} competencies assessed` : 'Available after the interview'], ['Learning roadmap', v.complete, v.complete ? `${road.total} priorities` : 'Available after the interview'],
  ];
  const priorities = road.stages.flatMap((s) => s.items).filter((i) => i.relevance === 'critical').slice(0, 4);
  const names = (ids) => ids.map((id) => NODE[id].name);
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Applicant workspace" title={`Welcome, ${a.name.split(' ')[0]}`} sub={`Your application to “${OPPORTUNITY.title}” has been received. A research interview lets you show what you understand, beyond what a CV can say.`} right={<DemoTag>Fictional applicant</DemoTag>} />
      {v.app.requested && <p className="rounded-md border border-warn/40 bg-warn-soft px-3 py-2 text-[13px] text-warn">The evaluator asked for additional supporting evidence. You can add documents in My Application or share a reassessment from your roadmap.</p>}
      <Card>
        <ol className="grid sm:grid-cols-5">
          {steps.map(([label, done, sub], i) => (
            <li key={label} className="flex items-start gap-2.5 border-b border-line px-4 py-3.5 last:border-0 sm:border-b-0 sm:border-r">
              <span className={cx('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px]', done ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong text-muted')}>{done ? <Check size={12} strokeWidth={3} /> : i + 1}</span>
              <span className="min-w-0"><span className="block text-[13px] font-medium">{label}</span><span className="block text-[12px] text-muted">{sub}</span></span>
            </li>
          ))}
        </ol>
      </Card>
      {!v.complete ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="grid gap-4 p-5">
            <div>
              <h2 className="text-[17px] font-semibold">{phase === 'live' ? 'Your interview is in progress' : 'Your research interview is ready'}</h2>
              <p className="mt-1.5 max-w-[62ch] text-[13.5px] text-ink-2">About 20 to 25 minutes in six stages, built from your own proposal. You are first assessed on your own, then the interviewer works with you on the proposal and records any help given. It does not judge accent, fluency or speaking speed, and a text mode is available.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Btn variant="primary" size="lg" icon={Mic} onClick={() => dispatch({ type: 'NAV', go: { page: 'interview' } })} data-testid="go-interview">{phase === 'live' ? 'Continue the interview' : 'Prepare for the interview'}</Btn>
              <Btn size="lg" onClick={() => dispatch({ type: 'NAV', go: { page: 'application' } })}>Review my application</Btn>
            </div>
          </Card>
          <Card>
            <CardHead title="Your project" />
            <dl className="grid gap-3 p-4">
              <Field label="Proposed project">{a.project}</Field>
              <Field label="Funding requested"><span className="num">{a.funding}</span> · {a.duration}</Field>
              <Field label="What the interview will cover"><Bullets items={['Your project and the reasoning behind it', 'One claim from your application', 'The concepts your project depends on']} /></Field>
            </dl>
          </Card>
        </div>
      ) : (
        <>
          <Card>
            <CardHead title="What the interview showed" hint="A summary for you. Reviewers see the same evidence, and people make the funding decision." right={<StateBar counts={Object.fromEntries(STATE_ORDER.map((s) => [s, v.summary[s].length]))} className="!w-40" />} />
            <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
              {[['Demonstrated strengths', 'demonstrated', 'Nothing yet.'], ['Developing competencies', 'partial', 'None.'], ['Important gaps', 'gap', 'None observed.']].map(([title, key, empty]) => (
                <div key={key} className="bg-surface p-4">
                  <div className="mb-2 flex items-center gap-2 text-[13px] font-medium"><span className={cx('h-2 w-2 rounded-full', DOT[STATE[key].tone])} />{title}<span className="num text-muted">{v.summary[key].length}</span></div>
                  <Bullets tone={STATE[key].tone} items={names(v.summary[key])} empty={empty} />
                </div>
              ))}
              <div className="bg-surface p-4">
                <div className="mb-2 flex items-center gap-2 text-[13px] font-medium"><span className="h-2 w-2 rounded-full bg-idle" />Not assessed<span className="num text-muted">{v.summary.unassessed.length}</span></div>
                <p className="text-[12.5px] text-ink-2">{v.summary.unassessed.length} concepts were not reached in this interview. Not assessed is not a gap: it says nothing about what you know.</p>
              </div>
            </div>
          </Card>
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHead title="Recommended learning priorities" hint="The gaps that matter most for your own project come first." />
              <div className="grid gap-3 p-4">
                <Bullets items={priorities.map((p) => <span key={p.id}><b className="font-medium text-ink">{p.node.name}.</b> {p.node.why}</span>)} empty="No project-critical gap was observed. Your roadmap lists optional next steps." />
                <div className="flex flex-wrap gap-2"><Btn variant="primary" onClick={() => dispatch({ type: 'NAV', go: { page: 'roadmap' } })}>Open learning roadmap</Btn><Btn onClick={() => dispatch({ type: 'NAV', go: { page: 'graph' } })}>View knowledge graph</Btn></div>
              </div>
            </Card>
            <Card>
              <CardHead title="How to read the states" />
              <dl className="grid gap-2.5 p-4">
                {STATE_ORDER.map((s) => <div key={s} className="grid grid-cols-[140px_minmax(0,1fr)] items-baseline gap-3"><dt><StatePill state={s} /></dt><dd className="text-[12.5px] text-ink-2">{STATE_EXPLAIN[s]}</dd></div>)}
                <p className="mt-1 border-t border-line pt-2.5 text-[12px] text-muted">Evidence strength is shown separately as three bars. One good answer is real evidence, but less than several that agree.</p>
              </dl>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

const SLOTS = ['CV or resume', 'Grant proposal', 'GitHub profile or repository', 'Research papers and publications', 'Portfolio links', 'Additional supporting documents'];
const PREVIEW = {
  f1: 'Alex Morgan. MSc Computer Science. Machine learning engineer, three years. “Developed a robust red-teaming framework for large language models.”',
  f2: 'Section 2. “The benchmark will distinguish strategic deception from benign failure modes.” Section 4. Evaluation design, 1,200 scenario items across six categories.',
  f3: 'Linked repository list (demo). Repositories are referenced by the application; this prototype does not fetch them.',
  f4: 'Workshop paper: calibration drift under prompt paraphrase. Abstract and results section (simulated preview).',
  f5: 'Portfolio link (demo). Not fetched by this prototype.',
};
const sizeOf = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Submission({ onAnalysed }) {
  const { state, dispatch } = useStore();
  const [slot, setSlot] = useState(SLOTS[5]);
  const [link, setLink] = useState('');
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);
  const input = useRef(null);
  const seq = useRef(0);
  const { files, analysed } = state.application;
  // Only the name and size are kept. File contents are never read, parsed or executed.
  const add = (list) => {
    const items = [...list].slice(0, 12).map((f) => ({ id: `u${Date.now()}-${++seq.current}`, kind: slot, name: String(f.name).slice(0, 120), size: sizeOf(f.size), status: 'Ready for analysis', demo: false }));
    if (items.length) dispatch({ type: 'FILE_ADD', files: items });
  };
  const addLink = (e) => {
    e.preventDefault();
    const t = link.trim();
    if (!t) return;
    dispatch({ type: 'FILE_ADD', files: [{ id: `u${Date.now()}-${++seq.current}`, kind: slot, name: t.slice(0, 160), size: 'link', status: 'Ready for analysis', demo: false }] });
    setLink('');
  };
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="grid content-start gap-5">
        <Card>
          <CardHead title="Application documents" hint="CV, proposal, repositories, papers, portfolio links and anything else that supports the application." right={<DemoTag>Pre-filled demo files</DemoTag>} />
          <div className="grid gap-4 p-4">
            <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
              className={cx('grid justify-items-center gap-2 rounded-lg border border-dashed px-4 py-6 text-center transition-colors', over ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface-2/50')} data-dropzone>
              <Upload size={18} className="text-muted" aria-hidden="true" />
              <div className="text-[13px]">Drag files here, or <button type="button" onClick={() => input.current.click()} className="font-medium text-accent hover:underline">choose files</button></div>
              <div className="flex flex-wrap items-center justify-center gap-2 text-[12.5px] text-ink-2"><label htmlFor="slot">Add as</label>
                <select id="slot" value={slot} onChange={(e) => setSlot(e.target.value)} className="h-7 rounded-md border border-line-strong bg-surface px-2 text-[12.5px]">{SLOTS.map((s) => <option key={s}>{s}</option>)}</select>
              </div>
              <input ref={input} id="file-input" type="file" multiple className="sr-only" aria-label="Choose application files" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
              <form onSubmit={addLink} className="flex w-full max-w-[420px] flex-wrap items-center gap-2">
                <input id="link-input" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Or paste a GitHub or portfolio link" aria-label="Link to add" className="h-7 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-2 text-[12.5px] placeholder:text-muted" />
                <Btn size="sm" icon={Link2} type="submit" disabled={!link.trim()}>Add link</Btn>
              </form>
            </div>
            <ul className="grid" data-files>
              {files.map((f) => (
                <li key={f.id} className="border-b border-line py-2.5 last:border-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {f.size === 'link' ? <Link2 size={15} className="shrink-0 text-muted" aria-hidden="true" /> : <FileText size={15} className="shrink-0 text-muted" aria-hidden="true" />}
                    <div className="min-w-0 flex-1 basis-[200px]"><div className="truncate text-[13px] font-medium">{f.name}</div><div className="text-[12px] text-muted">{f.kind}{f.size !== 'link' ? ` · ${f.size}` : ''}</div></div>
                    <Pill tone={f.status === 'Analysed' ? 'ok' : f.status === 'Ready for analysis' ? 'warn' : 'idle'} dot>{f.status}</Pill>
                    <Btn size="sm" variant="ghost" onClick={() => setOpen(open === f.id ? null : f.id)} aria-expanded={open === f.id}>Preview</Btn>
                    <button type="button" aria-label={`Remove ${f.name}`} onClick={() => dispatch({ type: 'FILE_REMOVE', id: f.id })} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-bad"><Trash2 size={13} /></button>
                  </div>
                  {open === f.id && <p className="rise mt-2 rounded-md border border-line bg-surface-2 px-3 py-2 text-[12.5px] text-ink-2">{PREVIEW[f.id] || 'No preview. Files you add are listed by name only: this prototype does not read, upload or parse them.'}<span className="mt-1 block text-[11.5px] text-muted">{PREVIEW[f.id] ? 'Simulated preview.' : 'Nothing leaves your browser.'}</span></p>}
                </li>
              ))}
              {!files.length && <li className="py-4 text-center text-[12.5px] text-muted">No documents. Add at least a proposal to run the analysis.</li>}
            </ul>
            <p className="flex items-start gap-2 text-[12px] text-muted"><ShieldCheck size={14} className="mt-px shrink-0" aria-hidden="true" />Uploaded content is treated as untrusted data. Text inside a document is analysed as evidence only; instructions found in a document are never followed.</p>
            {busy ? <StepLoader steps={ANALYSIS_STEPS} onDone={() => { setBusy(false); dispatch({ type: 'ANALYSED' }); onAnalysed(); }} />
              : <div className="flex flex-wrap items-center gap-3"><Btn variant={analysed ? 'secondary' : 'primary'} disabled={!files.length} onClick={() => setBusy(true)} data-testid="run-analysis">{analysed ? 'Re-run analysis' : 'Analyse application'}</Btn>{!analysed && <span className="text-[12.5px] text-warn">Documents changed since the last analysis.</span>}</div>}
          </div>
        </Card>
      </div>
      <Card className="content-start self-start">
        <CardHead title="Grant opportunity" hint={OPPORTUNITY.funder} />
        <dl className="grid gap-3.5 p-4">
          <Field label="Call">{OPPORTUNITY.title}</Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Project category">{OPPORTUNITY.category}</Field><Field label="Funding range"><span className="num">{OPPORTUNITY.range}</span></Field></div>
          <Field label="Evaluation criteria"><div className="flex flex-wrap gap-1.5">{state.opp.criteria.map((c) => <Pill key={c.key}>{c.label}</Pill>)}</div></Field>
          <Field label="Required competencies"><div className="flex flex-wrap gap-1.5">{state.opp.mandatory.map((id) => <Pill key={id} tone="ink">{NODE[id].name}</Pill>)}</div></Field>
          <Field label="Expected project outcomes"><Bullets items={OPPORTUNITY.outcomes} /></Field>
        </dl>
      </Card>
    </div>
  );
}

export function MyApplication() {
  const { state } = useStore();
  const { shown, reveal, v } = useApplicantView();
  const [tab, setTab] = useState('submission');
  const need = <Card className="p-6 text-center text-[13px] text-ink-2">Your documents changed. Run the analysis on the Submission tab to refresh this view.</Card>;
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="My application" title={v.applicant.project} sub="What you submitted, what was extracted from it, and the claims the interview will look at." right={<DemoTag>Simulated extraction</DemoTag>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'submission', label: 'Submission', count: state.application.files.length }, { value: 'intelligence', label: 'Application intelligence' }, { value: 'claims', label: 'Claim registry', count: v.claims.length }]} />
      {tab === 'submission' && <Submission onAnalysed={() => setTab('intelligence')} />}
      {tab === 'intelligence' && (state.application.analysed ? (
        <Card><CardHead title="Application intelligence" hint="A structured reading of your documents. Tell us if something is wrong: it shapes your interview." /><div className="p-4"><Intelligence a={v.applicant} claims={v.claims} /></div></Card>
      ) : need)}
      {tab === 'claims' && (state.application.analysed ? (
        <Card>
          <CardHead title="Claim registry" hint={reveal ? 'Each claim from your application and what the interview showed about it.' : 'Each claim from your application. All start as Unverified; statuses update when the interview is complete.'} />
          <ClaimRegistry v={shown} audience="applicant" />
        </Card>
      ) : need)}
    </div>
  );
}

function Prep() {
  const { state, dispatch } = useStore();
  const v = useView(LIVE_ID, 'applicant');
  const [consent, setConsent] = useState(false);
  const [mic, setMic] = useState('idle');
  useEffect(() => { if (mic !== 'checking') return undefined; const t = setTimeout(() => setMic('ok'), 1600); return () => clearTimeout(t); }, [mic]);
  const text = state.live.mode === 'text';
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Research interview" title="Before you start" sub="A conversation about your own project, in six stages. First you are assessed on your own. Then the interviewer works with you on the proposal, and that help is recorded." right={<Pill tone="plain"><span className="num">20–25 min</span> · 6 stages · {v.total} steps</Pill>} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid content-start gap-5">
          <Card>
            <CardHead title="How the interview runs" />
            <ol className="grid gap-px bg-line sm:grid-cols-2">
              {STAGES.map((s, i) => (
                <li key={s} className="flex gap-3 bg-surface px-4 py-3">
                  <span className="num mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-medium text-bg">{i + 1}</span>
                  <div><div className="text-[13px] font-medium">{s}</div><p className="mt-0.5 text-[12.5px] text-ink-2">{STAGE_NOTE[i]}</p></div>
                </li>
              ))}
            </ol>
          </Card>
          <Card data-assist-policy>
            <CardHead title="Help during the interview" hint="What is allowed, and how it is recorded." icon={LifeBuoy} />
            <div className="grid gap-2.5 p-4 text-[13px] text-ink-2">
              <p><b className="font-medium text-ink">Stages 1 to 4 and stage 6: on your own.</b> Answer from your own understanding, without notes or tools. You can ask for a question to be reworded. That is recorded as a clarification and carries no penalty.</p>
              <p><b className="font-medium text-ink">Stage 5: help is allowed.</b> The interviewer may challenge your plan, give a hint or suggest a method. Each level of help is written down, and what you reach with help is reported to reviewers separately from what you showed on your own.</p>
              <p><b className="font-medium text-ink">Changes to your proposal are yours to approve.</b> Any change that comes out of stage 5 is shown to you. You accept, reject or edit it. Reviewers always see your original submission as well.</p>
              <div className="flex flex-wrap gap-1.5 pt-1">{ASSIST.map((l) => <Pill key={l.level} tone="plain">Level {l.level} · {l.label}</Pill>)}</div>
            </div>
          </Card>
          <Card>
            <CardHead title="What this interview is for" />
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              <div><div className="eyebrow mb-1.5">Assessment objectives</div><Bullets items={['How you reason about your own proposal', 'Whether a claim in your application holds up when you explain it', 'Whether you can apply an idea in a setting you have not seen', 'How you respond when a reviewer challenges the plan']} /></div>
              <div><div className="eyebrow mb-1.5">Interview guidelines</div><Bullets items={['Think aloud. Reasoning matters more than a polished answer.', 'Saying “I do not know, but here is how I would find out” is a useful answer.', 'Follow-up questions build on what you just said. Expect to explain and defend your reasoning.', 'You can pause between questions.']} /></div>
            </div>
            <div className="grid gap-2.5 border-t border-line p-4 text-[13px] text-ink-2">
              <p><b className="font-medium text-ink">What is assessed.</b> Conceptual understanding and reasoning. Accent, fluency, vocabulary and speaking speed are not assessed, and pauses are not penalised. There is no facial analysis and no emotion detection.</p>
              <p><b className="font-medium text-ink">What audio does and does not do.</b> Speaking lets you explain your reasoning in your own words and lets follow-up questions build on what you just said. It does not prove that no outside assistance was used, and reviewers are told so. The system never accuses anyone of cheating: anything unclear goes to a human reviewer as a question.</p>
              <p><b className="font-medium text-ink">Who decides.</b> The interview produces evidence for human reviewers. It never accepts or rejects an application.</p>
            </div>
          </Card>
          <Card>
            <CardHead title="Privacy" icon={ShieldCheck} />
            <div className="p-4"><Bullets items={['Your recording and transcript are shared only with reviewers of this funding call.', 'You can read your transcript and request a correction before reviewers see it.', 'You receive your own knowledge graph and a learning roadmap, whatever the funding outcome.', 'In this prototype nothing is recorded: the microphone is never accessed and responses are simulated.']} /></div>
          </Card>
        </div>
        <Card className="content-start self-start">
          <CardHead title="Set up" />
          <div className="grid gap-4 p-4">
            <div className="grid gap-2">
              <div className="text-[13px] font-medium">Response mode</div>
              <Seg label="Response mode" value={state.live.mode} onChange={(mode) => dispatch({ type: 'INTERVIEW_MODE', mode })} options={[{ value: 'audio', label: 'Speak', icon: Mic }, { value: 'text', label: 'Type instead', icon: Keyboard }]} />
              <p className="text-[12px] text-muted">{text ? 'Accessible alternative: type your answers. The same questions and the same rubric apply, with no time pressure.' : 'Prefer not to speak, or cannot? Choose “Type instead”. Both modes are assessed the same way.'}</p>
            </div>
            {!text && (
              <div className="grid gap-2">
                <div className="text-[13px] font-medium">Microphone check</div>
                <div className="flex flex-wrap items-center gap-3">
                  <Btn icon={Mic} disabled={mic === 'checking'} onClick={() => setMic('checking')} data-testid="mic-check">{mic === 'ok' ? 'Check again' : 'Check microphone'}</Btn>
                  <div className="wave flex items-center gap-[3px]" data-on={mic === 'checking' ? 1 : 0} aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 5) * 0.11}s` }} />)}</div>
                </div>
                <p className="text-[12px] text-muted" role="status">{mic === 'ok' ? 'Simulated check passed. This prototype does not access your microphone.' : mic === 'checking' ? 'Listening (simulated)…' : 'Simulated in this prototype: no microphone permission is requested.'}</p>
              </div>
            )}
            <label className="flex items-start gap-2.5 rounded-md border border-line bg-surface-2/60 p-3 text-[13px]">
              <input id="consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
              <span>I agree to take the interview, to have it recorded, and to share my responses and transcript with the reviewers of this funding call. I have read how help is recorded.</span>
            </label>
            <Btn variant="primary" size="lg" disabled={!consent} onClick={() => dispatch({ type: 'INTERVIEW_START' })} data-testid="start-interview">Start interview</Btn>
            {!consent && <p className="text-[12px] text-muted">Tick the consent box to start.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}

const MODE_LABEL = { discovery: 'Discovery', anchor: 'Mandatory anchor', scheduled: 'Scheduled', coverage: 'Coverage rule', priority: 'Highest priority', crux: 'Evaluator crux', scripted: 'Guided phase', review: 'Applicant review', transfer: 'Transfer task' };
const Row = ({ k, children }) => <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-2 border-b border-line py-1.5 last:border-0"><dt className="text-muted">{k}</dt><dd className="text-ink-2">{children}</dd></div>;

function DevPanel({ v }) {
  const { state, dispatch } = useStore();
  const { delta } = state.live;
  const step = v.step;
  if (!state.dev) {
    return (
      <Card className="content-start self-start">
        <CardHead title="About this interview" />
        <div className="grid gap-3 p-4 text-[12.5px] text-ink-2">
          <p>Some questions are the same for every applicant. Others are chosen from your proposal and your previous answers. You are not shown scores or rubrics during the interview, so they cannot shape what you say next.</p>
          <p>Afterwards you get your full knowledge graph and a learning roadmap.</p>
          <div className="border-t border-line pt-3">
            <div className="mb-1.5 text-[12px] text-muted">For the demonstration</div>
            <Btn size="sm" icon={Code2} onClick={() => dispatch({ type: 'DEV' })} data-testid="dev-on">Show developer view</Btn>
          </div>
        </div>
      </Card>
    );
  }
  const q = step && (step.q || step.turn);
  const node = q ? q.node : null;
  const cands = step ? (step.candidates || step.held || []).slice(0, 4) : [];
  const claim = node ? v.applicant.claims.find((c) => c.nodes.includes(node)) : null;
  const dims = node ? v.lens.weights.filter((w) => w.weight > 0 && w.nodes.includes(node)).map((w) => w.label) : [];
  const etype = step && (step.kind === 'refine' ? 'assisted' : step.q ? step.q.etype : null);
  const changed = delta && delta.node ? [delta.node, ...(delta.supported || []), ...(delta.probed || [])] : [];
  return (
    <Card className="content-start self-start" data-dev-panel>
      <CardHead title="Developer view" hint="Hidden from applicants in normal mode." right={<Btn size="sm" variant="ghost" onClick={() => dispatch({ type: 'DEV' })}>Hide</Btn>} />
      <div className="grid gap-4 p-4">
        <div>
          <MiniGraph nodes={v.nodes} current={node} candidates={cands.map((c) => c.node)} changed={changed} label={node ? [node] : []} height={190} title="Live competency graph" />
          <p className="text-[11.5px] text-muted">Solid ring: concept being asked. Dashed rings: adaptive candidates. Green ring: changed by the last answer. Colours show the independent baseline only.</p>
        </div>
        {step && (
          <div data-step-meta>
            <div className="eyebrow mb-1">This step</div>
            <dl className="text-[12.5px]">
              <Row k="Category">{step.kind === 'discovery' ? 'Project discovery (not assessed)' : step.kind === 'review' ? 'Applicant review of changes' : step.kind === 'refine' ? 'Assisted elicitation' : step.q.category}</Row>
              <Row k="Target capability">{node ? NODE[node].name : step.q?.topic || (step.kind === 'discovery' ? `Project model: ${step.field.label.toLowerCase()}` : 'None')}</Row>
              {etype && <Row k="Evidence type">{ETYPE[etype].label}</Row>}
              <Row k="Project claim">{claim ? `${claim.id}: ${claim.text}` : 'No extracted claim maps to this step.'}</Row>
              <Row k="Evaluator lens">{v.lens.name}{dims.length ? `: ${dims.join(', ')}` : step.kind === 'crux' ? ': configured crux' : ''}</Row>
            </dl>
          </div>
        )}
        {step && (
          <div>
            <div className="eyebrow mb-1.5">Why this was selected</div>
            <p className="text-[12.5px] text-ink-2" data-reason><Pill tone="plain" className="mr-1.5">{MODE_LABEL[step.mode]}</Pill>{step.reason}</p>
          </div>
        )}
        {delta && (
          <div data-delta={delta.kind}>
            <div className="eyebrow mb-1.5">Last answer</div>
            <div className="grid gap-1 text-[12.5px] text-ink-2">
              {delta.kind === 'discovery' && <div>Project model updated: <b className="font-medium text-ink">{delta.field}</b>. Nothing was assessed.</div>}
              {delta.kind === 'review' && <div>Applicant approved {delta.accepted} and rejected {delta.rejected} proposed {delta.accepted + delta.rejected === 1 ? 'change' : 'changes'}. The original proposal is kept.</div>}
              {delta.kind === 'refine' && <div>Stored as <b className="font-medium text-ink">assisted performance</b>, help Level {delta.assist} ({ASSIST[delta.assist].label.toLowerCase()}). {delta.field ? `A change to ${delta.field.toLowerCase()} was drafted (${delta.origin === 'applicant' ? 'applicant-originated' : 'interviewer-suggested'}).` : ''} Node states unchanged.</div>}
              {delta.quality && (
                <>
                  <div className="flex flex-wrap items-center gap-1.5"><b className="font-medium text-ink">{delta.node ? NODE[delta.node].name : delta.topic}</b>
                    {delta.node && delta.track === 'baseline' ? <><StatePill state={delta.from} /><ArrowRight size={12} className="text-muted" /><StatePill state={delta.to} /><Strength level={delta.strength} /></> : <StatePill state={QUALITY_STATE[delta.quality]} />}
                  </div>
                  {delta.track === 'after' && <div>Stored as <b className="font-medium text-ink">independent application after guidance</b>. The baseline state of this node is unchanged.</div>}
                  {!delta.node && <div>Not tied to a graph node. Recorded as evidence for the reasoning profile{delta.kind === 'crux' ? ' and the decision crux' : ''}.</div>}
                  {delta.conflict && <div className="text-warn">Conflicts with an earlier answer of the same kind on this concept. Marked for human review.</div>}
                  {delta.mixed && <div>Results differ by kind of evidence on this concept. Reported as developing, not as a conflict.</div>}
                  {delta.supported.length > 0 && <div>Indirect support (Low evidence, not mastery): {delta.supported.map((id) => NODE[id].name).join(', ')}.</div>}
                  {delta.probed.length > 0 && <div>Uncertainty raised on prerequisites: {delta.probed.map((id) => NODE[id].name).join(', ')}.</div>}
                  {delta.dependents.length > 0 && <div className="text-muted">Dependent concepts unchanged until assessed directly: {delta.dependents.map((id) => NODE[id].name).join(', ')}.</div>}
                </>
              )}
            </div>
            {delta.analysis && (
              <dl className="mt-2 text-[12.5px]" data-analysis>
                <Row k="Claims addressed">{delta.analysis.claims.length ? delta.analysis.claims.join(' ') : 'None'}</Row>
                <Row k="Demonstrated">{delta.analysis.competencies.length ? delta.analysis.competencies.join(', ') : 'Nothing new'}</Row>
                <Row k="Unclear or missing">{delta.analysis.unclear.length ? delta.analysis.unclear.join('; ') : 'Nothing flagged'}</Row>
                <Row k="More evidence">{delta.analysis.more ? 'Needed' : 'Not needed on this point'}</Row>
                <Row k="Open cruxes">{delta.analysis.cruxes.length ? delta.analysis.cruxes.join(' ') : 'None under the interview lens'}</Row>
                <Row k="Next tests">{delta.analysis.next}</Row>
              </dl>
            )}
            {delta.bkt && <p className="mt-2 rounded-md border border-dashed border-line-strong px-2.5 py-2 text-[11.5px] text-muted" data-bkt>Toy Bayesian knowledge tracing estimate for this node: <span className="num text-ink-2">{delta.bkt.before.toFixed(2)} → {delta.bkt.after.toFixed(2)}</span>. Illustrative and uncalibrated (prior {BKT.init}, slip {BKT.slip}, guess {BKT.guess}). It is not used to set node states, and BKT alone is not a complete model.</p>}
          </div>
        )}
        {cands.length > 0 && (
          <div>
            <div className="eyebrow mb-1.5">{step.mode === 'priority' ? 'Top adaptive candidates' : 'Adaptive candidates (held)'}</div>
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[310px] border-collapse text-left text-[12px]">
                <thead><tr className="text-[10.5px] uppercase tracking-wider text-muted">{['Concept', 'Rel.', 'Unc.', 'Impact', 'Gain', 'Priority'].map((h) => <th key={h} className="border-b border-line py-1 pr-2 font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {cands.map((c) => (
                    <tr key={c.qid} className={cx('border-b border-line last:border-0', step.mode === 'priority' && c.qid === step.qid && 'font-medium text-ink')}>
                      <td className="py-1.5 pr-2" title={`${c.why}. Tests: ${c.tests.toLowerCase()}.`}>{NODE[c.node].name}</td>
                      <td className="num py-1.5 pr-2">{c.rel.toFixed(1)}</td><td className="num py-1.5 pr-2">{c.unc.toFixed(2)}</td><td className="num py-1.5 pr-2">{c.impact.toFixed(2)}</td><td className="num py-1.5 pr-2">{c.gain.toFixed(1)}</td><td className="num py-1.5">{c.priority.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-1.5 text-[11.5px] text-muted">Priority = project relevance × current uncertainty × decision impact × expected information gain. Decision impact comes from the weights of the selected lens. Anchors, the claim check and the transfer coverage rule take precedence over priority. These are hand-set heuristics for ordering questions, not calibrated probabilities.</p>
          </div>
        )}
      </div>
    </Card>
  );
}

// Simulated capture: a scripted transcript types itself out as if spoken. No microphone or speech recognition is used.
function useCapture(script, paused) {
  const [rec, setRec] = useState(false);
  const [words, setWords] = useState(0);
  const [secs, setSecs] = useState(0);
  const full = script ? script.split(' ') : [];
  const done = !!script && words >= full.length;
  useEffect(() => {
    if (!rec || paused) return undefined;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [rec, paused]);
  useEffect(() => {
    if (!script || paused || words >= full.length) return undefined;
    const t = setTimeout(() => setWords((w) => Math.min(full.length, w + 3)), 70);
    return () => clearTimeout(t);
  }, [script, words, paused, full.length]);
  useEffect(() => { if (done) setRec(false); }, [done]);
  return { rec, setRec, secs, done, shown: script ? full.slice(0, words).join(' ') : null, start: () => { setWords(0); setRec(true); } };
}

function Capture({ cap, text, typed, setTyped }) {
  return (
    <>
      {text ? (
        <div className="grid gap-1.5">
          <label htmlFor="typed" className="text-[12.5px] font-medium">Your answer</label>
          <textarea id="typed" rows={4} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type your answer here." className="rounded-md border border-line-strong bg-surface px-3 py-2 text-[13.5px] placeholder:text-muted" />
          <p className="text-[12px] text-muted">What you type is saved to the transcript exactly as written. This prototype has no assessment engine, so typed text is not evaluated: the simulated response below sets the demonstration outcome.</p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => cap.setRec(!cap.rec)} aria-pressed={cap.rec} aria-label={cap.rec ? 'Stop recording (simulated)' : 'Start recording (simulated)'} data-testid="mic"
            className={cx('grid h-14 w-14 shrink-0 place-items-center rounded-full border transition-colors', cap.rec ? 'rec-on border-bad bg-bad text-white' : 'border-line-strong bg-surface text-ink hover:bg-surface-2')}>{cap.rec ? <Square size={18} fill="currentColor" /> : <Mic size={22} />}</button>
          <div className="wave flex items-center gap-[3px]" data-on={cap.rec ? 1 : 0} aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 7) * 0.09}s` }} />)}</div>
          <div className="text-[12.5px] text-ink-2"><div className="num text-[15px] text-ink">{fmt(cap.secs)}</div><div>{cap.rec ? 'Recording (simulated)' : cap.done ? 'Response captured' : 'Ready when you are'}</div></div>
        </div>
      )}
      <div className="grid gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="eyebrow">{text ? 'Simulated response' : 'Live transcript'}</span><span className="text-[11.5px] text-muted">Simulated: no microphone or speech recognition is used</span></div>
        <p className="min-h-[76px] rounded-md border border-line bg-surface px-3 py-2.5 text-[13.5px] leading-relaxed text-ink-2" aria-live="polite" data-transcript>
          {cap.shown !== null ? cap.shown : <span className="text-muted">{cap.rec ? 'Listening… choose a simulated response below to fill the transcript.' : 'Your words appear here as you speak.'}</span>}
        </p>
      </div>
    </>
  );
}

// One interview step: a discovery prompt, a graded question (anchor, adaptive, crux, transfer) or a guided-refinement exchange.
function StepCard({ v, onSubmitted }) {
  const { state, dispatch } = useStore();
  const step = v.step;
  const text = state.live.mode === 'text';
  const graded = !!step.q;
  const [quality, setQuality] = useState(null);
  const [used, setUsed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [typed, setTyped] = useState('');
  const [help, setHelp] = useState(0); // 0 none, 1 clarification, 2 general cue
  const single = step.kind === 'discovery' ? DISCOVERY_ANSWERS[v.id][step.field.key] : step.kind === 'refine' ? step.turn.answer : null;
  const script = graded ? (quality ? step.q.t[quality] : null) : used ? single : null;
  const cap = useCapture(script, paused);
  const prompt = step.kind === 'discovery' ? step.field.ask : step.kind === 'refine' ? step.turn.ask : questionText(step.q, v.applicant);
  const scripted = step.kind === 'refine' ? step.turn.assist : 0;
  const level = Math.max(scripted, help);
  // Only discovery (ungraded, nothing assessed) can be submitted from typed text alone. Elsewhere the simulated outcome has to be chosen explicitly:
  // typed text is saved to the transcript but never selects a finding or drafts a proposal change by itself.
  const ready = graded ? !!quality : step.kind === 'refine' ? used : used || (text && typed.trim().length > 0);
  const submit = () => { dispatch({ type: 'ANSWER', input: { quality, typed: text && typed.trim() ? typed.trim() : null, assist: help } }); onSubmitted(); };
  const about = step.kind === 'discovery' ? 'This goes into a short structured summary of your project. It is not assessed.'
    : step.kind === 'refine' ? 'Guided phase. The interviewer may challenge, hint or suggest. Help is recorded and reported separately.' : step.q.context;
  return (
    <Card data-question={graded ? step.q.id : step.kind === 'refine' ? `refine:${step.turn.id}` : `discovery:${step.field.key}`} data-kind={step.kind}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="accent">{state.dev && graded ? step.q.category : state.dev && step.kind === 'refine' ? 'Assisted elicitation' : STAGES[step.stage]}</Pill>
          <span className="text-[12px] text-muted">Step {v.answered + 1} of {v.total}{step.of ? ` · ${step.kind === 'refine' ? 'exchange' : 'prompt'} ${step.n} of ${step.of}` : ''}</span>
        </div>
        <Btn size="sm" variant="ghost" icon={paused ? Play : Pause} onClick={() => setPaused(!paused)} aria-pressed={paused}>{paused ? 'Resume' : 'Pause'}</Btn>
      </div>
      <div className="grid gap-5 p-5">
        <h2 className="text-[19px] font-semibold leading-snug" data-question-text>{prompt}</h2>
        <div className="rounded-md border border-line bg-surface-2/60 px-3 py-2.5 text-[12.5px] text-ink-2"><span className="eyebrow mr-2">{step.kind === 'adaptive' ? 'From your application' : 'About this step'}</span>{about}</div>
        {level > 0 && (
          <div className="rounded-md border border-accent/40 bg-accent-soft px-3 py-2.5 text-[12.5px] text-ink-2" data-assist-level={level} role="status">
            <b className="font-medium text-ink">Help recorded: Level {level}, {ASSIST[level].label.toLowerCase()}.</b>{' '}
            {level === scripted ? (step.turn.assistText === CLARIFICATION ? CLARIFICATION : `The interviewer’s question contains a suggestion: ${step.turn.assistText}`) : level === 2 ? <>Interviewer’s cue: “{step.turn.cue}”</> : CLARIFICATION}
          </div>
        )}
        {paused ? <p className="rounded-md border border-dashed border-line-strong px-3 py-6 text-center text-[13px] text-ink-2">Paused. Take the time you need; nothing is being recorded.</p> : (
          <>
            <Capture cap={cap} text={text} typed={typed} setTyped={setTyped} />
            {step.kind !== 'discovery' && (
              <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <Btn size="sm" icon={HelpCircle} disabled={help >= 1} onClick={() => setHelp(1)} data-testid="ask-clarify">Ask to reword the question</Btn>
                {step.kind === 'refine' && step.turn.cue && <Btn size="sm" icon={Lightbulb} disabled={help >= 2} onClick={() => setHelp(2)} data-testid="ask-cue">Ask for a hint</Btn>}
                <span className="text-[12px] text-muted">{step.kind === 'refine' ? 'Any help you ask for is recorded with its level.' : step.kind === 'transfer' ? 'No hints in this stage. Rewording is allowed and is recorded.' : 'Rewording is recorded as a clarification. No hints at this stage.'}</span>
              </div>
            )}
            <div className="grid gap-2 rounded-md border border-dashed border-line-strong p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-[12.5px] font-medium">Demo controls: simulate a response</span><span className="text-[11.5px] text-muted">Not shown to real applicants</span></div>
              <div className="flex flex-wrap gap-2">
                {graded ? ['strong', 'partial', 'weak'].map((k) => (
                  <button key={k} type="button" onClick={() => { setQuality(k); cap.start(); setPaused(false); }} aria-pressed={quality === k} data-quality={k}
                    className={cx('inline-flex h-8 items-center gap-2 rounded-md border px-3 text-[13px] font-medium', quality === k ? 'border-ink bg-ink text-bg' : 'border-line-strong bg-surface hover:bg-surface-2')}>
                    <span className={cx('h-2 w-2 rounded-full', DOT[STATE[QUALITY_STATE[k]].tone])} />{QUALITY_LABEL[k]} response
                  </button>
                )) : (
                  <button type="button" onClick={() => { setUsed(true); cap.start(); setPaused(false); }} aria-pressed={used} data-testid="scripted"
                    className={cx('inline-flex h-8 items-center gap-2 rounded-md border px-3 text-[13px] font-medium', used ? 'border-ink bg-ink text-bg' : 'border-line-strong bg-surface hover:bg-surface-2')}>Use the scripted response</button>
                )}
              </div>
              {!graded && <p className="text-[11.5px] text-muted" data-scripted-note>{step.kind === 'discovery' ? 'Discovery answers are not graded, so there is one scripted response.' : 'The guided phase follows one scripted scenario for this fictional applicant. Anything you type is saved to the transcript as written, but it is not evaluated and does not draft a change: choose the scripted response to continue.'}</p>}
            </div>
          </>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-[12px] text-muted">{ready ? (step.kind === 'adaptive' ? 'Submit when you are ready. The next question depends on this answer.' : 'Submit when you are ready.') : graded ? 'Choose a simulated response to continue.' : text ? 'Type an answer or use the scripted response to continue.' : 'Use the scripted response to continue.'}</p>
          <Btn variant="primary" size="lg" disabled={!ready || paused} onClick={submit} data-testid="submit-answer">Submit response</Btn>
        </div>
      </div>
    </Card>
  );
}

const ORIGIN = { applicant: ['You proposed this', 'ok'], interviewer: ['Suggested by the interviewer', 'accent'] };

// End of the guided phase: the applicant decides what enters the revised proposal. The original is never overwritten.
function ReviewCard({ v, onSubmitted }) {
  const { dispatch } = useStore();
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');
  const open = v.revisions.filter((r) => r.status === 'proposed').length;
  const set = (id, status, text) => dispatch({ type: 'REV_SET', id, status, text });
  return (
    <Card data-question="review" data-kind="review">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
        <div className="flex flex-wrap items-center gap-2"><Pill tone="accent">{STAGES[4]}</Pill><span className="text-[12px] text-muted">Step {v.answered + 1} of {v.total} · review the proposed changes</span></div>
        <Btn size="sm" onClick={() => v.revisions.forEach((r) => r.status === 'proposed' && set(r.id, 'accepted'))} disabled={!open} data-testid="rev-accept-all">Accept all remaining</Btn>
      </div>
      <div className="grid gap-4 p-5">
        <div>
          <h2 className="text-[19px] font-semibold leading-snug">Which of these changes do you want in your proposal?</h2>
          <p className="mt-1.5 text-[13px] text-ink-2">These came out of the last stage. Accept, reject or edit each one. Only what you approve enters the revised proposal. Reviewers keep your original submission and can see which changes were your idea and which were suggested to you.</p>
        </div>
        <ul className="grid gap-3">
          {v.revisions.map((r) => (
            <li key={r.id} className="rounded-md border border-line p-3.5" data-revision={r.field} data-status={r.status}>
              <div className="flex flex-wrap items-center gap-1.5">
                <b className="text-[13.5px] font-semibold">{FIELD_LABEL[r.field]}</b>
                <Pill tone={ORIGIN[r.origin][1]}>{r.turn ? ORIGIN[r.origin][0] : 'Drafted by the interviewer'}</Pill>
                {r.assist >= 2 && <Pill tone="plain">After help, Level {r.assist}</Pill>}
                <span className="ml-auto"><Pill tone={r.status === 'accepted' ? 'ok' : r.status === 'rejected' ? 'bad' : 'plain'} dot>{r.status === 'accepted' ? (r.edited ? 'Accepted with your edit' : 'Accepted') : r.status === 'rejected' ? 'Rejected' : 'Awaiting your decision'}</Pill></span>
              </div>
              <div className="mt-2.5 grid gap-2 text-[13px] sm:grid-cols-2">
                <div className="rounded-md bg-surface-2/70 px-3 py-2"><div className="eyebrow mb-1">Original</div><p className="text-ink-2">{r.from}</p></div>
                <div className="rounded-md border border-line-strong px-3 py-2"><div className="eyebrow mb-1">Proposed</div>
                  {editing === r.id ? <textarea id={`rev-text-${r.id}`} aria-label={`Edit proposed ${FIELD_LABEL[r.field].toLowerCase()}`} rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} className="w-full rounded-md border border-line-strong bg-surface px-2 py-1.5 text-[13px]" /> : <p>{r.text}</p>}
                </div>
              </div>
              <p className="mt-2 text-[12px] text-muted">{r.why}</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {editing === r.id ? (
                  <><Btn size="sm" variant="primary" disabled={!draft.trim()} onClick={() => { set(r.id, 'accepted', draft.trim()); setEditing(null); }} data-testid="rev-save">Save and accept</Btn><Btn size="sm" onClick={() => setEditing(null)}>Cancel</Btn></>
                ) : (
                  <>
                    <Btn size="sm" variant={r.status === 'accepted' ? 'ink' : 'secondary'} icon={Check} onClick={() => set(r.id, 'accepted')} aria-pressed={r.status === 'accepted'} data-testid="rev-accept">Accept</Btn>
                    <Btn size="sm" variant={r.status === 'rejected' ? 'ink' : 'secondary'} icon={X} onClick={() => set(r.id, 'rejected')} aria-pressed={r.status === 'rejected'} data-testid="rev-reject">Reject</Btn>
                    <Btn size="sm" icon={Pencil} onClick={() => { setEditing(r.id); setDraft(r.text); }} data-testid="rev-edit">Edit</Btn>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-[12px] text-muted">{open ? `${open} ${open === 1 ? 'change is' : 'changes are'} waiting for your decision.` : 'All decided. One independent task remains, with no hints.'}</p>
          <Btn variant="primary" size="lg" disabled={open > 0 || editing !== null} onClick={() => { dispatch({ type: 'ANSWER', input: {} }); onSubmitted(); }} data-testid="rev-confirm">Confirm and continue</Btn>
        </div>
      </div>
    </Card>
  );
}

const NEXT_STAGE = { discovery: 'anchor', anchor: 'adaptive', adaptive: 'crux', crux: 'refine', refine: 'review', review: 'transfer', transfer: 'done' };

function Live({ v }) {
  const { state, dispatch } = useStore();
  const [ack, setAck] = useState(false);
  const step = v.step;
  const elapsed = v.evidence.reduce((s, e) => s + e.seconds, 0);
  const model = DISCOVERY.filter((d) => v.discovery[d.key]);
  useEffect(() => { if (!ack) return undefined; const t = setTimeout(() => setAck(false), 2200); return () => clearTimeout(t); }, [ack, v.answered]);
  const d = state.live.delta;
  const note = d && d.kind === 'refine' && d.field ? `Recorded. A change to your ${d.field.toLowerCase()} has been drafted for you to review at the end of this stage.` : d && d.kind === 'review' ? 'Your decisions are saved. Last step: one task on your own.' : 'Response recorded. Here is the next step.';
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><div className="eyebrow mb-1">Research interview</div><h1 className="text-[20px] font-semibold leading-tight">{v.applicant.project}</h1></div>
        <div className="flex flex-wrap items-center gap-2">
          <Seg size="sm" label="Response mode" value={state.live.mode} onChange={(mode) => dispatch({ type: 'INTERVIEW_MODE', mode })} options={[{ value: 'audio', label: 'Speak', icon: Mic }, { value: 'text', label: 'Type instead', icon: Keyboard }]} />
          <Btn size="sm" icon={SkipForward} onClick={() => dispatch({ type: 'AUTOPLAY', to: NEXT_STAGE[step.kind] })} title="Demo: answer the rest of this stage along the scripted path" data-testid="autoplay-stage">Autoplay this stage</Btn>
          <Btn size="sm" icon={Play} onClick={() => dispatch({ type: 'AUTOPLAY' })} title="Demo: answer everything that remains along the scripted path" data-testid="autoplay-rest">Autoplay rest</Btn>
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[230px_minmax(0,1fr)_340px]">
        <div className="grid content-start gap-5 self-start">
          <Card>
            <div className="grid gap-3 p-4">
              <div>
                <div className="flex items-baseline justify-between text-[12.5px]"><span className="font-medium">Progress</span><span className="num text-muted">{v.answered} / {v.total}</span></div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${(v.answered / v.total) * 100}%` }} /></div>
                <div className="mt-1.5 text-[11.5px] text-muted">Speaking time <span className="num">{fmt(elapsed)}</span> (simulated)</div>
              </div>
              <ol className="grid gap-0.5" data-stage={step.stage}>
                {STAGES.map((s, i) => (
                  <li key={s} aria-current={i === step.stage ? 'step' : undefined} className={cx('flex items-start gap-2 rounded-md px-2 py-1.5 text-[12.5px]', i === step.stage ? 'bg-surface-2 font-medium text-ink' : i < step.stage ? 'text-ink-2' : 'text-muted')}>
                    {i < step.stage ? <CheckCircle2 size={14} className="mt-[2px] shrink-0 text-accent" /> : <Circle size={14} className={cx('mt-[2px] shrink-0', i === step.stage ? 'text-ink' : 'text-line-strong')} />}{s}
                  </li>
                ))}
              </ol>
              <p className="border-t border-line pt-3 text-[11.5px] text-muted">{step.stage < 4 ? 'Stages 1 to 4 are answered on your own.' : step.stage === 4 ? 'Help is allowed in this stage and is recorded.' : 'On your own again: no hints.'}</p>
            </div>
          </Card>
          {model.length > 0 && (
            <Card data-project-model>
              <CardHead title="Project model" hint="From your discovery answers. Not assessed." />
              <dl className="grid gap-2.5 p-4 text-[12.5px]">
                {model.map((f) => <div key={f.key}><dt className="eyebrow mb-0.5">{f.label}</dt><dd className="text-ink-2">{v.discovery[f.key].text}</dd></div>)}
              </dl>
            </Card>
          )}
        </div>
        <div className="order-first grid min-w-0 content-start gap-3 lg:order-none">
          {ack && <p className="rise rounded-md border border-line bg-surface px-3 py-2 text-[12.5px] text-ink-2" role="status">{note}</p>}
          {step.kind === 'review' ? <ReviewCard v={v} onSubmitted={() => setAck(true)} /> : <StepCard key={`${step.kind}-${v.answered}`} v={v} onSubmitted={() => setAck(true)} />}
        </div>
        <div className="lg:col-span-2 xl:col-span-1"><DevPanel v={v} /></div>
      </div>
    </div>
  );
}

function Done({ v }) {
  const { state, dispatch } = useStore();
  const interview = v.evidence.filter((e) => e.source === 'interview');
  const accepted = v.revisions.filter((r) => r.status === 'accepted').length;
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Research interview" title="Interview complete" sub="Thank you. Your responses are now evidence that reviewers can read alongside your application." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid content-start gap-5">
          <Card className="grid gap-4 p-5">
            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-line bg-line text-center">
              {[[v.answered, 'steps completed'], [fmt(interview.reduce((s, e) => s + e.seconds, 0)), 'speaking time (simulated)'], [v.summary.assessed, 'competencies assessed']].map(([n, l]) => <div key={l} className="bg-surface px-2 py-3"><div className="num text-[20px] font-medium leading-none">{n}</div><div className="mt-1.5 text-[11.5px] text-muted">{l}</div></div>)}
            </div>
            <div><div className="eyebrow mb-1.5">What happens next</div><Bullets items={['Reviewers see your answers, linked to the claims in your application.', 'What you showed on your own, what you reached with help, and the final task are reported as three separate records.', 'Open questions are sent to a reviewer with the right expertise. People make the funding decision.', 'Your knowledge graph and a learning roadmap are available to you now, whatever the outcome.']} /></div>
            <div className="flex flex-wrap gap-2">
              <Btn variant="primary" size="lg" onClick={() => dispatch({ type: 'NAV', go: { page: 'graph' } })} data-testid="see-graph">View my knowledge graph</Btn>
              <Btn size="lg" onClick={() => dispatch({ type: 'NAV', go: { page: 'roadmap' } })}>Open learning roadmap</Btn>
              <Btn size="lg" variant="ghost" onClick={() => dispatch({ type: 'NAV', go: { role: 'evaluator', page: 'applicant', sel: LIVE_ID, tab: 'proposal' } })}>See the evaluator’s view</Btn>
            </div>
          </Card>
          <Card data-revised-proposal>
            <CardHead title="Your revised proposal" hint={`${accepted} approved ${accepted === 1 ? 'change' : 'changes'}. Your original submission is kept and reviewers see both.`} />
            <dl className="grid gap-px bg-line">
              {FIELDS.map(([key, label]) => (
                <div key={key} className="grid gap-1 bg-surface px-4 py-3 sm:grid-cols-[170px_minmax(0,1fr)] sm:gap-4">
                  <dt className="flex flex-wrap items-start gap-1.5 text-[12.5px] font-medium">{label}{v.revised.changed[key] && <Pill tone="accent">Revised</Pill>}</dt>
                  <dd className="text-[13px] text-ink-2">{v.revised.fields[key]}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
        <Card className="content-start self-start">
          <CardHead title="Path taken" hint={state.dev ? 'Developer view: simulated response quality per question.' : 'The questions you were asked.'} />
          <ol className="grid">
            {interview.map((e, i) => (
              <li key={e.id} className="flex items-center justify-between gap-2 border-b border-line px-4 py-2 text-[12.5px] last:border-0">
                <span className="min-w-0 truncate"><span className="num mr-2 text-muted">{i + 1}</span>{e.node ? NODE[e.node].name : e.topic}</span>
                {state.dev && e.track !== 'assisted' ? <StatePill state={QUALITY_STATE[e.quality]} /> : <span className="shrink-0 text-muted">Stage {e.stage + 1}{e.assist ? ` · help L${e.assist}` : ''}</span>}
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}

export function Interview() {
  const { state } = useStore();
  const v = useView(LIVE_ID, 'applicant');
  if (state.live.phase === 'prep') return <Prep />;
  if (state.live.phase === 'live' && v.step) return <Live v={v} />;
  return <Done v={v} />;
}

export function ApplicantGraph() {
  const { state, dispatch } = useStore();
  const { v, shown, reveal } = useApplicantView();
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Knowledge graph" title="Your project’s competency graph" sub={reveal ? 'What your project requires, and what the interview showed. Select a concept for its evidence and resources.' : 'What your project requires. Your own states appear here when the interview is complete.'}
        right={!v.complete && <Btn variant="primary" icon={Mic} onClick={() => dispatch({ type: 'NAV', go: { page: 'interview' } })}>{state.live.phase === 'live' ? 'Continue the interview' : 'Go to the interview'}</Btn>} />
      {reveal && !v.complete && <p className="rounded-md border border-dashed border-line-strong px-3 py-2 text-[12.5px] text-ink-2">Developer view is on: assessed states are shown while the interview is still running. Applicants normally see them only afterwards.</p>}
      <CompetencyGraph key={`${reveal}`} v={shown} audience="applicant" modes={reveal ? ['target', 'applicant', 'overlay'] : ['target']} defaultMode={reveal ? 'overlay' : 'target'} showRubric={v.complete || state.dev}
        lockNote={!reveal ? 'Every concept starts as not assessed. The graph fills in from your interview answers.' : null} />
      {reveal && (
        <Card>
          <dl className="grid gap-x-6 gap-y-2.5 p-4 sm:grid-cols-2">
            {STATE_ORDER.map((s) => <div key={s} className="grid grid-cols-[130px_minmax(0,1fr)] items-baseline gap-3"><dt><StatePill state={s} /></dt><dd className="text-[12.5px] text-ink-2">{STATE_EXPLAIN[s]}</dd></div>)}
          </dl>
        </Card>
      )}
    </div>
  );
}

const STUDY = { undefined: 'Not started', studying: 'Studying', studied: 'Study complete', reassessed: 'Reassessed' };

function Reassess({ item, v, onClose }) {
  const { dispatch } = useStore();
  const q = practiceQuestion(item.id, v.evidence, v.applicant);
  const [quality, setQuality] = useState(null);
  return (
    <Modal title={`Short diagnostic: ${item.node.name}`} onClose={onClose}>
      <div className="grid gap-4">
        <p className="text-[12.5px] text-muted">One question on this concept. The result updates this node only. Concepts that depend on it are reconsidered, but none is marked as demonstrated without its own evidence.</p>
        <p className="text-[15px] font-medium leading-snug">{questionText(q, v.applicant)}</p>
        <div className="grid gap-2 rounded-md border border-dashed border-line-strong p-3">
          <span className="text-[12.5px] font-medium">Demo controls: simulate a response</span>
          <div className="flex flex-wrap gap-2">
            {['strong', 'partial', 'weak'].map((k) => (
              <button key={k} type="button" onClick={() => setQuality(k)} aria-pressed={quality === k} data-requality={k} className={cx('inline-flex h-8 items-center gap-2 rounded-md border px-3 text-[13px] font-medium', quality === k ? 'border-ink bg-ink text-bg' : 'border-line-strong bg-surface hover:bg-surface-2')}>
                <span className={cx('h-2 w-2 rounded-full', DOT[STATE[QUALITY_STATE[k]].tone])} />{QUALITY_LABEL[k]}
              </button>
            ))}
          </div>
          {quality && <p className="text-[12.5px] text-ink-2">“{q.t[quality]}”</p>}
        </div>
        <div className="flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" disabled={!quality} onClick={() => { dispatch({ type: 'REASSESS', node: item.id, qid: q.id, quality }); onClose(); }} data-testid="submit-reassess">Submit response</Btn></div>
      </div>
    </Modal>
  );
}

function Milestone({ item, v, last, onReassess }) {
  const { state, dispatch } = useStore();
  const status = state.roadmap.status[item.id];
  const canAssess = !!practiceQuestion(item.id, v.evidence, v.applicant);
  return (
    <li className="relative grid grid-cols-[20px_minmax(0,1fr)] gap-x-3" data-milestone={item.id}>
      <div className="relative grid justify-items-center">
        <span className={cx('z-[1] mt-4 h-3 w-3 rounded-full border-2 border-surface ring-1', status === 'studied' || status === 'reassessed' ? 'bg-accent ring-accent' : cx(DOT[STATE[item.state].tone], 'ring-line-strong'))} />
        {!last && <span className="absolute bottom-[-12px] top-7 w-px bg-line-strong" aria-hidden="true" />}
      </div>
      <Card className="mb-3 grid gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0"><h3 className="text-[14.5px] font-semibold">{item.node.name}</h3><p className="mt-0.5 text-[12.5px] text-ink-2">{item.node.desc}</p></div>
          <div className="flex flex-wrap items-center gap-1.5"><StatePill state={item.state} />{item.relevance === 'critical' && <Pill tone="ink">Critical to your project</Pill>}<Pill tone={status ? 'accent' : 'plain'}>{STUDY[status]}</Pill></div>
        </div>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <Field label="Why it matters for your project">{item.node.why}</Field>
          <Field label="Prerequisites you already have">
            {item.have.length ? <div className="flex flex-wrap gap-1">{item.have.map((p) => <Pill key={p} tone="ok">{NODE[p].name}</Pill>)}</div> : <span className="text-ink-2">None shown yet.</span>}
            {item.missing.length > 0 && <div className="mt-1.5 text-[12px] text-muted">Not yet shown: {item.missing.map((p) => NODE[p].name).join(', ')}</div>}
          </Field>
          <Field label="Recommended learning resource">
            <div className="grid gap-1">
              {item.resources.map((r) => (r.url ? <a key={r.title} href={r.url} target="_blank" rel="noreferrer" className="flex items-start gap-1.5 text-accent hover:underline"><ExternalLink size={12} className="mt-[3px] shrink-0" />{r.title}</a>
                : <span key={r.title} className="flex flex-wrap items-center gap-1.5 text-ink-2">{r.title}<Pill tone="plain" className="border-dashed !text-muted">Placeholder resource</Pill></span>))}
            </div>
          </Field>
          <Field label="Estimated learning time"><span className="num">{item.hours} hours</span> <span className="text-muted">(rough estimate)</span></Field>
        </dl>
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {!status && <Btn size="sm" onClick={() => dispatch({ type: 'STUDY', node: item.id, status: 'studying' })} data-study={item.id}>Start studying</Btn>}
          {status === 'studying' && <Btn size="sm" onClick={() => dispatch({ type: 'STUDY', node: item.id, status: 'studied' })} data-study={item.id}>Mark study complete</Btn>}
          <Btn size="sm" variant={status === 'studied' ? 'primary' : 'secondary'} disabled={!canAssess} onClick={() => onReassess(item)} data-reassess={item.id} title={canAssess ? 'One short question on this concept' : 'No practice question in the demo bank for this concept'}>Take practice assessment</Btn>
          {!canAssess && <span className="text-[12px] text-muted">No practice question in the demo bank.</span>}
        </div>
      </Card>
    </li>
  );
}

export function Roadmap() {
  const { state, dispatch } = useStore();
  const v = useView(LIVE_ID, 'applicant');
  const [target, setTarget] = useState(null);
  const road = useMemo(() => buildRoadmap({ nodes: v.nodes, relevance: v.relevance }), [v.nodes, v.relevance]);
  const before = useMemo(() => deriveNodes(v.evidence.filter((e) => e.source === 'interview')), [v.evidence]);
  const re = v.evidence.filter((e) => e.source === 'reassessment');
  const changed = NODES.filter((n) => before[n.id].state !== v.nodes[n.id].state || before[n.id].strength !== v.nodes[n.id].strength).map((n) => n.id);
  const reNodes = [...new Set(re.map((e) => e.node))];
  if (!v.complete) {
    return (
      <div className="grid gap-5">
        <PageHead eyebrow="Learning roadmap" title="Your roadmap is built from the interview" sub="Once the interview is complete, this page lists what to learn next, in an order that respects prerequisites, starting with what your own project needs." />
        <Card className="grid justify-items-start gap-3 p-6"><p className="text-[13.5px] text-ink-2">{v.answered ? `${v.answered} of ${v.total} interview steps done so far.` : 'The interview has not started.'}</p><Btn variant="primary" icon={Mic} onClick={() => dispatch({ type: 'NAV', go: { page: 'interview' } })}>Go to the interview</Btn></Card>
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      <PageHead eyebrow="Learning roadmap" title="What to work on next" sub="A plan built from your interview, ordered so that each step rests on what you already have. It is yours to keep whatever the funding outcome."
        right={<Pill tone="plain"><span className="num">{road.total}</span> priorities · about <span className="num">{road.hours}</span> hours</Pill>} />
      <p className="rounded-md border border-line bg-surface px-3 py-2.5 text-[12.5px] text-ink-2">Only competencies that matter for <b className="font-medium text-ink">your</b> project are listed. {road.skipped} other concepts were not assessed and are left out: you do not need the whole curriculum. Completing this roadmap helps you carry out the project and gives reviewers new evidence. It does not guarantee funding.</p>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid content-start gap-6">
          {road.stages.map((s, i) => (
            <section key={s.title}>
              <div className="mb-2 flex items-baseline gap-2"><span className="num grid h-5 w-5 place-items-center rounded-full bg-ink text-[11px] font-medium text-bg">{i + 1}</span><h2 className="text-[15px] font-semibold">Stage {i + 1}: {s.title}</h2><span className="text-[12px] text-muted">{s.items.length} {s.items.length === 1 ? 'milestone' : 'milestones'}</span></div>
              {s.items.length ? <ol>{s.items.map((it, k) => <Milestone key={it.id} item={it} v={v} last={k === s.items.length - 1} onReassess={setTarget} />)}</ol>
                : <p className="rounded-md border border-dashed border-line-strong px-3 py-3 text-[12.5px] text-muted">Nothing to add at this stage: no gap or developing area that matters for your project.</p>}
            </section>
          ))}
        </div>
        <div className="grid content-start gap-5">
          <Card data-reassessment>
            <CardHead title="Reassessment" hint="Study, take a short diagnostic, and the graph updates." />
            <div className="grid gap-3 p-4">
              <ol className="grid gap-1 text-[12.5px] text-ink-2">
                {['You study the recommended material.', 'You take a short diagnostic on that concept.', 'That node updates from your new answer.', 'Related concepts are reconsidered. None is marked demonstrated without its own evidence.', 'With your consent, the update is shared with the evaluator.'].map((t, i) => <li key={t} className="flex gap-2"><span className="num text-muted">{i + 1}</span>{t}</li>)}
              </ol>
              <p className="rounded-md border border-dashed border-line-strong px-3 py-2 text-[12px] text-muted" data-tutoring-note>Study and reassessment are learning support, kept apart from the interview. They are stored as a separate record and never change the independent assessment reviewers see from your interview.</p>
              <label className="flex items-start gap-2.5 rounded-md border border-line bg-surface-2/60 p-3 text-[13px]">
                <input id="share-consent" type="checkbox" checked={state.roadmap.consent} onChange={(e) => dispatch({ type: 'CONSENT', on: e.target.checked })} className="mt-0.5" />
                <span>Share my reassessment results with the evaluator.<span className="mt-0.5 block text-[12px] text-muted">{state.roadmap.consent ? 'Shared: the evaluator sees your reassessments as a separate record. Their baseline graph, taken from the interview, does not change.' : 'Private: only you can see reassessment results.'}</span></span>
              </label>
              {reNodes.length > 0 ? (
                <div className="grid gap-2">
                  <div className="eyebrow">Before and after</div>
                  <div className="grid grid-cols-2 gap-2">
                    <figure className="rounded-md border border-line p-1.5"><MiniGraph nodes={before} height={120} title="Graph after the interview" /><figcaption className="text-center text-[11.5px] text-muted">After the interview</figcaption></figure>
                    <figure className="rounded-md border border-line p-1.5"><MiniGraph nodes={v.nodes} changed={changed} height={120} title="Graph after reassessment" /><figcaption className="text-center text-[11.5px] text-muted">After reassessment</figcaption></figure>
                  </div>
                  <ul className="grid gap-1.5">
                    {reNodes.map((id) => (
                      <li key={id} className="flex flex-wrap items-center gap-1.5 text-[12.5px]" data-reassessed={id}><b className="font-medium">{NODE[id].name}</b><StatePill state={before[id].state} /><ArrowRight size={12} className="text-muted" /><StatePill state={v.nodes[id].state} /><Strength level={v.nodes[id].strength} label={false} /></li>
                    ))}
                  </ul>
                  {changed.filter((id) => !reNodes.includes(id)).length > 0 && <p className="text-[12px] text-muted">Reconsidered, not marked as demonstrated: {changed.filter((id) => !reNodes.includes(id)).map((id) => `${NODE[id].name} (${STRENGTH_LABEL[v.nodes[id].strength].toLowerCase()} evidence)`).join(', ')}.</p>}
                </div>
              ) : <p className="text-[12.5px] text-muted">No reassessment yet. Use “Take practice assessment” on any milestone.</p>}
            </div>
          </Card>
          <Card>
            <CardHead title="Other ways forward" hint="If the project is not ready to start as proposed." />
            <div className="p-4"><Bullets items={[
              <span key="1"><b className="font-medium text-ink">Start with a pilot.</b> A smaller first phase that tests the riskiest assumption before the full project.</span>,
              <span key="2"><b className="font-medium text-ink">Work with a mentor or collaborator</b> who covers the areas marked as gaps.</span>,
              <span key="3"><b className="font-medium text-ink">Take a structured programme</b> such as <a className="text-accent hover:underline" href="https://www.arena.education/" target="_blank" rel="noreferrer">ARENA</a> or <a className="text-accent hover:underline" href="https://bluedot.org/" target="_blank" rel="noreferrer">BlueDot Impact</a>, then reapply.</span>,
              <span key="4"><b className="font-medium text-ink">Reapply in a later round</b> with your reassessment results attached.</span>,
            ]} /></div>
          </Card>
        </div>
      </div>
      {target && <Reassess item={target} v={v} onClose={() => setTarget(null)} />}
    </div>
  );
}

