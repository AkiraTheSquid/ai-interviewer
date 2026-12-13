// Small shared components.
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Info, Loader2, X } from 'lucide-react';
import { STATE, STRENGTH_LABEL } from './engine.js';
import { useStore } from './store.jsx';

export const cx = (...a) => a.filter(Boolean).join(' ');

const TONE = {
  ok: 'bg-ok-soft text-ok border-ok/30', warn: 'bg-warn-soft text-warn border-warn/30', bad: 'bg-bad-soft text-bad border-bad/30',
  idle: 'bg-idle-soft text-ink-2 border-line', accent: 'bg-accent-soft text-accent border-accent/30', plain: 'bg-surface text-ink-2 border-line', ink: 'bg-ink text-bg border-ink',
};
export const DOT = { ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad', idle: 'bg-idle', accent: 'bg-accent' };

export function Pill({ tone = 'plain', children, dot, className }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-[5px] border px-1.5 py-px text-[11.5px] font-medium leading-5', TONE[tone], className)}>
      {dot && <span className={cx('h-1.5 w-1.5 rounded-full', DOT[tone] || 'bg-muted')} />}
      {children}
    </span>
  );
}
export const StatePill = ({ state, long }) => <Pill tone={STATE[state].tone} dot>{long ? STATE[state].long : STATE[state].label}</Pill>;

// Evidence strength is shown separately from mastery state: three bars, never a colour.
export function Strength({ level, label = true }) {
  const n = { none: 0, low: 1, moderate: 2, high: 3 }[level];
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-2" title={`Evidence strength: ${STRENGTH_LABEL[level]}`}>
      <span className="inline-flex items-end gap-[2px]" aria-hidden="true">
        {[1, 2, 3].map((i) => <span key={i} className={cx('w-[3px] rounded-[1px]', i <= n ? 'bg-ink' : 'bg-line-strong')} style={{ height: 4 + i * 3 }} />)}
      </span>
      {label && <span>{STRENGTH_LABEL[level]} evidence</span>}
    </span>
  );
}

export function Btn({ variant = 'secondary', size = 'md', icon: Icon, children, className, ...p }) {
  const v = {
    primary: 'bg-accent text-accent-ink border-accent hover:brightness-110 disabled:opacity-45',
    secondary: 'bg-surface text-ink border-line-strong hover:bg-surface-2 disabled:opacity-45',
    ghost: 'bg-transparent text-ink-2 border-transparent hover:bg-surface-2 hover:text-ink disabled:opacity-45',
    ink: 'bg-ink text-bg border-ink hover:opacity-90 disabled:opacity-45',
  }[variant];
  const s = { sm: 'h-7 px-2.5 text-[12px] gap-1.5', md: 'h-8 px-3 text-[13px] gap-2', lg: 'h-10 px-4 text-[14px] gap-2' }[size];
  return (
    <button type="button" className={cx('inline-flex shrink-0 items-center justify-center rounded-md border font-medium transition-colors', v, s, className)} {...p}>
      {Icon && <Icon size={size === 'lg' ? 16 : 14} strokeWidth={2} aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({ className, children, ...p }) {
  return <section className={cx('rounded-lg border border-line bg-surface', className)} {...p}>{children}</section>;
}
export function CardHead({ title, hint, right, icon: Icon }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold">{Icon && <Icon size={15} className="text-muted" aria-hidden="true" />}{title}</h2>
        {hint && <p className="mt-0.5 text-[12.5px] text-muted">{hint}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

export function PageHead({ eyebrow, title, sub, right }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className="text-[22px] font-semibold leading-tight">{title}</h1>
        {sub && <p className="mt-1.5 max-w-[68ch] text-[13.5px] text-ink-2">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </header>
  );
}

export const DemoTag = ({ children = 'Demonstration data' }) => <Pill tone="plain" className="border-dashed !text-muted"><Info size={11} aria-hidden="true" />{children}</Pill>;

export function Seg({ value, onChange, options, size = 'md', label }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-md border border-line-strong bg-surface-2 p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} disabled={o.disabled} title={o.title}
          className={cx('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] font-medium transition-colors', size === 'sm' ? 'h-6 px-2 text-[12px]' : 'h-7 px-3 text-[12.5px]', value === o.value ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(0_0_0/.08)]' : 'text-muted hover:text-ink')}>
          {o.icon && <o.icon size={13} aria-hidden="true" />}{o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs({ value, onChange, tabs }) {
  return (
    <div role="tablist" className="thin-scroll -mb-px flex gap-5 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={cx('flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 pt-1 text-[13px] font-medium transition-colors', value === t.value ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink')}>
          {t.label}{t.count != null && <span className="num rounded bg-surface-2 px-1 text-[11px] text-ink-2">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, className }) {
  return (
    <div className={cx('min-w-0', className)}>
      <dt className="text-[11.5px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-[13px] text-ink">{children}</dd>
    </div>
  );
}

export function Bullets({ items, tone, empty = 'None.' }) {
  if (!items.length) return <p className="text-[12.5px] text-muted">{empty}</p>;
  return (
    <ul className="grid gap-1.5">
      {items.map((it, i) => (
        <li key={i} className="flex gap-2 text-[13px] text-ink-2">
          <span className={cx('mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full', DOT[tone] || 'bg-line-strong')} />
          <span className="min-w-0">{it}</span>
        </li>
      ))}
    </ul>
  );
}

// Segmented bar of the four assessment states.
export function StateBar({ counts, className }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const tones = { demonstrated: 'bg-ok', partial: 'bg-warn', gap: 'bg-bad', unassessed: 'bg-line-strong' };
  return (
    <div className={cx('flex h-1.5 w-full overflow-hidden rounded-full bg-surface-2', className)} role="img"
      aria-label={Object.entries(counts).map(([k, v]) => `${v} ${STATE[k].label.toLowerCase()}`).join(', ')}>
      {Object.entries(counts).map(([k, v]) => (v ? <span key={k} className={tones[k]} style={{ width: `${(v / total) * 100}%` }} /> : null))}
    </div>
  );
}

export function Disclosure({ summary, children, defaultOpen = false, className }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={className}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 text-left">
        <ChevronDown size={14} className={cx('shrink-0 text-muted transition-transform', !open && '-rotate-90')} aria-hidden="true" />
        <span className="min-w-0 flex-1">{summary}</span>
      </button>
      {open && <div className="rise mt-2 pl-[22px]">{children}</div>}
    </div>
  );
}

export function Select({ value, onChange, options, label, className, id }) {
  return (
    <select id={id} aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)}
      className={cx('h-7 max-w-full rounded-md border border-line-strong bg-surface px-2 text-[12.5px] text-ink', className)}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

// A sequence of steps that completes one by one. Used for every simulated "processing" moment.
export function StepLoader({ steps, onDone, stepMs = 650, note = 'Simulated processing. No model is called in this prototype.' }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (i >= steps.length) { const t = setTimeout(onDone, 350); return () => clearTimeout(t); }
    const t = setTimeout(() => setI(i + 1), stepMs);
    return () => clearTimeout(t);
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="grid gap-3" role="status" aria-live="polite">
      <ol className="grid gap-2">
        {steps.map((s, k) => (
          <li key={s} className={cx('flex items-center gap-2.5 text-[13px]', k < i ? 'text-ink' : k === i ? 'text-ink' : 'text-muted')}>
            <span className={cx('grid h-5 w-5 shrink-0 place-items-center rounded-full border', k < i ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong')}>
              {k < i ? <Check size={12} strokeWidth={3} /> : k === i ? <Loader2 size={12} className="spin" /> : null}
            </span>
            {s}
          </li>
        ))}
      </ol>
      <div className="h-1 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-accent transition-[width] duration-500" style={{ width: `${(Math.min(i, steps.length) / steps.length) * 100}%` }} /></div>
      <p className="text-[12px] text-muted">{note}</p>
    </div>
  );
}

// m:ss
export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({ title, onClose, children, wide }) {
  const box = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  // Keep keyboard focus inside the dialog while it is open, and hand it back to the opener on close.
  useEffect(() => {
    const opener = document.activeElement;
    box.current?.querySelector('[data-modal-close]')?.focus();
    const k = (e) => {
      if (e.key === 'Escape') { close.current(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const items = [...box.current.querySelectorAll(FOCUSABLE)];
      if (!items.length) { e.preventDefault(); return; }
      const first = items[0]; const last = items[items.length - 1];
      const inside = box.current.contains(document.activeElement);
      if (e.shiftKey && (!inside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (!inside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus(); };
  }, []);
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} className={cx('rise w-full rounded-lg border border-line bg-surface shadow-soft', wide ? 'max-w-[860px]' : 'max-w-[560px]')}>
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 className="text-[14px] font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" data-modal-close className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-ink"><X size={15} /></button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export function Toasts() {
  const { state, dispatch } = useStore();
  useEffect(() => {
    if (!state.toasts.length) return undefined;
    const t = setTimeout(() => dispatch({ type: 'TOAST_DONE', id: state.toasts[0].id }), 3200);
    return () => clearTimeout(t);
  }, [state.toasts, dispatch]);
  return (
    <div className="pointer-events-none fixed left-1/2 z-[80] grid w-[min(92vw,460px)] -translate-x-1/2 gap-2" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 64px)' }} role="status" aria-live="polite">
      {state.toasts.map((t) => <div key={t.id} className="rise rounded-md border border-ink bg-ink px-3 py-2 text-[12.5px] text-bg shadow-soft">{t.text}</div>)}
    </div>
  );
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

export const ARTIFACT = import.meta.env.VITE_ARTIFACT === '1';
