# Coach App

A first working version of a coaching desk and a phone app for a UK bodybuilding, physique and posing coach. The name is a placeholder. The product is not called anything else in this repo.

It covers the jobs of the 1FiT coach desk (clients, check-ins, nutrition, training, supplements, messages, calendar, phases, a food library, templates) and the phone jobs a client actually does (check-in, meal plan, food log, training log, supplements, daily numbers, chat). A few things 1FiT does badly are done differently on purpose. Those are listed below.

No real clients are in the database. Every person is invented. The product name lives in `packages/shared/src/brand.ts` as `APP_NAME` and is still `Coach App`. `apps/client/app.json` uses the same words and has to be updated with that constant.

## Run it

You need Node 22 or newer and pnpm. Copy `.env.example` to `.env.local` and set the two demo lines to a password you choose. Leave `COACH_DEMO_LOGIN` unset on any shared server.

```bash
pnpm install
pnpm test
# .env.local
# COACH_DEMO_LOGIN=1
# COACH_DEMO_PASSWORD=a-password-you-choose
pnpm dev
```

- Coach desk: http://localhost:3000
- Phone app, on the same site: http://localhost:3000/phone
- Phone app, the Expo dev server: http://localhost:8081

Sign in to the desk as `rhys@demo.coachapp.test` with the password from `COACH_DEMO_PASSWORD`. The page does not print it. Magic links and password resets are written to `.data/mail.log` until an email key is set.

On the phone, the login screen has one-tap demo accounts. They work only while `COACH_DEMO_LOGIN=1`:

| Person | What you will see |
| --- | --- |
| Alex Mercer | A reviewed week, photos, a plan that matches |
| Riley Chen | A check-in waiting for feedback, posing on the programme |
| Jordan Hale | A check-in that is due today |

The demo clock is frozen on Wednesday 16 December 2026, so “due today” stays due today. Deleting `.pglite` and restarting reseeds that same day.

The published site keeps this demo in its own database, so the desk and the phone see the same clients. Locally, the data sits in `.pglite` and is reseeded if that folder is deleted. There are still no real clients.

`pnpm dev:coach` and `pnpm dev:client` start one app each. `pnpm test` runs the macro checker and the access tests.

## What is built

**Food.** 162 checked foods live once, in `packages/db/data/foods.csv`. A plan stores the food and an amount, not a copied set of macros. Calories are always `4 × protein + 4 × carbs + 9 × fat`. Raw chicken breast is 24 g protein, 0 g carbs, 1.1 g fat, 106 kcal per 100 g. Whey isolate is 88 g protein, 2.5 g carbs, fibre 0. Meat on a good plan is raw. Rice, pasta and oats are dry. The template called “10 week challenge copy” fails the checker on purpose: the stated calories do not match the foods, and it uses cooked chicken and cooked rice. Open it from Templates.

**Check-ins.** Weight, steps and sleep are numbers. The inbox splits waiting, due today and overdue. A check-in opens each pose beside the week before, using demo photos rather than a stick figure. Feedback is a sandwich: praise, numbered points, an encouraging close, then a fixed sign-off. A Loom link can sit on the draft. Sending marks it reviewed. Drafts stay on the page until then. If the check-in weight and that morning’s logged weight differ by 0.3 kg or more, the desk says so (Taylor Nguyen).

**Import.** `/import` reads a private JSON file of clients, meal plans, programmes, supplements, check-ins and weights. It refuses any address that is not `@demo.coachapp.test`. `fixtures/sample-import.json` is the only file to try.

**Training and meals.** Builders start from templates. Adding a food or an exercise updates the same record the client sees.

**Protocol.** A coach can record compound, dose, frequency, start, end and a note. It is a note the coach types. The app does not suggest a dose, a range, or a calculation. Quinn Adeyemi has a demo record. A client session, a view-as session, the phone app and a client’s own export cannot read it. That rule is in `packages/shared` and covered by a test, and the Postgres policies in `supabase/migrations` deny it to clients as well.

**Privacy.** Signup asks for explicit consent before an account exists. A client can download their data and delete the account. The desk can export one client or every client. The coach export of Quinn includes the protocol. The client export does not.

**Navigation.** The desk menu is three short groups. A client page groups its screens into Overview, Check-ins, Nutrition, Training, Progress and More. The old addresses still open. Ctrl+K or Cmd+K jumps to a page or a client. “View as client” shows the phone home inside the desk, and can open the phone app in a read-only session. Dates are written the UK way, such as 16th December 2026.

## What is stubbed

Locally the app uses a Postgres-compatible database in `.pglite`. The published site uses the database created for the app. Supabase Storage and Auth are not required to run the desk. `supabase/migrations` is the row-level security to apply if this later moves to a Supabase project.

With no provider keys, each integration uses its dev adapter:

- Photos and videos are written under `.data/media` and opened with a short signed link. Set `STORAGE_PROVIDER=supabase` to also upload to a private Supabase bucket named `progress`. `STORAGE_PROVIDER=s3` records the object locally and logs the key; the request is not signed to S3 yet.
- Email is appended to `.data/mail.log`. Resend and Postmark send when their keys are set.
- Push is appended to `.data/push.log`. Expo sends when `EXPO_ACCESS_TOKEN` is set and a device token is stored.
- SMS is always a log line in `.data/sms.log`.
- Apple Health and Health Connect are not read on this build. The phone can write a labelled sample (steps, weight, sleep, resting heart rate) into the daily log. A real read needs the iPhone or Android app and the health permission.
- Stripe uses a hosted mock page at `/pay` until `STRIPE_SECRET_KEY` starts with `sk_test_`. A live secret is refused unless `BILLING_LIVE=1`.
- The scheduler is `POST /api/jobs/chase` with `Authorization: Bearer $CRON_SECRET`. The desk button “Run reminders now” does the same job for local use.

Also not done:

- A device camera build. The browser preview can ask for a camera, compress the frame, and show last week’s pose faintly over it. There is no App Store or Play Store build.
- Barcode scanning uses the browser Barcode Detector when that browser has one. Typing the code always works, against the demo foods.
- The exercise library is a few dozen generic names, not a 700-exercise catalogue.
- Group chat, Zapier, and a public lead form. Prospects are a list.
- The privacy page is a draft until a real URL is saved in Settings.

## Going live

Do this only when the name, the accounts and the keys are ready. Leave `COACH_DEMO_LOGIN` unset. Do not put real client files in the repo. Keep demo and seed data as the only people in git.

Accounts:

- Apple Developer, for the iPhone app, Sign in with the health permission, and push.
- Google Play, for the Android app and Health Connect.
- Expo, for the client build and `EXPO_ACCESS_TOKEN`.
- Supabase, if photos move off this machine. Create a private bucket named `progress` and apply `supabase/migrations`.
- A sending domain on Resend or Postmark, with `EMAIL_FROM` on that domain.
- Stripe, in test mode first. Live keys only with `BILLING_LIVE=1` after a real Checkout payment has been checked.

Environment variables (also listed in `.env.example`):

| Variable | Used for |
| --- | --- |
| `COACH_DEMO_LOGIN` | `1` on a private machine only. Unset when other people can open the server. |
| `COACH_DEMO_PASSWORD` | Password for the seeded coach and client accounts. Local only. |
| `MEDIA_SIGNING_SECRET` | Signs private photo and video links. |
| `CRON_SECRET` | Lets the scheduler call `POST /api/jobs/chase`. |
| `STORAGE_PROVIDER` | Empty or `disk` for this machine. `supabase` or `s3` when those keys exist. |
| `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_ENDPOINT` | S3-compatible storage. The signing client is the remaining piece. |
| `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project. The service role stays on the server. |
| `EMAIL_PROVIDER` | `resend`, `postmark`, or empty to log. |
| `EMAIL_FROM` | From address on the verified domain. |
| `RESEND_API_KEY` or `POSTMARK_SERVER_TOKEN` | The provider you picked. |
| `EXPO_ACCESS_TOKEN` | Expo push. |
| `SMS_PROVIDER` | Reserved. Sending is still a log. |
| `STRIPE_SECRET_KEY` | `sk_test_...` until go-live. |
| `STRIPE_WEBHOOK_SECRET` | Signs `POST /api/stripe/webhook`. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Publishable key, test until go-live. |
| `BILLING_LIVE` | `1` only when `STRIPE_SECRET_KEY` is a live secret. |
| `DATABASE_URL` | Postgres. The hosted app sets this. Locally, leave it empty and `.pglite` is used. |
| `EXPO_PUBLIC_API_URL` | Where the phone app calls the desk. |
| `CLIENT_APP_URL` | Where “view as client” opens the Expo server. |

The name change is `APP_NAME` in `packages/shared/src/brand.ts`, then the same string in `apps/client/app.json`.

Also still needed: an app icon, a privacy policy URL in Settings, and a bundle id to replace `com.coachapp.client`.

## Layout

```
app, components, lib   Next.js desk, and the API the phone app calls
public/phone           phone app built for the same site, at /phone
apps/client            Expo source. `pnpm dev:client` opens it on port 8081
packages/shared  macros, weighing rules, engagement, access
packages/db      schema, seed, queries, tests
supabase/migrations  Postgres and row-level security, not used at runtime yet
```

Units are kilograms, centimetres, millilitres and pounds sterling. The week starts on Monday. The time zone is Europe/London.
