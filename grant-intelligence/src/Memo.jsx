// One-page evaluator memo in ten sections. Built entirely from the shared evidence state.
import { useState } from 'react';
import { Copy, FilePlus2, Printer, Share2, UserPlus } from 'lucide-react';
import { NODE, REVIEWERS } from './data.js';
import { CLAIM_STATUS, MEMO_DISCLAIMER, NEXT_STEPS } from './engine.js';
import { useStore } from './store.jsx';
import { ARTIFACT, Btn, Modal, Pill, Select, copyText } from './ui.jsx';

const STEP_TONE = { pending: 'idle', ready: 'ok', targeted: 'warn', evidence: 'warn', mentorship: 'accent' };
const GATED = 'Hidden until you record a preliminary assessment or choose to reveal the AI findings (Lenses & Cruxes tab).';
const claimLine = (claims) => Object.entries(CLAIM_STATUS).map(([k, st]) => [claims.filter((c) => c.status === k).length, st.label.toLowerCase()]).filter(([n]) => n).map(([n, l]) => `${n} ${l}`).join(', ');

export function memoText(v) {
  const { applicant: a, summary } = v;
  const L = ['EVALUATION MEMO (demonstration data, simulated interview)', `${a.name} | ${a.project}`, `Funding requested: ${a.funding} | Duration: ${a.duration}`,
    `Assessment status: ${v.answered} of ${v.total} interview steps; ${summary.assessed} of ${summary.total} relevant competencies have independent evidence. Interview lens: ${v.lens.name}. Claims: ${claimLine(v.claims)}.`, ''];
  v.sections.forEach((sec) => {
    L.push(`${sec.n}. ${sec.title.toUpperCase()}`);
    if (sec.gated && !v.human.revealed) L.push(GATED);
    else if (sec.text) L.push(sec.text);
    else if (sec.items.length) L.push(...sec.items.map((it) => `- ${it.text}`));
    else L.push(`- ${sec.empty}`);
    if (sec.note && !(sec.gated && !v.human.revealed)) L.push(sec.note);
    L.push('');
  });
  L.push(`SUGGESTED NEXT STEP (process, not a funding decision): ${NEXT_STEPS[v.nextStep]}`, '', MEMO_DISCLAIMER);
  return L.join('\n');
}

export function MemoSheet({ v, onNode }) {
  const { applicant: a, summary } = v;
  const NodeLink = ({ id }) => (id && onNode ? <button type="button" onClick={() => onNode(id)} className="ml-1 whitespace-nowrap text-[11.5px] font-medium text-accent hover:underline print:hidden">{NODE[id].name} ↗</button> : null);
  return (
    <article className="memo-sheet mx-auto grid w-full max-w-[860px] gap-4 rounded-lg border border-line bg-surface p-6 shadow-soft sm:p-8" data-memo={a.id}>
      <header className="grid gap-3 border-b border-line pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="eyebrow">Evaluation memo · Delta Drills Grant Intelligence</span>
          <span className="text-[11.5px] text-muted">Generated 12 Dec 2026 · demonstration data · simulated interview</span>
        </div>
        <div>
          <h2 className="text-[20px] font-semibold leading-tight">{a.name}</h2>
          <p className="mt-1 text-[13.5px] text-ink-2">{a.project}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-5">
          {[['Funding requested', a.funding], ['Project duration', a.duration], ['Interview', `${v.answered} of ${v.total} steps`], ['Independent evidence', `${summary.assessed} of ${summary.total} competencies`], ['Claims', claimLine(v.claims)]].map(([k, val]) => (
            <div key={k}><dt className="text-[11px] text-muted">{k}</dt><dd className="num mt-0.5 text-[13px]">{val}</dd></div>
          ))}
        </dl>
      </header>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {v.sections.map((sec) => {
          const hidden = sec.gated && !v.human.revealed;
          return (
            <section key={sec.n} data-memo-section={sec.n} data-hidden={hidden ? 1 : 0} className={sec.n === 1 || sec.n === 5 || sec.n === 7 ? 'sm:col-span-2' : undefined}>
              <h3 className="mb-1.5"><span className="num mr-1.5 text-muted">{sec.n}</span>{sec.title}</h3>
              {hidden ? <p className="rounded-md border border-dashed border-line-strong px-2.5 py-2 text-[12.5px] text-muted">{GATED}</p>
                : sec.text ? <p className="text-[13px] leading-relaxed text-ink">{sec.text}</p>
                  : sec.items.length ? <ul className="grid gap-1.5">{sec.items.map((it, i) => <li key={i} className="flex gap-2"><span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-line-strong" /><span>{it.text}<NodeLink id={it.node} /></span></li>)}</ul>
                    : <p className="text-muted">{sec.empty}</p>}
              {sec.note && !hidden && <p className="mt-1.5 text-[11.5px] text-muted">{sec.note}</p>}
            </section>
          );
        })}
      </div>
      <section className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div><h3 className="mb-1">Suggested next step in the process</h3><Pill tone={STEP_TONE[v.nextStep]} dot className="!text-[12.5px]">{NEXT_STEPS[v.nextStep]}</Pill></div>
        <p className="max-w-[52ch] text-[11.5px] text-muted" data-memo-disclaimer>{MEMO_DISCLAIMER}</p>
      </section>
    </article>
  );
}

export function MemoActions({ v }) {
  const { dispatch } = useStore();
  const [share, setShare] = useState(false);
  const [printView, setPrintView] = useState(false);
  const link = `https://grants.example/memo/${v.id.toLowerCase()}-7f3a (simulated link)`;
  const copy = async (text, what) => dispatch({ type: 'TOAST', text: (await copyText(text)) ? `${what} copied to the clipboard.` : 'Copy was blocked by the browser. Select the text and copy it manually.' });
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Btn icon={Printer} onClick={() => (ARTIFACT ? setPrintView(true) : window.print())}>{ARTIFACT ? 'Print view' : 'Print memo'}</Btn>
      <Btn icon={Copy} onClick={() => copy(memoText(v), 'Memo text')}>Copy contents</Btn>
      <Btn icon={Share2} onClick={() => setShare(true)}>Share report</Btn>
      <Btn icon={FilePlus2} disabled={v.app.requested} onClick={() => dispatch({ type: 'REQUEST', id: v.id })}>{v.app.requested ? 'Evidence requested' : 'Request additional evidence'}</Btn>
      <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-2"><UserPlus size={14} aria-hidden="true" />
        <Select id={`memo-reviewer-${v.id}`} label="Assign expert reviewer" value={v.app.reviewer || ''} onChange={(val) => dispatch({ type: 'ASSIGN', id: v.id, reviewer: val || null })}
          options={[{ value: '', label: 'Assign expert reviewer…' }, ...REVIEWERS.map((r) => ({ value: r.id, label: r.name }))]} />
      </span>
      <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-2">Next step
        <Select id={`memo-next-${v.id}`} label="Set next step" value={v.app.nextStep || ''} onChange={(val) => dispatch({ type: 'NEXTSTEP', id: v.id, value: val || null })}
          options={[{ value: '', label: `Suggested: ${NEXT_STEPS[v.suggested]}` }, ...Object.entries(NEXT_STEPS).filter(([k]) => k !== 'pending').map(([k, l]) => ({ value: k, label: l }))]} />
      </span>
      {share && (
        <Modal title="Share report (simulated)" onClose={() => setShare(false)}>
          <p className="text-[13px] text-ink-2">In a deployed version this creates a read-only link for a named reviewer. Nothing is sent from this prototype.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2"><code className="num min-w-0 flex-1 select-all break-all rounded-md border border-line bg-surface-2 px-2 py-1.5 text-[12px]">{link}</code><Btn icon={Copy} onClick={() => copy(link, 'Link')}>Copy link</Btn></div>
        </Modal>
      )}
      {printView && (
        <Modal title="Print view" wide onClose={() => setPrintView(false)}>
          <p className="mb-3 text-[12.5px] text-muted">Printing is switched off inside this preview frame. The standalone build prints exactly this sheet.</p>
          <MemoSheet v={v} />
        </Modal>
      )}
    </div>
  );
}
