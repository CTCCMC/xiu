export interface Scene {
  initial: string;
  final: string;
  tone: number;
  person: string | null;
  place: string | null;
  spot: string | null;
}

export interface Character {
  hanzi: string;
  level: number;
  ord: number;
  pinyin: string;
  pinyin_num: string;
  hanviet: string | null;
  meaning: string | null;
  en: string | null;
  traditional: string | null;
  components: { glyph: string; name: string | null }[];
  radical: string | null;
  strokes: number | null;
  scene: Scene | null;
  examples: string[];
  default_post_id: string | null;
  status: 'draft' | 'reviewed';
  /** Xiu's memory story: the scene plus the parts, ending in ": <meaning>." */
  story?: string | null;
  story_status?: 'draft' | 'approved' | null;
}

export interface Word {
  word: string;
  level: number;
  pinyin: string;
  hanviet: string | null;
  meaning: string | null;
  transfer: 'Giống' | 'Gần giống' | 'Bẫy' | 'Không gợi ý' | string | null;
  transfer_note: string | null;
  pos: string | null;
}

export type ItemType = 'char' | 'word' | 'sentence' | 'class';

export interface CardRow {
  user_id: string;
  item_type: ItemType;
  item_id: string;
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review: string | null;
}

export type PostKind = 'poem' | 'text' | 'photo' | 'link' | 'voice' | 'video' | 'lesson';

export interface Post {
  id: string;
  author_id: string;
  hanzi: string | null;
  kind: PostKind;
  body: string | null;
  lines: string[] | null;
  media: { url: string; caption?: string; curve?: number[]; subs?: { s: number; e: number; zh: string; py: string; vi: string }[]; ocr?: { zh: string; py: string; vi: string; x: number; y: number; w: number; h: number }[] }[];
  url: string | null;
  is_lucbat: boolean;
  lat?: number | null;
  lng?: number | null;
  place?: string | null;
  city?: string | null;
  tags?: string[];
  cards?: MiniCard[] | null;
  tone_count?: number;
  class_id: string | null;
  status?: 'visible' | 'hidden' | 'removed';
  ai_label?: 'learning' | 'social' | 'offtopic' | 'spam' | 'unsafe' | null;
  downvote_count: number;
  like_count: number;
  comment_count: number;
  use_count: number;
  created_at: string;
  author?: { handle: string; display_name: string; seal_char: string };
  promo?: { slug: string; title: string } | null;
}

export interface Profile {
  id: string;
  handle: string;
  display_name: string;
  seal_char: string;
  invite_code: string;
  streak_freezes: number;
  is_creator: boolean;
  creator_verified: boolean;
  is_admin: boolean;
  seal_style?: string;
  theme?: string;
  frame?: string | null;
  exam_date?: string | null;
  birth_year?: number | null;
  /** When the learner finished the intro course; null = the home page still offers it. */
  intro_done_at?: string | null;
}

/** One question card inside a Bài mini (creator mini lesson). */
export interface MiniCard { hanzi: string; question: string; options: string[]; answer: number; explain?: string }

export interface DailyPick {
  day: string;
  word: { word: string; pinyin: string; hanviet: string | null; meaning: string | null; level: number } | null;
  best_post_id: string | null;
}
