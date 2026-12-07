# Xiu (秀)

Tiếng Trung, kiểu người Việt. Chinese for Vietnamese learners, HSK 1 to 9: Hán Việt as a bridge, component and sound mnemonics, FSRS review, a TikTok-style feed, câu nhớ posts, streaks with friends, creator classes.

## Layout

| Path | What |
| --- | --- |
| `apps/web` | Next.js web app (getxiu.com): study, review, feed, posts, streaks, groups, classes with web checkout, creator studio, admin |
| `apps/mobile` | Expo app (iOS, Android): feed-first, lessons, review, compose, streaks, profile, Pro via RevenueCat, rewarded ads via AdMob |
| `packages/core` | Shared logic: FSRS scheduling, pinyin and Vietnamese answer checking, lục bát checker, feed builder, pricing |
| `content` | HSK 1 to 2 draft dataset and build/seed scripts |
| `supabase/migrations` | Database schema, RLS, RPCs |
| `scripts/e2e-api.mts` | Live API checks with two test accounts |

## Run

```
npm install
npm run web          # http://localhost:3000, needs apps/web/.env.local (see .env.example)
npm run mobile       # Expo, needs apps/mobile/.env
npm test             # core unit tests
```

## Content

All characters, words and components are status `draft` until reviewed in /quan-tri (admin) or the review Sheet.
Data sources and licences: HSK 3.0 list (MIT), Hán Việt wordlist (MIT), CVDICT (CC BY-SA 4.0), makemeahanzi strokes (LGPL / Arphic), Unihan.

## Setup still needed by the owner

See `docs/LAUNCH_CHECKLIST.md`.
