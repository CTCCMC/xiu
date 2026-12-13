export interface CastExample { hanzi: string; pinyin: string }
export interface CastInitial { house: string; initial: string; person: string; picture: string; tip: string; examples: CastExample[] }
export interface CastFinal { region: string; final: string; place: string; tip: string; examples: CastExample[] }
export interface CastTone { tone: number; spot: string; contour: string; tip: string; examples: CastExample[] }

/** The learner's own people, by initial ('' is the empty initial). Missing = Xiu's folk character. */
export type OwnCast = Record<string, string>;
