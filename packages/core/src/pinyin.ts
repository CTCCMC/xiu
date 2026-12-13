// Pinyin helpers: tone marks <-> tone numbers, answer checking, Vietnamese diacritic stripping.

const MARKS: Record<string, string[]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
};

const MARK_TO_BASE: Record<string, [string, number]> = {};
for (const [base, list] of Object.entries(MARKS)) list.forEach((m, i) => (MARK_TO_BASE[m] = [base, i + 1]));

/** "kǎo shì" -> "kao3 shi4". Neutral tone gets 5. */
export function marksToNumbers(py: string): string {
  return py
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map((syl) => {
      let tone = 5;
      let out = '';
      for (const ch of syl) {
        const hit = MARK_TO_BASE[ch];
        if (hit) {
          out += hit[0];
          tone = hit[1];
        } else out += ch;
      }
      out = out.replace(/[^a-zü]/g, '');
      return out ? out + tone : '';
    })
    .filter(Boolean)
    .join(' ');
}

/** "kao3" -> "kǎo". Follows the a/e > ou > last-vowel rule. */
export function numbersToMarks(syl: string): string {
  const m = syl.toLowerCase().replace('v', 'ü').match(/^([a-zü]+)([1-5])$/);
  if (!m) return syl;
  const [, body, t] = m;
  const tone = Number(t);
  if (tone === 5) return body;
  let idx = body.search(/[ae]/);
  if (idx < 0 && body.includes('ou')) idx = body.indexOf('o');
  if (idx < 0) {
    for (let i = body.length - 1; i >= 0; i--) if ('aeiouü'.includes(body[i])) { idx = i; break; }
  }
  if (idx < 0) return body;
  const v = body[idx];
  return body.slice(0, idx) + MARKS[v][tone - 1] + body.slice(idx + 1);
}

/** Splits a run like "kaoshi34" or "kao3shi4" into numbered syllables when possible. */
export function normalizePinyinAnswer(input: string): string {
  const s = input.toLowerCase().trim().replace(/u:/g, 'ü').replace(/v/g, 'ü');
  if (/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(s)) return marksToNumbers(s);
  return s.replace(/([a-zü]+)([1-5])\s*/g, '$1$2 ').trim();
}

function letters(x: string): string {
  return marksToNumbers(x).replace(/[^a-zü]/g, '');
}

function tones(x: string): number[] {
  const s = x.toLowerCase();
  const out: number[] = [];
  for (const ch of s) {
    if (MARK_TO_BASE[ch]) out.push(MARK_TO_BASE[ch][1]);
    else if (/[1-4]/.test(ch)) out.push(Number(ch));
  }
  return out;
}

/** True when the typed pinyin matches the expected pinyin (marks or numbers, spaces ignored). */
export function pinyinMatches(typed: string, expected: string): { ok: boolean; toneOnly: boolean } {
  const t = typed.replace(/u:/g, 'ü').replace(/v/g, 'ü');
  const sameLetters = letters(t) === letters(expected) && letters(t).length > 0;
  const sameTones = tones(t).join() === tones(expected).join();
  return { ok: sameLetters && sameTones, toneOnly: sameLetters && !sameTones };
}

/** Vietnamese without diacritics, lowercase: "Khảo thí" -> "khao thi". */
export function stripVietnamese(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

/** Loose match for Hán Việt or meaning answers: any slash-separated option, diacritics optional. */
export function meaningMatches(typed: string, expected: string): boolean {
  const t = stripVietnamese(typed).replace(/[^a-z0-9 ]/g, '').trim();
  if (!t) return false;
  return expected
    .split(/[\/,;]/)
    .map((x) => stripVietnamese(x).replace(/\([^)]*\)/g, '').replace(/[^a-z0-9 ]/g, '').trim())
    .filter(Boolean)
    .some((opt) => opt === t || (t.length >= 3 && opt.includes(t)));
}

export function toneOf(syllableWithMark: string): number {
  const n = marksToNumbers(syllableWithMark);
  const d = n.match(/([1-5])$/);
  return d ? Number(d[1]) : 5;
}

/**
 * The sound scene as a sentence a Vietnamese speaker would actually say. The tone spots are
 * directions: Trên, Dưới, Ngoài are places ("ở trên"), but Lên and Xuống are movements, so they
 * take "đi" ("Xúy Vân đi xuống ngã ba đồng"), never "ở xuống".
 */
export function sceneLine(s: { person?: string | null; spot?: string | null; place?: string | null } | null | undefined): string {
  if (!s) return '';
  const spot = (s.spot ?? '').toLowerCase().trim();
  const place = (s.place ?? '').toLowerCase().trim();
  const verb = spot === 'lên' || spot === 'xuống' ? 'đi' : 'ở';
  return [s.person, verb, spot, place].filter(Boolean).join(' ');
}

/**
 * How much the Hán Việt reading helps, said as what the learner should do. The data keeps its
 * four codes (Giống, Gần giống, Bẫy, Không gợi ý); this is only how they are shown.
 */
export function transferChip(code: string | null | undefined): { label: string; tip: string; tone: 'teal' | 'warn' | 'seal' | 'plain' } | null {
  switch (code) {
    case 'Giống': return { label: 'Đoán ra ngay', tip: 'Âm Hán Việt nói luôn nghĩa, như tiếng Việt.', tone: 'teal' };
    case 'Gần giống': return { label: 'Gần nghĩa', tip: 'Âm Hán Việt gợi gần đúng nghĩa, chỉ lệch một chút.', tone: 'warn' };
    case 'Bẫy': return { label: 'Coi chừng bẫy', tip: 'Nghe quen trong tiếng Việt nhưng nghĩa khác hẳn.', tone: 'seal' };
    case 'Không gợi ý': return { label: 'Học như từ mới', tip: 'Âm Hán Việt không giúp đoán nghĩa, học từ này như một từ hoàn toàn mới.', tone: 'plain' };
    default: return null;
  }
}
