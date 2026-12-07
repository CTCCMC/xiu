/**
 * Xiu true motion kit (phone). Same rules as the web kit (@xiu/core motion): values travel and
 * never jump, a number rides the same driver as its bar or ring, colour travels with the value,
 * a press refills and steps the colour a rung deeper, a goal reached lands with a haptic.
 * One JS frame loop drives values (cheap: a few per screen); Reduce Motion puts all at their end.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  MOTION_MS, REFILL_LOW, drawnShare, meterDigits, meterFaces, mixColour, parseCountable, ringColour, ringTrack, rung, tweenAt, valueColour,
  type Ease,
} from '@xiu/core';
import { tap } from '@/ui';
import { C } from '@/lib/theme';

/* ---------------- engine ---------------- */

type Job = (now: number) => boolean;
const jobs = new Set<Job>();
let running = false;
function frame() {
  const now = Date.now();
  for (const j of Array.from(jobs)) { let keep = false; try { keep = j(now); } catch { keep = false; } if (!keep) jobs.delete(j); }
  if (jobs.size) requestAnimationFrame(frame); else running = false;
}
export function onFrames(job: Job): () => void {
  jobs.add(job);
  if (!running) { running = true; requestAnimationFrame(frame); }
  return () => { jobs.delete(job); };
}

let reduce = false;
AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { reduce = v; }).catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => { reduce = v; });

export function useTweened(target: number, opts: { from?: number; ms?: number; ease?: Ease; delayMs?: number } = {}): number {
  const { ms = MOTION_MS.number, ease = 'out', delayMs = 0 } = opts;
  const start = opts.from ?? target;
  const [shown, setShown] = useState(start);
  const at = useRef(start);
  useEffect(() => {
    if (!Number.isFinite(target)) return;
    if (reduce) { at.current = target; setShown(target); return; }
    const from = at.current;
    if (from === target) return;
    const t0 = Date.now() + delayMs;
    return onFrames((now) => { const x = tweenAt(from, target, now - t0, ms, ease); at.current = x; setShown(x); return now - t0 < ms; });
  }, [target, ms, ease, delayMs]);
  return shown;
}

/** Travels from 0 to `target` a beat after mount (the screen is what is seen); refill() dips to a third and back. */
export function useRefill(target: number, opts: { ms?: number; delayMs?: number } = {}): [number, () => void] {
  const { ms = MOTION_MS.fill, delayMs = MOTION_MS.seenDelay } = opts;
  const [shown, setShown] = useState(0);
  const at = useRef(0);
  const goal = useRef(target);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => { goal.current = target; }, [target]);
  const run = useCallback((legs: Array<{ to: number; ms: number; ease: Ease }>, wait = 0) => {
    stop.current?.();
    if (reduce) { at.current = goal.current; setShown(goal.current); return; }
    let i = 0, from = at.current, t0 = Date.now() + wait;
    stop.current = onFrames((now) => {
      const leg = legs[i];
      const x = tweenAt(from, leg.to, now - t0, leg.ms, leg.ease);
      at.current = x; setShown(x);
      if (now - t0 < leg.ms) return true;
      i++;
      if (i >= legs.length) return false;
      from = x; t0 = now;
      return true;
    });
  }, []);
  const first = useRef(true);
  useEffect(() => {
    if (!Number.isFinite(target) || at.current === target) return;
    run([{ to: target, ms, ease: 'out' }], first.current ? delayMs : 0);
    first.current = false;
    return () => stop.current?.();
  }, [target, ms, delayMs, run]);
  const refill = useCallback(() => {
    const g = goal.current;
    run([{ to: g * REFILL_LOW, ms: MOTION_MS.dip, ease: 'inOut' }, { to: g, ms: MOTION_MS.back, ease: 'out' }]);
  }, [run]);
  return [shown, refill];
}

/** 0..1 while pressed, eased, for the colour rung. */
function usePressK() {
  const [down, setDown] = useState(false);
  const k = useTweened(down ? 1 : 0, { ms: MOTION_MS.colour });
  return { k, onPressIn: () => setDown(true), onPressOut: () => setDown(false) };
}

/** Fires a success haptic once when a value first lands on its goal. */
function useLandHaptic(v: number, goal: number) {
  const done = useRef(false);
  useEffect(() => {
    if (goal >= 0.999 && v >= 0.999 && !done.current) { done.current = true; tap('success'); }
  }, [v, goal]);
}

/* ---------------- bar ---------------- */

export function TravelBar({ share, value, format = (n) => String(Math.round(n)), colour = valueColour, height = 10, delayMs, label, style, live }: {
  share: number; value?: number; format?: (n: number) => string; colour?: (v: number) => string;
  height?: number; delayMs?: number; label?: React.ReactNode; style?: ViewStyle;
  /** a live bar (a countdown) follows its value straight, no refill */
  live?: boolean;
}) {
  const goal = Math.max(0, Math.min(1, share));
  const [v, refill] = useRefill(goal, { delayMs: live ? 0 : delayMs });
  const press = usePressK();
  useLandHaptic(v, goal);
  const base = colour(v);
  const fill = press.k > 0.001 ? mixColour(base, rung(base), press.k) : base;
  const shown = value === undefined ? null : value * drawnShare(v, goal || 1);
  const body = (
    <View style={[{ gap: 6 }, style]}>
      {(label != null || shown !== null) && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          {typeof label === 'string' ? <Text style={{ color: C.ink2, fontSize: 13 }}>{label}</Text> : label ?? <View />}
          {shown !== null && <Text style={{ color: C.ink, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{format(shown)}</Text>}
        </View>
      )}
      <View style={{ height, borderRadius: height / 2, backgroundColor: C.paper2, overflow: 'hidden' }}>
        <View style={{ height: '100%', width: `${v * 100}%`, backgroundColor: fill, borderRadius: height / 2 }} />
      </View>
    </View>
  );
  if (live) return body;
  return <Pressable accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(goal * 100) }} onPressIn={press.onPressIn} onPressOut={press.onPressOut} onPress={() => { tap(); refill(); }}>{body}</Pressable>;
}

/* ---------------- meter ---------------- */

const STRIP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0];

export function RollingNumber({ value, style, from = 0, delayMs = MOTION_MS.seenDelay }: { value: string | number; style?: TextStyle; from?: number; delayMs?: number }) {
  const text = String(value);
  const p = parseCountable(text);
  const scale = p ? 10 ** p.decimals : 1;
  const target = p ? Math.round(p.n * scale) : 0;
  const shown = useTweened(target, { from: Math.round(from * scale), delayMs });
  const size = (style?.fontSize as number) ?? 15;
  const lh = Math.round(size * 1.2);
  if (!p || p.n < 0) return <Text style={style}>{text}</Text>;
  const digits = Math.max(meterDigits(Math.max(target, shown)), p.decimals + 1);
  const faces = meterFaces(shown, digits);
  const t: TextStyle = { ...style, lineHeight: lh, height: lh, fontVariant: ['tabular-nums'] };
  const cells: React.ReactNode[] = [];
  for (let place = digits - 1; place >= 0; place--) {
    const open = place < p.decimals + 1 || shown >= 10 ** place - 0.5;
    if (!open) continue;
    const intPlace = place - p.decimals;
    cells.push(
      <View key={`d${place}`} style={{ height: lh, overflow: 'hidden' }}>
        <View style={{ transform: [{ translateY: -faces[place] * lh }] }}>
          {STRIP.map((d, i) => <Text key={i} style={t}>{d}</Text>)}
        </View>
      </View>,
    );
    if (intPlace > 0 && intPlace % 3 === 0 && p.group) cells.push(<Text key={`g${place}`} style={t}>{p.group}</Text>);
    if (place === p.decimals && p.decimals > 0) cells.push(<Text key="dec" style={t}>{p.dec}</Text>);
  }
  return (
    <View accessible accessibilityLabel={text} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      {!!p.pre && <Text style={t}>{p.pre}</Text>}
      {cells}
      {!!p.post && <Text style={t}>{p.post}</Text>}
    </View>
  );
}

/* ---------------- ring ---------------- */

type RingSpec = { share: number; colour?: (v: number) => string };

export function Ring({ rings, size = 112, stroke = 11, gap = 4, children, onPress }: {
  rings: RingSpec[]; size?: number; stroke?: number; gap?: number;
  children?: (drawn: number[]) => React.ReactNode; onPress?: () => void;
}) {
  const g = (i: number) => Math.max(0, Math.min(1, rings[i]?.share ?? 0));
  const a = useRefill(g(0), { ms: MOTION_MS.ring });
  const b = useRefill(g(1), { ms: MOTION_MS.ring, delayMs: MOTION_MS.seenDelay + 120 });
  const c = useRefill(g(2), { ms: MOTION_MS.ring, delayMs: MOTION_MS.seenDelay + 240 });
  const drivers = [a, b, c].slice(0, rings.length);
  const press = usePressK();
  useLandHaptic(a[0], g(0));
  return (
    <Pressable onPressIn={press.onPressIn} onPressOut={press.onPressOut} onPress={() => { tap(); drivers.forEach(([, r]) => r()); onPress?.(); }}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        {rings.map((r, i) => {
          const rad = size / 2 - stroke / 2 - i * (stroke + gap);
          if (rad <= stroke / 2) return null;
          const v = drivers[i][0];
          const base = (r.colour ?? ((x: number) => ringColour(i, x)))(v);
          const col = press.k > 0.001 ? mixColour(base, rung(base), press.k) : base;
          const circ = 2 * Math.PI * rad;
          return [
            <Circle key={`t${i}`} cx={size / 2} cy={size / 2} r={rad} fill="none" stroke={r.colour ? mixColour(r.colour(1), '#fffdf8', 0.82) : ringTrack(i)} strokeWidth={stroke} />,
            v > 0.002 ? <Circle key={`a${i}`} cx={size / 2} cy={size / 2} r={rad} fill="none" stroke={col} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${circ} ${circ}`} strokeDashoffset={circ * (1 - v)} /> : null,
          ];
        })}
      </Svg>
      {children?.(drivers.map(([v], i) => drawnShare(v, g(i) || 1)))}
    </Pressable>
  );
}
