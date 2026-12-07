# Xiu launch checklist

Everything below needs Michael's accounts, money or a legal entity. The code is ready for each step.

## 1. Web (Vercel)

- [ ] Import CTCCMC/xiu into Vercel. Root directory: `apps/web`. Framework: Next.js.
- [ ] Environment variables (Production and Preview):
  - `NEXT_PUBLIC_SUPABASE_URL` = https://umutptqootbybsnmetek.supabase.co
  - `NEXT_PUBLIC_SUPABASE_KEY` = the publishable key (in `.env.example`)
  - `XIU_SERVER_SECRET` = the server secret (ask Claude or read `private.app_secrets` in Supabase SQL editor)
  - `ANTHROPIC_API_KEY` = for AI moderation of posts (optional `MODERATION_MODEL`, default claude-haiku-5-5)
  - `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`
  - `REVENUECAT_WEBHOOK_AUTH`
  - `OPENAI_API_KEY` = for video subtitles (speech to text, about USD 0.006 per minute of video; optional `STT_MODEL`)
  - `MEDIA_MODEL` = optional, Claude model for subtitles translation and reading text in photos (default claude-sonnet-5-5)
  - `CRON_SECRET` = any long random string (Vercel sends it to the push cron jobs in `vercel.json`)
  - `EXPO_ACCESS_TOKEN` = optional, from expo.dev, if you turn on enhanced push security
- [ ] Add domain getxiu.com (and redirect getxiu.app to it).

## 2. Supabase

- [ ] Auth, URL configuration: Site URL `https://getxiu.com`, redirect URLs `https://getxiu.com/**`, `xiu://**`.
- [ ] Auth, email template: Vietnamese OTP email, sender `Xiu <no-reply@getxiu.com>` via custom SMTP (Resend or SES). The default Supabase mailer is rate limited to a few emails an hour.
- [ ] Make yourself admin after first login:
  `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'YOUR_EMAIL');`
- [ ] Delete test users `test-a@getxiu.dev` and `test-b@getxiu.dev` before launch (Auth, Users).
- [ ] Upgrade to Pro plan (about USD 25/month) before real users: daily backups, no pausing.

## 3. Payments

- [ ] PayOS merchant account (needs a registered Vietnamese company and bank account). Webhook URL: `https://getxiu.com/api/payos/webhook`.
- [ ] Creator payouts: confirm tax withholding process for Decree 117/2025 with your accountant.
- [ ] RevenueCat project: iOS and Android apps, entitlement `pro`, products `pro_month`, `pro_year`. Webhook URL `https://getxiu.com/api/revenuecat` with the auth header value from `REVENUECAT_WEBHOOK_AUTH`.
- [ ] Class in-app products: product id must start with `class_` and be saved on the class as `iap_product_id`.
- [ ] Put the RevenueCat public keys in `apps/mobile/.env`.

## 4. Ads

- [ ] AdMob account, iOS and Android apps, one rewarded ad unit each. Replace the test ids in `apps/mobile/app.json` and `.env`.
- [ ] Rewarded ad server-side verification URL: `https://getxiu.com/api/admob-ssv`.

## 5. Mobile release

- [ ] Apple Developer (USD 99/year) and Google Play Console (USD 25 once) accounts, under the company.
- [ ] `npx eas build --platform all` from `apps/mobile`, then TestFlight and Play internal testing.
- [ ] App Store listing: name Xiu, subtitle "Học tiếng Trung, HSK 1 đến 9". Privacy labels: email, usage data, user content, advertising id.
- [ ] Review notes for Apple: classes bought on the web are not linked or advertised in the app (rule 3.1.3).

## 5b. Phase 3 features

- [ ] Supabase: approve migration `0008c_wrapped_push` (Wrapped, push notifications, milestone grants on study). Parts a and b are live.
- [ ] Push: create the EAS project (`npx eas-cli init` in `apps/mobile`), put the project id in `EAS_PROJECT_ID`, upload APNs key and FCM V1 service account in EAS credentials. Pushes go out at 08:00 (word of the day) and 19:30 (streak reminder), max 2 a day, never 22:00 to 07:00.
- [ ] Bản đồ chữ: Android needs `GOOGLE_MAPS_API_KEY` (Maps SDK for Android, restricted to `com.getxiu.app`). iOS uses Apple Maps, no key. The web map uses OpenStreetMap tiles, fine for launch; switch to a paid tile provider (MapTiler or Stadia) above a few thousand map views a day.
- [ ] Phòng thi Live runs every Sunday 20:00 automatically. Rooms hold 50; extra players open a new room. Practice rooms are always available.
- [ ] Tone scoring (Đọc cùng, Giọng đọc curve) is a rule-based beta. Have 2 or 3 native speakers record test sentences and check the scores before marketing it.
- [ ] Seal styles are sold on the web only (Apple rule 3.1.1 would require IAP in the app). Prices: Ngọc bích 25,000đ, Đồng cổ 49,000đ, editable in the `cosmetics` table.
- [ ] AI media: videos get timed subtitles (Chinese, pinyin, Vietnamese) and photos get tappable boxes around Chinese text a few seconds after posting. Both are labelled "Do AI nhận dạng, có thể sai". Spot-check the first 50 posts.
- [ ] Verify creators before they can post Bài mini (admin: Quản trị, Người dạy).

## 6. Content and moderation

- [ ] Native review of the HSK 1 and 2 draft content (371 characters, 497 words, mnemonics, sound system).
- [ ] Moderation: posts are AI checked after posting. Watch the Reports tab in /quan-tri daily for the first month. Rules: 3 reports hide a post; 5 or more downvotes with more downvotes than likes hide a post; AI verdict `unsafe` or `spam` hides it and files a report.
- [ ] Community rules page `/quy-dinh` reviewed by a lawyer, including Decree 147/2024 on user content.

## 7. Brand

- [ ] Register getxiu.com and getxiu.app.
- [ ] Trademark search and filing for "Xiu" in Vietnam (NOIP), classes 9 and 41.

## Testing

- Core tests: `npm test -w @xiu/core`
- Live API checks: `SUPABASE_URL=... SUPABASE_KEY=... npx tsx scripts/e2e-api.mts` (needs the two test users with clean data).
