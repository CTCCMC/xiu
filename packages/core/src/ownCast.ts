import type { Scene } from './types';
import type { OwnCast } from './castTypes';

/** The scene with the learner's own person in it, when they chose one for this initial. */
export function ownScene(scene: Scene | null | undefined, mine: OwnCast | null | undefined): Scene | null {
  if (!scene) return null;
  const own = mine?.[scene.initial ?? '']?.trim();
  return own ? { ...scene, person: own } : scene;
}

/** Xiu's story told with the learner's own person: the folk name at the start is swapped for theirs. */
export function ownStory(story: string | null | undefined, scene: Scene | null | undefined, mine: OwnCast | null | undefined): string | null {
  if (!story) return null;
  const folk = scene?.person;
  const own = mine?.[scene?.initial ?? '']?.trim();
  if (!folk || !own || !story.startsWith(folk)) return story;
  return own + story.slice(folk.length);
}
