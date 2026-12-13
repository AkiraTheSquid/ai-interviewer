// App frame: top bar, workspace navigation, notifications and the guided demo bar.
import { useEffect, useRef, useState } from 'react';
import { BarChart3, Bell, ChevronLeft, ChevronRight, ClipboardList, Code2, FileStack, FileText, FolderOpen, GraduationCap, LayoutDashboard, Mic, Network, Play, RotateCcw, Scale, Target, X } from 'lucide-react';
import { APPLICANT, DEMO_STEPS } from './data.js';
import { LIVE_ID, STEP_ORDER, stepIdx, useStore, useView } from './store.jsx';
import { Btn, Seg, cx } from './ui.jsx';

export const NAV = {
  evaluator: [
    { page: 'overview', label: 'Overview', icon: LayoutDashboard },
    { page: 'opportunities', label: 'Grant Opportunities', icon: Target },
    { page: 'frameworks', label: 'Evaluation Frameworks', icon: Scale },
    { page: 'applications', label: 'Applications', icon: FolderOpen, also: ['applicant'] },
    { page: 'explorer', label: 'Competency Explorer', icon: Network },
    { page: 'reports', label: 'Evaluation Reports', icon: FileStack },
    { page: 'impact', label: 'Evaluation Impact', icon: BarChart3 },
  ],
  applicant: [
    { page: 'overview', label: 'Overview', icon: LayoutDashboard },
    { page: 'application', label: 'My Application', icon: FileText },
    { page: 'interview', label: 'Research Interview', icon: Mic },
    { page: 'graph', label: 'Knowledge Graph', icon: Network },
    { page: 'roadmap', label: 'Learning Roadmap', icon: GraduationCap },
  ],
};

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <rect x=".5" y=".5" width="25" height="25" rx="6" fill="var(--ink)" />
        <path d="M13 6.2 20 19H6L13 6.2Z" fill="none" stroke="var(--bg)" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="13" cy="14.6" r="1.7" fill="var(--accent-soft)" />
      </svg>
      <div className="leading-none">
        <div className="text-[13.5px] font-semibold tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>Delta Drills</div>
        <div className="mt-[3px] text-[11px] text-muted">Grant Intelligence</div>
      </div>
    </div>
  );
}

function Notifications() {
  const { state, dispatch } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const items = state.log.filter((l) => l.audience === state.role);
  const unread = items.filter((l) => !l.read).length;
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button type="button" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => { setOpen(!open); if (!open) dispatch({ type: 'LOG_READ' }); }}
        className="relative grid h-8 w-8 place-items-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink">
        <Bell size={16} />
        {unread > 0 && <span className="num absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-medium text-accent-ink" data-unread={unread}>{unread}</span>}
      </button>
      {open && (
        <div className="rise absolute right-0 top-10 z-[65] w-[min(88vw,340px)] rounded-lg border border-line bg-surface shadow-soft">
          <div className="border-b border-line px-3 py-2 text-[12.5px] font-semibold">Notifications <span className="font-normal text-muted">· simulated</span></div>
          <ul className="thin-scroll max-h-[300px] overflow-y-auto">
            {items.map((l) => <li key={l.id} className="border-b border-line px-3 py-2.5 text-[12.5px] text-ink-2 last:border-0">{l.text}</li>)}
            {!items.length && <li className="px-3 py-4 text-[12.5px] text-muted">Nothing yet.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

function DemoBar() {
  const { state, dispatch } = useStore();
  const { step } = state.demo;
  const s = DEMO_STEPS[step];
  const live = useView(LIVE_ID, 'applicant');
  const canPlay = s.autoplay && stepIdx(live.step) < STEP_ORDER.indexOf(s.autoplay);
  const last = step === DEMO_STEPS.length - 1;
  return (
    <div className="fixed inset-x-0 bottom-0 z-[55] border-t border-line-strong bg-surface shadow-[0_-6px_24px_rgb(0_0_0/.08)] print:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }} data-demo-step={step + 1} role="region" aria-label="Guided demo">
      <div className="h-[3px] bg-surface-2"><div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${((step + 1) / DEMO_STEPS.length) * 100}%` }} /></div>
      <div className="gutter mx-auto flex max-w-[1480px] flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
        <div className="min-w-0 flex-1 basis-[260px]">
          <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold"><span className="num rounded bg-ink px-1.5 py-px text-[11px] font-medium text-bg">{step + 1} / {DEMO_STEPS.length}</span>{s.title}</div>
          <p className="mt-0.5 text-[12.5px] text-ink-2">{s.hint}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {canPlay && <Btn size="sm" icon={Play} onClick={() => dispatch({ type: 'AUTOPLAY', to: s.autoplay })} data-testid="demo-autoplay">{s.autoplay === 'done' ? 'Autoplay to the end' : 'Autoplay this part'}</Btn>}
          <Btn size="sm" icon={ChevronLeft} disabled={step === 0} onClick={() => dispatch({ type: 'DEMO_STEP', step: step - 1 })}>Back</Btn>
          {last ? <Btn size="sm" variant="primary" onClick={() => dispatch({ type: 'DEMO_EXIT' })}>Finish</Btn>
            : <Btn size="sm" variant="primary" onClick={() => dispatch({ type: 'DEMO_STEP', step: step + 1 })} data-testid="demo-next">Next<ChevronRight size={14} aria-hidden="true" /></Btn>}
          <Btn size="sm" variant="ghost" icon={RotateCcw} onClick={() => dispatch({ type: 'RESET' })} data-testid="demo-reset">Reset demo</Btn>
          <button type="button" aria-label="Exit guided demo" onClick={() => dispatch({ type: 'DEMO_EXIT' })} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"><X size={15} /></button>
        </div>
      </div>
    </div>
  );
}

export function Shell({ children }) {
  const { state, dispatch } = useStore();
  const nav = NAV[state.role];
  const go = (page) => dispatch({ type: 'NAV', go: { page, ...(page === 'applicant' ? {} : { tab: 'overview' }) } });
  const who = state.role === 'evaluator' ? { initials: 'EV', name: 'Evaluator (demo)', org: 'Meridian Safety Fund' } : { initials: APPLICANT[LIVE_ID].initials, name: APPLICANT[LIVE_ID].name, org: 'Applicant (fictional)' };
  return (
    <div className="min-h-screen bg-bg text-ink" data-role={state.role} data-page={state.page}>
      <header className="sticky z-50 border-b border-line bg-surface print:hidden" style={{ top: 'env(safe-area-inset-top, 0px)' }}>
        <div className="gutter mx-auto flex max-w-[1480px] flex-wrap items-center gap-x-4 gap-y-2 py-2">
          <button type="button" onClick={() => dispatch({ type: 'NAV', go: { page: 'overview' } })} aria-label="Delta Drills Grant Intelligence, go to overview" className="text-left"><Logo /></button>
          <div className="order-3 w-full sm:order-none sm:ml-2 sm:w-auto">
            <Seg label="Workspace" value={state.role} onChange={(role) => dispatch({ type: 'NAV', go: { role, page: 'overview' } })}
              options={[{ value: 'evaluator', label: 'Evaluator Workspace', icon: ClipboardList }, { value: 'applicant', label: 'Applicant Workspace', icon: GraduationCap }]} />
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {!state.demo.on && <Btn size="sm" variant="primary" icon={Play} onClick={() => dispatch({ type: 'DEMO_START' })} data-testid="launch-demo-top">Launch demo</Btn>}
            <button type="button" aria-pressed={state.dev} onClick={() => dispatch({ type: 'DEV' })} title="Developer view: shows how the next question is chosen and how the graph updates"
              className={cx('inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[12px] font-medium max-md:hidden', state.dev ? 'border-ink bg-ink text-bg' : 'border-line-strong text-ink-2 hover:bg-surface-2')}><Code2 size={13} />Developer view</button>
            <Notifications />
            <div className="flex items-center gap-2 pl-1" title={`${who.name} · ${who.org}`}>
              <span className="num grid h-7 w-7 place-items-center rounded-full border border-line-strong bg-surface-2 text-[11px] font-medium">{who.initials}</span>
              <span className="leading-tight max-lg:hidden"><span className="block text-[12.5px] font-medium">{who.name}</span><span className="block text-[11px] text-muted">{who.org}</span></span>
            </div>
          </div>
        </div>
      </header>
      <div className="gutter mx-auto grid max-w-[1480px] gap-x-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label={`${state.role} workspace`} className="thin-scroll -mx-1 flex gap-1 overflow-x-auto py-3 print:hidden lg:sticky lg:top-[60px] lg:mx-0 lg:grid lg:content-start lg:gap-0.5 lg:self-start lg:overflow-visible lg:py-6">
          <div className="eyebrow mb-2 px-2 max-lg:hidden">{state.role === 'evaluator' ? 'Evaluator workspace' : 'Applicant workspace'}</div>
          {nav.map((n) => {
            const on = state.page === n.page || (n.also || []).includes(state.page);
            return (
              <button key={n.page} type="button" onClick={() => go(n.page)} aria-current={on ? 'page' : undefined} data-nav={n.page}
                className={cx('flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-2 py-1.5 text-left text-[13px] transition-colors', on ? 'bg-surface font-medium text-ink shadow-[inset_0_0_0_1px_var(--line)]' : 'text-ink-2 hover:bg-surface-2 hover:text-ink')}>
                <n.icon size={15} className={on ? 'text-accent' : 'text-muted'} aria-hidden="true" />{n.label}
              </button>
            );
          })}
          <p className="mt-5 px-2 text-[11.5px] leading-relaxed text-muted max-lg:hidden">Frontend prototype. Fictional applicants, simulated analysis, no model inference. Decisions stay with human reviewers.</p>
        </nav>
        <main className={cx('min-w-0 pb-16 pt-1 lg:pt-6', state.demo.on && 'pb-44')}>{children}</main>
      </div>
      {state.demo.on && <DemoBar />}
    </div>
  );
}
