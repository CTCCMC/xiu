# Xiu true motion

Adapted from the HandCapture motion system (True motion v5, colour motion, the ring primitive) and tuned to Xiu's ink-and-paper palette. Rules live in `packages/core/src/motion.ts`, shared by both apps. Pieces: `apps/web/src/components/motion.tsx` (web) and `apps/mobile/src/ui/motion.tsx` (phone).

## The rules

1. **Everything travels, nothing jumps.** A value passes through every value on its way. Interrupted, it carries on from where it is.
2. **Springs only where a thing lands** (a leaderboard row taking its place). Data (numbers, bars, rings) eases and never bounces, because an overshoot shows a wrong value.
3. **A number rides the same driver as its picture.** A bar's number counts up while the bar fills, dips and climbs back on a refill, and lands on the same frame. Numbers turn like a meter: a digit turns only while the one to its right passes 9.
4. **Colour travels with the value.** Pale gold while filling, gold growing, jade when done. Seal red only for wrong or out of time, flame only for the streak. Hover steps one rung deeper on its own hue (OKLCH), never a glow.
5. **Moves when seen, never on mount.** A block rises in once a fifth of it is on screen (`PageReveal` in the Shell, no opt-in). Bars and rings start a beat later.
6. **Every element answers the hand.** Press sinks to 0.97. A mouse resting 90 ms on a bar or ring refills it (down to a third, back up in one path) and steps its colour. On the phone a tap does the same, with a light haptic, and a goal reached lands with a success haptic.
7. **Only live things keep moving:** the quiz countdown (jade, then gold, then seal red in the last fifth) and the live dot on the scoreboard.
8. **Reduce Motion:** every value at its end at once.

## Use the kit, never your own

| Need | Web | Phone |
|---|---|---|
| A progress or share bar | `TravelBar` | `TravelBar` |
| A headline number | `RollingNumber` | `RollingNumber` |
| A ring or concentric set | `Ring` | `Ring` |
| A list that re-sorts | `useFlip` + `data-flip` | (rows re-render) |
| A grid of cells popping in | class `cell` + `--i` | |
| A custom value | `useTweened` / `useRefill` | same |

No page writes its own `requestAnimationFrame`, width transition, `<circle>` arc or colour hex for a state: use the kit and `HUE`, `valueColour`, `clockColour`, `masteryColour` from `@xiu/core`.

## Where it is applied

Web: home (meter on due cards and streak, mastery ring and three bars, HSK cells pop in and wear the mastery ladder, the 12-week heat map), review and lesson progress, study group goal, live quiz (countdown colour, score meter, scoreboard rows glide), leaderboard (rows glide, score bars, meter scores), streak (meter, bar to the next milestone), creator studio KPIs.

Phone: lesson progress, study group goal, live quiz countdown colour and score meters, leaderboard scores, streak, profile stats.
