import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type TextStyle, type ViewStyle, ScrollView } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path, Polyline } from 'react-native-svg';
import { WEB_ORIGIN } from '@/lib/supabase';
import { C } from '@/lib/theme';

export const tap = (kind: 'light' | 'success' | 'warn' = 'light') => {
  if (Platform.OS === 'web') return;
  if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else if (kind === 'warn') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
};

export function T({ children, style, han, numberOfLines }: { children: React.ReactNode; style?: TextStyle | TextStyle[]; han?: boolean; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[{ color: C.ink, fontSize: 15 }, han && { fontFamily: 'serif' }, style as TextStyle]}>{children}</Text>;
}

/** Size scale shared by every tappable thing: sm 36, md 48, lg 56; icons 44 (52 on the feed rail); pills 32. */
export const SIZE = { sm: 36, md: 48, lg: 56, icon: 44, rail: 52, pill: 32 } as const;

/** Button with a spring press-scale and a light haptic. */
export function Btn({ title, onPress, kind = 'primary', size = 'md', block, disabled, style }: { title: string; onPress?: () => void; kind?: 'primary' | 'dark' | 'soft' | 'gold'; size?: 'sm' | 'md' | 'lg'; block?: boolean; disabled?: boolean; style?: ViewStyle }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const bg = kind === 'primary' ? C.seal : kind === 'dark' ? C.ink : kind === 'gold' ? C.gold : C.paper2;
  const fg = kind === 'soft' || kind === 'gold' ? C.ink : '#FFF6EE';
  const h = SIZE[size];
  const { flex, width, alignSelf, ...inner } = StyleSheet.flatten(style) ?? {};
  return (
    <Pressable disabled={disabled} accessibilityRole="button" style={{ flex, width, alignSelf: alignSelf ?? (block ? 'stretch' : block === false ? 'flex-start' : undefined) }} onPressIn={() => (s.value = withSpring(0.96, { damping: 15, stiffness: 400 }))}
      onPressOut={() => (s.value = withSpring(1, { damping: 12, stiffness: 300 }))} onPress={() => { tap(); onPress?.(); }}>
      <Animated.View style={[styles.btn, { height: h, paddingHorizontal: size === 'sm' ? 12 : 18, borderRadius: size === 'sm' ? 10 : 14, backgroundColor: bg, opacity: disabled ? 0.45 : 1 }, a, inner]}>
        <Text numberOfLines={1} style={{ color: fg, fontWeight: '700', fontSize: size === 'sm' ? 13 : size === 'lg' ? 17 : 15 }}>{title}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** Round icon button. `on` fills it with the seal colour, `dark` with ink. */
export function IconBtn({ icon, onPress, label, size = 'icon', on, dark, han }: { icon: string; onPress?: () => void; label: string; size?: 'icon' | 'rail' | 'sm'; on?: boolean; dark?: boolean; han?: boolean }) {
  const d = SIZE[size];
  const bg = on ? C.seal : dark ? C.ink : C.card;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={() => { tap(); onPress?.(); }}
      style={({ pressed }) => ({ width: d, height: d, borderRadius: d / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', borderWidth: on || dark ? 0 : 1, borderColor: C.line, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Text style={{ fontSize: d * 0.38, color: on || dark ? '#FFF6EE' : C.ink, fontFamily: han ? 'serif' : undefined, fontWeight: han ? '700' : '400' }}>{icon}</Text>
    </Pressable>
  );
}

/** Tappable pill for filters and quick choices. */
export function Pill({ text, onPress, active, tone = 'plain', han }: { text: string; onPress?: () => void; active?: boolean; tone?: 'plain' | 'dark' | 'glass'; han?: boolean }) {
  const bg = active ? C.ink : tone === 'dark' ? C.ink : tone === 'glass' ? 'rgba(20,16,13,.6)' : C.card;
  const fg = active || tone !== 'plain' ? C.paper : C.ink;
  return (
    <Pressable accessibilityRole="button" onPress={() => { tap(); onPress?.(); }}
      style={({ pressed }) => ({ height: SIZE.pill, paddingHorizontal: 12, borderRadius: 999, backgroundColor: bg, justifyContent: 'center', borderWidth: active || tone !== 'plain' ? 0 : 1, borderColor: C.line, opacity: pressed ? 0.8 : 1 })}>
      <Text style={{ color: fg, fontWeight: '600', fontSize: han ? 18 : 13, fontFamily: han ? 'serif' : undefined }}>{text}</Text>
    </Pressable>
  );
}

/** Segmented control (tabs). */
export function Seg<T extends string>({ items, value, onChange }: { items: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, alignSelf: 'flex-start', maxWidth: '100%' }}
      contentContainerStyle={{ flexDirection: 'row', padding: 4, gap: 4, backgroundColor: C.paper2, borderRadius: 12 }}>
      {items.map(([k, l]) => (
        <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: value === k }} onPress={() => { tap(); onChange(k); }}
          style={{ height: SIZE.sm, paddingHorizontal: 14, borderRadius: 9, justifyContent: 'center', backgroundColor: value === k ? C.card : 'transparent' }}>
          <Text style={{ fontWeight: '700', fontSize: 13, color: value === k ? C.ink : C.ink3 }}>{l}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** Grid of link tiles with a glyph, two per row (Tôi > Khám phá). */
export function Tiles({ items }: { items: { to: string; g: string; title: string; sub: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map((it) => (
        <Pressable key={it.to} accessibilityRole="link" onPress={() => { tap(); router.push(it.to as never); }}
          style={({ pressed }) => ({ width: '48.8%', minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, opacity: pressed ? 0.85 : 1 })}>
          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.paper2, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: 'serif', fontWeight: '700', fontSize: 18, color: C.seal }}>{it.g}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontWeight: '700', color: C.ink }}>{it.title}</Text>
            <Text numberOfLines={2} style={{ fontSize: 12, color: C.ink3 }}>{it.sub}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** Empty state: a glyph, one line saying why it is empty, an optional next step. */
export function Empty({ g, title, sub, action }: { g: string; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <View style={[styles.box, { alignItems: 'center', gap: 8, paddingVertical: 28 }]}>
      <Seal ch={g} size={52} />
      <Text style={{ fontSize: 17, fontWeight: '700', color: C.ink, textAlign: 'center' }}>{title}</Text>
      {!!sub && <Text style={{ color: C.ink3, textAlign: 'center', lineHeight: 20 }}>{sub}</Text>}
      {action}
    </View>
  );
}

/** Screen header for stack screens: back, title, optional subtitle and action. */
export function ScreenHeader({ title, sub, action, dark }: { title: string; sub?: string; action?: React.ReactNode; dark?: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconBtn icon="←" label="Quay lại" size="sm" onPress={() => router.back()} dark={dark} />
        <Text style={{ flex: 1, fontSize: 24, fontWeight: '800', color: dark ? C.paper : C.ink }} numberOfLines={1}>{title}</Text>
        {action}
      </View>
      {!!sub && <Text style={{ color: dark ? '#cbbfaf' : C.ink3, fontSize: 14, lineHeight: 20 }}>{sub}</Text>}
    </View>
  );
}

export function Seal({ ch, size = 40, bg = C.seal, fg = '#FFF6EE' }: { ch: string; size?: number; bg?: string; fg?: string }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: fg, fontSize: size * 0.48, fontWeight: '700', fontFamily: 'serif' }}>{ch}</Text>
    </View>
  );
}

export function Flame({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1 2.5 2 3 .5-3-.5-6 .5-9z" fill={C.flame} />
      <Path d="M12 13c.6 1.4 2 2 2 3.6a2 2 0 0 1-4 0c0-1 .6-1.6 1-2 .3.6.6.9 1 1 .1-1.2-.2-1.8 0-2.6z" fill={C.gold} />
    </Svg>
  );
}

/** Seal stamp that drops in with an overshoot: used for correct answers and milestones. */
export function Stamp({ ch = '對', size = 84, trigger }: { ch?: string; size?: number; trigger: number }) {
  const s = useSharedValue(0);
  useEffect(() => {
    if (!trigger) return;
    s.value = 0;
    s.value = withSpring(1, { damping: 9, stiffness: 180, mass: 0.7 });
    tap('success');
  }, [trigger, s]);
  const a = useAnimatedStyle(() => ({
    opacity: Math.min(1, s.value * 1.6),
    transform: [{ scale: 2.4 - 1.4 * s.value }, { rotate: `${-18 + 10 * s.value}deg` }],
  }));
  if (!trigger) return null;
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: 26, top: 110 }, a]}><Seal ch={ch} size={size} /></Animated.View>;
}

/** Ink blot that bursts where the user double-taps to like. */
export function InkBlot({ x, y, trigger }: { x: number; y: number; trigger: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (!trigger) return;
    p.value = 0;
    p.value = withTiming(1, { duration: 700, easing: Easing.bezier(0.2, 0.9, 0.3, 1) });
  }, [trigger, p]);
  const a = useAnimatedStyle(() => ({
    opacity: p.value < 0.45 ? 0.9 : 0.9 * (1 - (p.value - 0.45) / 0.55),
    transform: [{ scale: p.value < 0.45 ? 0.2 + 2 * p.value : 1.1 + 0.3 * (p.value - 0.45) }],
  }));
  if (!trigger) return null;
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - 70, top: y - 70, width: 140, height: 140, borderRadius: 70, backgroundColor: C.seal }, a]} />;
}

/** Shake for wrong answers: 4 px, no red flash. */
export function useShake() {
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const shake = () => {
    tap('warn');
    x.value = withSequence(withTiming(-4, { duration: 60 }), withTiming(4, { duration: 60 }), withTiming(-3, { duration: 60 }), withTiming(2, { duration: 60 }), withTiming(0, { duration: 60 }));
  };
  return { style, shake };
}

// ---------- stroke order ----------
const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);
const strokeCache = new Map<string, { strokes: string[]; medians: number[][][] } | null>();

function polyLength(pts: number[][]) {
  let n = 0;
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return Math.max(n, 1) + 140; // add the stroke width so the round caps finish too
}

function Stroke({ d, median, index, clipId, speed, replay }: { d: string; median: number[][]; index: number; clipId: string; speed: number; replay: number }) {
  const len = polyLength(median);
  const off = useSharedValue(len);
  useEffect(() => {
    off.value = len;
    off.value = withDelay(index * speed, withTiming(0, { duration: speed, easing: Easing.bezier(0.5, 0, 0.3, 1) }));
  }, [replay, index, speed, off, len]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: off.value }));
  return (
    <G>
      <Path d={d} fill="#E6DDCC" />
      <AnimatedPolyline animatedProps={props} points={median.map((p) => p.join(',')).join(' ')} clipPath={`url(#${clipId})`}
        fill="none" stroke={C.ink} strokeWidth={128} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${len} ${len}`} />
    </G>
  );
}

/** Draws a character stroke by stroke (makemeahanzi data served by the web app). */
export function StrokeChar({ hanzi, size = 240, speed = 420, replay = 0 }: { hanzi: string; size?: number; speed?: number; replay?: number }) {
  const [data, setData] = useState(strokeCache.get(hanzi));
  useEffect(() => {
    if (strokeCache.has(hanzi)) { setData(strokeCache.get(hanzi)); return; }
    let alive = true;
    fetch(`${WEB_ORIGIN}/strokes/${hanzi.codePointAt(0)!.toString(16)}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { strokeCache.set(hanzi, d); if (alive) setData(d); })
      .catch(() => { strokeCache.set(hanzi, null); if (alive) setData(null); });
    return () => { alive = false; };
  }, [hanzi]);
  if (!data) return <Text style={{ fontSize: size * 0.8, fontFamily: 'serif', color: C.ink }}>{hanzi}</Text>;
  const base = hanzi.codePointAt(0)!.toString(16);
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024">
      <Defs>{data.strokes.map((s, i) => <ClipPath id={`k${base}${i}`} key={i}><Path d={s} /></ClipPath>)}</Defs>
      <G transform="scale(1,-1) translate(0,-900)">
        {data.strokes.map((s, i) => <Stroke key={i} d={s} median={data.medians[i]} index={i} clipId={`k${base}${i}`} speed={speed} replay={replay} />)}
      </G>
    </Svg>
  );
}

export function Chip({ text, tone = 'plain' }: { text: string; tone?: 'plain' | 'teal' | 'warn' | 'seal' }) {
  const bg = { plain: C.paper2, teal: C.tealSoft, warn: C.warnSoft, seal: '#F6DDD5' }[tone];
  const fg = { plain: C.ink, teal: C.teal, warn: C.warn, seal: '#8F2716' }[tone];
  return <View style={{ backgroundColor: bg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' }}><Text style={{ color: fg, fontSize: 12, fontWeight: '700' }}>{text}</Text></View>;
}

export const styles = StyleSheet.create({
  btn: { height: 48, paddingHorizontal: 18, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  screen: { flex: 1, backgroundColor: C.paper },
  box: { backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 16 },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 14, fontSize: 16, color: C.ink },
  h1: { fontSize: 24, fontWeight: '800', color: C.ink },
  h2: { fontSize: 17, fontWeight: '700', color: C.ink },
  muted: { color: C.ink3, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
