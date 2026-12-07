import { test } from 'node:test';
import assert from 'node:assert/strict';
import { marksToNumbers, numbersToMarks, pinyinMatches, meaningMatches, stripVietnamese } from './pinyin';
import { checkLucBat, isLucBat, rhymes } from './lucbat';
import { review, previewIntervals } from './scheduler';
import { splitSale } from './money';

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
