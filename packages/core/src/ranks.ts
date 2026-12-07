// Scholar ranks by HSK level, creator titles by points, streak milestones.

export const SCHOLAR_RANKS = [
  { level: 1, title: 'Khóa sinh' },
  { level: 2, title: 'Tú tài' },
  { level: 3, title: 'Cử nhân' },
  { level: 4, title: 'Tiến sĩ' },
  { level: 5, title: 'Hoàng giáp' },
  { level: 6, title: 'Thám hoa' },
  { level: 7, title: 'Bảng nhãn' },
  { level: 8, title: 'Trạng nguyên' },
  { level: 9, title: 'Trạng nguyên' },
];

export function scholarTitle(level: number): string {
  return SCHOLAR_RANKS.find((r) => r.level === level)?.title ?? 'Khóa sinh';
}

export function creatorTitle(points: number): string {
  if (points >= 500) return 'Thi sĩ';
  if (points >= 100) return 'Văn nhân';
  return 'Học trò';
}

export const STREAK_MILESTONES = [
  { days: 7, glyph: '七', reward: 'Dấu Bảy ngày' },
  { days: 30, glyph: '月', reward: 'Dấu Trăng' },
  { days: 100, glyph: '百', reward: 'Khung Bách nhật' },
  { days: 365, glyph: '年', reward: 'Dấu Niên' },
];

export function nextMilestone(days: number) {
  return STREAK_MILESTONES.find((m) => m.days > days) ?? null;
}
