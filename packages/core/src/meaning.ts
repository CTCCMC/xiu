import type { Character } from './types';

/** Dictionary senses that are names, dynasties or abbreviations, never the word a learner needs first. */
const NOT_THE_WORD = /^(họ\b|viết tắt|nhà [A-ZĐ]|triều |tiền tố|tên )|\[[A-Za-z]+\d/i;

/** The meaning a story ends on: the text after its last ": ", without the full stop. */
export function storyMeaning(story: string | null | undefined): string | null {
  if (!story) return null;
  const i = story.lastIndexOf(': ');
  if (i < 0) return null;
  const m = story.slice(i + 2).trim().replace(/\.$/, '');
  return m || null;
}

/** The everyday meaning of a character: the story's meaning first, else the first dictionary sense that is not a surname, dynasty or abbreviation. */
export function mainMeaning(ch: Pick<Character, 'meaning'> & { story?: string | null }, n = 1): string {
  const fromStory = storyMeaning(ch.story);
  if (fromStory) return fromStory;
  const parts = (ch.meaning ?? '').split(' / ').map((s) => s.trim()).filter(Boolean);
  const good = parts.filter((s) => !NOT_THE_WORD.test(s));
  return (good.length ? good : parts).slice(0, n).join(', ');
}
