'use client';
/**
 * Xiu true motion kit (web). Rules live in @xiu/core/motion; this file is the ONE frame loop and
 * the pieces every page uses. Never write a page's own requestAnimationFrame, width transition or
 * <circle> arc: use these, so everything moves at one speed and one colour ladder.
 *
 *   useTweened / useRefill / useSprung   values on the engine
 *   useSeen / useTravel                  start when a fifth of it is on screen, never on mount
 *   TravelBar                            a bar whose fill, colour and number share one driver
 *   RollingNumber                        a number that turns like a meter
 *   Ring / RingSet                       the one ring primitive
 *   useFlip                              rows glide to their new place on a spring
 *   PageReveal                           every block rises in when it is seen (mounted once in Shell)
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  MOTION_MS, REFILL_LOW, SPRING, drawnShare, flipDelta, meterDigits, meterFaces, mixColour, parseCountable,
  ringColour, ringDash, ringTrack, rung, springCss, springSettled, springStep, tweenAt, valueColour,
  type Ease, type SpringPreset,
} from '@xiu/core';

/* ---------------- the engine: one frame loop for the page ---------------- */

type Job = (now: number, dt: number) => boolean;
const jobs = new Set<Job>();
let raf = 0;
let last = 0;

function frame(now: number) {
  const dt = Math.min(0.032, Math.max(0, (now - last) / 1000));
  last = now;
  for (const job of Array.from(jobs)) {
    let keep = false;
    try { keep = job(now, dt); } catch { keep = false; }
    if (!keep) jobs.delete(job);
  }
  raf = jobs.size ? requestAnimationFrame(frame) : 0;
}

export function onFrames(job: Job): () => void {
  jobs.add(job);
  if (!raf && typeof requestAnimationFrame === 'function') { last = performance.now(); raf = requestAnimationFrame(frame); }
  return () => { jobs.delete(job); };
}

export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** A number that travels to `target`; a new target mid-way starts from where it is. */
export function useTweened(target: number, opts: { from?: number; ms?: number; ease?: Ease; delayMs?: number } = {}): number {
  const { ms = MOTION_MS.number, ease = 'out', delayMs = 0 } = opts;
  const start = opts.from ?? target;
  const [shown, setShown] = useState(start);
  const at = useRef(start);
  useEffect(() => {
    if (!Number.isFinite(target)) return;
    if (reducedMotion()) { at.current = target; setShown(target); return; }
    const from = at.current;
    if (from === target) return;
    const t0 = performance.now() + delayMs;
    return onFrames((now) => {
      const x = tweenAt(from, target, now - t0, ms, ease);
      at.current = x;
      setShown(x);
      return now - t0 < ms;
    });
  }, [target, ms, ease, delayMs]);
  return shown;
}

/** A value that can be REFILLED: down from where it is to a third, then back, in one path. */
export function useRefill(target: number, opts: { from?: number; ms?: number; delayMs?: number } = {}): [number, () => void] {
  const { ms = MOTION_MS.fill, delayMs = 0 } = opts;
  const start = opts.from ?? 0;
  const [shown, setShown] = useState(start);
  const at = useRef(start);
  const stop = useRef<(() => void) | null>(null);
  const goal = useRef(target);
  useEffect(() => { goal.current = target; }, [target]);
  const run = useCallback((legs: Array<{ to: number; ms: number; ease: Ease }>, wait = 0) => {
    stop.current?.();
    if (reducedMotion()) { at.current = goal.current; setShown(goal.current); return; }
    let i = 0, from = at.current, t0 = performance.now() + wait;
    stop.current = onFrames((now) => {
      const leg = legs[i];
      const x = tweenAt(from, leg.to, now - t0, leg.ms, leg.ease);
      at.current = x;
      setShown(x);
      if (now - t0 < leg.ms) return true;
      i++;
      if (i >= legs.length) return false;
      from = x; t0 = now;
      return true;
    });
  }, []);
  useEffect(() => {
    if (!Number.isFinite(target) || at.current === target) return;
    run([{ to: target, ms, ease: 'out' }], delayMs);
    return () => stop.current?.();
  }, [target, ms, delayMs, run]);
  const refill = useCallback(() => {
    const g = goal.current;
    run([{ to: g * REFILL_LOW, ms: MOTION_MS.dip, ease: 'inOut' }, { to: g, ms: MOTION_MS.back, ease: 'out' }]);
  }, [run]);
  return [shown, refill];
}

/** A position that lands on a spring and keeps its speed when the target moves again. */
export function useSprung(target: number, preset: SpringPreset = SPRING.land): number {
  const [shown, setShown] = useState(target);
  const st = useRef({ x: target, v: 0 });
  useEffect(() => {
    if (reducedMotion() || springSettled(st.current.x, st.current.v, target)) { st.current = { x: target, v: 0 }; setShown(target); return; }
    return onFrames((_now, dt) => {
      const s = springStep(st.current.x, st.current.v, target, preset, dt);
      const done = springSettled(s.x, s.v, target);
      st.current = done ? { x: target, v: 0 } : s;
      setShown(st.current.x);
      return !done;
    });
  }, [target, preset]);
  return shown;
}

/* ---------------- seen: move when a fifth of it is on screen ---------------- */

export function useSeen<T extends Element>(threshold = 0.2): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen) return;
    const el = ref.current;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const go = () => { timer = setTimeout(() => setSeen(true), reducedMotion() ? 0 : MOTION_MS.seenDelay); };
    if (!el || typeof IntersectionObserver === 'undefined') { go(); return () => { if (timer) clearTimeout(timer); }; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); go(); } }, { threshold });
    io.observe(el);
    return () => { io.disconnect(); if (timer) clearTimeout(timer); };
  }, [seen, threshold]);
  return [ref, seen];
}

export function useTravel(target: number, seen: boolean, opts: { ms?: number; delayMs?: number } = {}): number {
  return useTweened(seen ? target : 0, { from: 0, ms: opts.ms ?? MOTION_MS.fill, delayMs: opts.delayMs ?? 0 });
}

/** Hot while a mouse rests on it (or it has focus): returns a 0..1 driver for the colour rung, and handlers. */
function useHot(onRest?: () => void) {
  const [hot, setHot] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const k = useTweened(hot ? 1 : 0, { ms: MOTION_MS.colour });
  const enter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    timer.current = setTimeout(() => { setHot(true); onRest?.(); }, MOTION_MS.rest);
  };
  const leave = () => { if (timer.current) clearTimeout(timer.current); setHot(false); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return { k, handlers: { onPointerEnter: enter, onPointerLeave: leave, onFocus: () => { setHot(true); onRest?.(); }, onBlur: leave } };
}

/* ---------------- a bar: fill, colour and number on one driver ---------------- */

export function TravelBar({ share, value, format = (n) => String(Math.round(n)), colour = valueColour, height = 10, delayMs = 0, label, style, interactive = true }: {
  /** 0..1 of the bar */
  share: number;
  /** the number the full share stands for; shown riding the same driver */
  value?: number;
  format?: (n: number) => string;
  /** colour at the CURRENT drawn share; defaults to the value ladder */
  colour?: (v: number) => string;
  height?: number;
  delayMs?: number;
  label?: ReactNode;
  style?: CSSProperties;
  interactive?: boolean;
}) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  const goal = Math.max(0, Math.min(1, share));
  const [v, refill] = useRefill(seen ? goal : 0, { delayMs });
  const hot = useHot(interactive ? refill : undefined);
  const base = colour(v);
  const fill = hot.k > 0.001 ? mixColour(base, rung(base), hot.k) : base;
  const shown = value === undefined ? null : value * drawnShare(v, goal || 1);
  return (
    <div ref={ref} className="tbar" style={style} {...(interactive ? hot.handlers : {})} tabIndex={interactive && value !== undefined ? 0 : undefined}>
      {(label || shown !== null) && (
        <div className="tbar-head">
          <span>{label}</span>
          {shown !== null && <b className="tabular">{format(shown)}</b>}
        </div>
      )}
      <div className="tbar-track" style={{ height, borderRadius: height / 2 }}>
        <div className="tbar-fill" style={{ width: `${v > 0.0005 ? v * 100 : 0}%`, background: fill, borderRadius: height / 2 }} />
      </div>
    </div>
  );
}

/* ---------------- a number that turns like a meter ---------------- */

const STRIP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

/** Takes the formatted string ("1.250 ₫", "12", "86%"). Text that is not one number shows as is. */
export function RollingNumber({ value, from = 0, className, style, delayMs = 0 }: { value: string | number; from?: number; className?: string; style?: CSSProperties; delayMs?: number }) {
  const text = String(value);
  const p = parseCountable(text);
  const [ref, seen] = useSeen<HTMLSpanElement>();
  const scale = p ? 10 ** p.decimals : 1;
  const target = p ? Math.round(p.n * scale) : 0;
  const shown = useTweened(seen && p ? target : Math.round(from * scale), { from: Math.round(from * scale), delayMs });
  if (!p || p.n < 0) return <span className={className} style={style}>{text}</span>;
  const digits = Math.max(meterDigits(Math.max(target, shown)), p.decimals + 1);
  const faces = meterFaces(shown, digits);
  const cells: ReactNode[] = [];
  for (let place = digits - 1; place >= 0; place--) {
    const open = place < p.decimals + 1 || shown >= 10 ** place - 0.5;
    const intPlace = place - p.decimals;
    cells.push(
      <span key={`d${place}`} aria-hidden className="roll-cell" style={{ maxWidth: open ? '1ch' : 0 }}>
        <span className="roll-strip" style={{ transform: `translateY(-${(faces[place] * 100) / STRIP.length}%)` }}>
          {STRIP.map((d, i) => <span key={i}>{d}</span>)}
        </span>
      </span>,
    );
    if (intPlace > 0 && intPlace % 3 === 0 && p.group) {
      cells.push(<span key={`g${place}`} aria-hidden className="roll-cell" style={{ maxWidth: shown >= 10 ** place - 0.5 ? '1ch' : 0 }}>{p.group}</span>);
    }
    if (place === p.decimals && p.decimals > 0) cells.push(<span key="dec" aria-hidden className="roll-cell">{p.dec}</span>);
  }
  return (
    <span ref={ref} className={`roll ${className ?? ''}`} style={style}>
      <span className="sr-only">{text}</span>
      {p.pre && <span aria-hidden className="roll-cell pre">{p.pre}</span>}
      {cells}
      {p.post && <span aria-hidden className="roll-cell pre">{p.post}</span>}
    </span>
  );
}

/* ---------------- the one ring primitive ---------------- */

type RingSpec = { share: number; colour?: (v: number) => string; track?: string };

/**
 * One ring or a concentric set. Each ring travels from 0 when seen, refills when a mouse rests or
 * it gets focus, and steps a rung deeper while hot. `children` gets the drawn share of ring 0, so
 * the middle number rides the same driver: children={(k) => <RollingNumber ... />} or plain value x k.
 */
export function Ring({ rings, size = 120, stroke = 12, gap = 4, children, onClick, label }: {
  rings: RingSpec[];
  size?: number;
  stroke?: number;
  gap?: number;
  children?: (drawn: number[]) => ReactNode;
  onClick?: () => void;
  label?: string;
}) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  const a = useRefill(seen ? clamp(rings[0]?.share) : 0, { ms: MOTION_MS.ring });
  const b = useRefill(seen ? clamp(rings[1]?.share) : 0, { ms: MOTION_MS.ring, delayMs: 120 });
  const c = useRefill(seen ? clamp(rings[2]?.share) : 0, { ms: MOTION_MS.ring, delayMs: 240 });
  const drivers = [a, b, c].slice(0, rings.length);
  const refillAll = () => drivers.forEach(([, r]) => r());
  const hot = useHot(refillAll);
  return (
    <div ref={ref} className="ring" role={onClick ? 'button' : 'img'} aria-label={label} tabIndex={0}
      style={{ width: size, height: size }} {...hot.handlers}
      onClick={(e) => { if ((e.nativeEvent as PointerEvent).pointerType !== 'touch') refillAll(); onClick?.(); }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        {rings.map((r, i) => {
          const rad = size / 2 - stroke / 2 - i * (stroke + gap);
          if (rad <= stroke / 2) return null;
          const v = drivers[i][0];
          const base = (r.colour ?? ((x: number) => ringColour(i, x)))(v);
          const col = hot.k > 0.001 ? mixColour(base, rung(base), hot.k) : base;
          return (
            <g key={i}>
              <circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke={r.track ?? (r.colour ? mixColour(r.colour(1), '#fffdf8', 0.82) : ringTrack(i))} strokeWidth={stroke} />
              {v > 0.002 && <circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke={col} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={ringDash(v, rad)} />}
            </g>
          );
        })}
      </svg>
      {children && <div className="ring-mid">{children(drivers.map(([v], i) => drawnShare(v, clamp(rings[i].share) || 1)))}</div>}
    </div>
  );
}

const clamp = (x?: number) => Math.max(0, Math.min(1, Number.isFinite(x) ? (x as number) : 0));

/* ---------------- lists glide ---------------- */

/** Children marked data-flip="<key>" glide from where they were to where they are, on the land spring. */
export function useFlip<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const lastPos = useRef(new Map<string, { x: number; y: number }>());
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const at = box.getBoundingClientRect();
    const next = new Map<string, { x: number; y: number }>();
    const still = reducedMotion() || typeof box.animate !== 'function';
    for (const el of Array.from(box.querySelectorAll<HTMLElement>('[data-flip]'))) {
      const r = el.getBoundingClientRect();
      const now = { x: r.left - at.left, y: r.top - at.top };
      const key = el.dataset.flip!;
      next.set(key, now);
      const was = lastPos.current.get(key);
      const d = was && !still ? flipDelta(was, now) : null;
      if (!d) continue;
      for (const anim of el.getAnimations?.() ?? []) if (anim.id === 'flip') anim.cancel();
      const anim = el.animate([{ transform: `translate(${d.dx}px, ${d.dy}px)` }, { transform: 'translate(0, 0)' }], flipTiming());
      anim.id = 'flip';
    }
    lastPos.current = next;
  });
  return ref;
}

let timing: KeyframeAnimationOptions | null = null;
function flipTiming(): KeyframeAnimationOptions {
  if (timing) return timing;
  const s = springCss(SPRING.land);
  const ok = typeof CSS !== 'undefined' && !!CSS.supports?.('animation-timing-function', s.easing);
  timing = ok ? { duration: s.ms, easing: s.easing } : { duration: 420, easing: 'cubic-bezier(0.25, 1, 0.5, 1)' };
  return timing;
}

/* ---------------- every block rises in when it is seen ---------------- */

const REVEAL = ['.page-head', '.box', '.tile', '.card', 'section', '[data-reveal]'].join(', ');

/** Mounted once in the Shell: no page opts in. `data-no-reveal` opts a subtree out. */
/** `root`: the element whose blocks rise in; the dashboard's `.main` by default, the landing page passes its own. */
export function PageReveal({ root = '.main' }: { root?: string } = {}) {
  const pathname = usePathname();
  useEffect(() => {
    const main = document.querySelector(root);
    if (!main || typeof IntersectionObserver === 'undefined' || reducedMotion()) return;
    const io = new IntersectionObserver((entries) => {
      let i = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        el.style.setProperty('--rise-delay', `${Math.min(i++, 6) * 60}ms`);
        el.setAttribute('data-in', '');
        io.unobserve(el);
      }
    }, { threshold: 0.15 });
    let first = true;
    const tag = () => {
      const edge = window.innerHeight;
      let i = 0;
      for (const el of main.querySelectorAll<HTMLElement>(REVEAL)) {
        if (el.hasAttribute('data-scroll') || el.closest('[data-no-reveal]')) continue;
        if (el.parentElement?.closest('[data-scroll]:not([data-in])')) continue;
        el.setAttribute('data-scroll', '');
        const top = el.getBoundingClientRect().top;
        if (top >= edge) { el.setAttribute('data-rise', ''); io.observe(el); }
        else if (first) { el.style.setProperty('--rise-delay', `${Math.min(i++, 8) * 50}ms`); el.setAttribute('data-rise', ''); requestAnimationFrame(() => el.setAttribute('data-in', '')); }
        else el.setAttribute('data-in', '');
      }
      first = false;
    };
    let f = 0;
    const soon = () => { if (!f) f = requestAnimationFrame(() => { f = 0; tag(); }); };
    tag();
    const mo = new MutationObserver(soon);
    mo.observe(main, { childList: true, subtree: true });
    return () => { mo.disconnect(); io.disconnect(); if (f) cancelAnimationFrame(f); };
  }, [pathname, root]);
  return null;
}
