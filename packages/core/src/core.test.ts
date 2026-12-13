import { test } from 'node:test';
import assert from 'node:assert/strict';
import { marksToNumbers, numbersToMarks, pinyinMatches, meaningMatches, stripVietnamese } from './pinyin';
import { checkLucBat, isLucBat, rhymes } from './lucbat';
import { review, previewIntervals, autoGrade, usualAnswerMs } from './scheduler';
import { splitSale } from './money';
import { mainMeaning, storyMeaning } from './meaning';
import { ownScene, ownStory } from './ownCast';
import { CAST_INITIALS, CAST_TONES } from './cast';

test('pinyin conversions', () => {
  assert.equal(marksToNumbers('kǎo shì'), 'kao3 shi4');
  assert.equal(numbersToMarks('kao3'), 'kǎo');
  assert.equal(numbersToMarks('dou1'), 'dōu');
  assert.equal(numbersToMarks('gui4'), 'guì');
  assert.equal(numbersToMarks('lv4'), 'lǜ');
});

test('pinyin answers', () => {
  assert.deepEqual(pinyinMatches('ti2', 'tí'), { ok: true, toneOnly: false });
  assert.deepEqual(pinyinMatches('tí', 'tí'), { ok: true, toneOnly: false });
  assert.deepEqual(pinyinMatches('ti3', 'tí'), { ok: false, toneOnly: true });
  assert.equal(pinyinMatches('kao3shi4', 'kǎoshì').ok, true);
});

test('vietnamese answers', () => {
  assert.equal(stripVietnamese('Khảo thí'), 'khao thi');
  assert.equal(meaningMatches('de', 'đề'), true);
  assert.equal(meaningMatches('cau hoi', 'câu hỏi, đề bài'), true);
  assert.equal(meaningMatches('xyz', 'câu hỏi'), false);
});

test('luc bat', () => {
  assert.equal(rhymes('đê', 'về'), true);
  assert.equal(isLucBat('Bé Na ngồi dưới bờ đê', 'Có người đội nón: bạn về thăm Na'), true);
  const c = checkLucBat('Bé Na ngồi dưới đê', 'Có người đội nón', ['Na', 'dưới'], ['bạn']);
  assert.equal(c.find((x) => x.key === 'six')!.ok, false);
  assert.equal(c.find((x) => x.key === 'sound')!.ok, true);
  assert.equal(c.find((x) => x.key === 'meaning')!.ok, false);
});

test('scheduler moves due date forward on Good', () => {
  const now = new Date('2026-12-07T00:00:00Z');
  const r1 = review(null, 'u', 'char', '考', 3, now);
  assert.ok(new Date(r1.due) > now);
  assert.equal(r1.reps, 1);
  const iv = previewIntervals(r1, new Date(r1.due));
  assert.ok(iv[1] && iv[4]);
});

test('revenue split', () => {
  const web = splitSale(299000, 'web');
  assert.equal(web.channelFee, 2990);
  assert.equal(web.creator + web.platform + web.channelFee, 299000);
  const ios = splitSale(349000, 'ios');
  assert.equal(ios.channelFee, 52350);
  assert.equal(ios.platform, Math.round((349000 - 52350) * 0.3));
});

test('tone classifier reads synthetic tones', async () => {
  const { pitchTrack, analyzeTones, scoreTones, expectedTones } = await import('./pitch');
  const sr = 16000;
  const lerp = (p: number[]) => (u: number) => { const k = u * (p.length - 1); const i = Math.min(p.length - 2, Math.floor(k)); return p[i] + (p[i + 1] - p[i]) * (k - i); };
  const T: Record<number, (u: number) => number> = { 1: lerp([235, 235]), 2: lerp([175, 185, 250]), 3: lerp([180, 150, 145, 175]), 4: lerp([270, 160]) };
  const seq = [3, 1, 2, 4, 1];
  const parts: number[] = [];
  for (const t of seq) {
    const n = Math.round(sr * 0.32); let ph = 0;
    for (let i = 0; i < n; i++) { const u = i / n; ph += (2 * Math.PI * T[t](u)) / sr; parts.push(Math.sin(Math.PI * u) ** 0.5 * (0.6 * Math.sin(ph) + 0.3 * Math.sin(2 * ph))); }
    for (let i = 0; i < sr * 0.08; i++) parts.push(0);
  }
  const r = analyzeTones(pitchTrack(Float32Array.from(parts), sr), seq.length);
  assert.deepEqual(r.detected, seq);
  assert.equal(scoreTones([3, 3] as any, [2, 3]).score, 100);
  assert.deepEqual(expectedTones('你好!', (h) => ({ 你: 'ni3', 好: 'hao3' } as Record<string, string>)[h]).tones, [3, 3]);
});

test('motion: tweens, meter, colour ladder', async () => {
  const m = await import('./motion');
  assert.equal(m.tweenAt(0, 10, 0, 100), 0);
  assert.equal(m.tweenAt(0, 10, 200, 100), 10);
  assert.ok(m.tweenAt(0, 10, 50, 100) > 5, 'ease-out is past half way at half time');
  assert.deepEqual(m.meterFaces(1299, 4).map((x) => Math.floor(x)), [9, 9, 2, 1]);
  const f = m.meterFaces(129.5, 3);
  assert.ok(f[1] > 2 && f[1] < 3, 'tens digit turns while the ones pass 9');
  assert.equal(m.meterFaces(125, 3)[1], 2, 'tens digit rests while ones are mid-way');
  const p = m.parseCountable('12.500 ₫')!;
  assert.equal(p.n, 12500);
  assert.equal(m.formatCountable(p, 1234567), '1.234.567 ₫');
  assert.equal(m.parseCountable('3/5'), null);
  for (const hex of ['#e7b651', '#0f766e', '#f6f1e7']) assert.equal(m.oklchToHex(m.hexToOklch(hex)), hex);
  assert.equal(m.valueColour(1), m.HUE.jade);
  assert.equal(m.valueColour(0), m.HUE.paleGold);
  assert.ok(m.hexToOklch(m.rung(m.HUE.gold)).l < m.hexToOklch(m.HUE.gold).l, 'a rung up is deeper');
  assert.equal(m.rung(m.HUE.seal), m.HUE.seal, 'seal red stays itself');
  assert.equal(m.clockColour(0.1), m.HUE.seal);
  assert.match(m.springCss(m.SPRING.land).easing, /^linear\(0, .*1\)$/);
  assert.equal(m.flipDelta({ x: 0, y: 40 }, { x: 0, y: 0 })!.dy, 40);
});

test('autoGrade decides the grade from what the app saw', () => {
  const g = (f: Parameters<typeof autoGrade>[0]) => autoGrade(f).grade;
  assert.equal(g({ correct: false, attempts: 2, ms: 3000 }), 1);
  assert.equal(g({ correct: true, attempts: 1, revealed: true, ms: 3000 }), 1);
  assert.equal(g({ correct: true, attempts: 2, ms: 3000 }), 2);
  assert.equal(g({ correct: true, attempts: 1, hint: true, ms: 3000 }), 2);
  assert.equal(g({ correct: true, attempts: 1, toneSlip: true, ms: 3000 }), 2);
  assert.equal(g({ correct: true, attempts: 1, ms: 20000, usualMs: 5000 }), 2);
  assert.equal(g({ correct: true, attempts: 1, ms: 5000, usualMs: 5000, state: 2 }), 3);
  // Fast earns Easy only on a card already in review.
  assert.equal(g({ correct: true, attempts: 1, ms: 2000, usualMs: 5000, state: 2 }), 4);
  assert.equal(g({ correct: true, attempts: 1, ms: 2000, usualMs: 5000, state: 1 }), 3);
  assert.equal(usualAnswerMs([1000, 2000]), null);
  assert.equal(usualAnswerMs([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => x * 1000)), 6000);
});

test('mainMeaning skips surnames and prefers the story', () => {
  assert.equal(storyMeaning('Mỵ Nương đi lên đồng cỏ, mặt trời và mặt trăng cùng chiếu: sáng; ngày mai (明天).'), 'sáng; ngày mai (明天)');
  assert.equal(mainMeaning({ meaning: 'họ [San1] / ba / 3' }), 'ba');
  assert.equal(mainMeaning({ meaning: 'nhà Thương (khoảng 1600-1046 TCN) / họ [Shang1] / thương mại' }), 'thương mại');
  assert.equal(mainMeaning({ meaning: 'họ [Dong1] / phía đông', story: 'x: phía đông.' }), 'phía đông');
});

test('own cast swaps the folk person in scenes and stories', () => {
  const sc = { initial: 'h', final: 'ao', tone: 3, person: 'Chị Hằng', place: 'Cái ao', spot: 'Dưới' };
  assert.equal(ownScene(sc, { h: 'Chị Hoa' })?.person, 'Chị Hoa');
  assert.equal(ownScene(sc, { b: 'Bố' })?.person, 'Chị Hằng');
  assert.equal(ownStory('Chị Hằng ở dưới cái ao: tốt.', sc, { h: 'Chị Hoa' }), 'Chị Hoa ở dưới cái ao: tốt.');
  assert.equal(CAST_INITIALS.length, 22);
  assert.equal(CAST_TONES.length, 5);
});
