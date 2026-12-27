# StudyOS

StudyOS is a PWA study planner with deadline workload tracking, availability-aware scheduling, focus tools, Academic Weapon AI, and Web Push reminders.

## Local development

1. Copy `.env.example` to `.env.local`.
2. Add the required server-side credentials to your local environment.
3. Run `npm test` to execute the validation suite and syntax checks.

Never commit `.env.local` or real credentials.

## Server configuration

### Academic Weapon AI

- `GROQ_API_KEY` is required for AI requests.
- `GROQ_MODEL` is optional; the default is `openai/gpt-oss-20b`.
- AI requests require a valid Supabase session.
- Production AI requests fail closed if Upstash Redis rate limiting is unavailable.

### Web Push reminders

- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_EMAIL`
- `STUDYOS_CRON_SECRET`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

The reminder workflow runs every five minutes. It checks each account using that account's saved timezone and delivers reminders within the configured 15-minute window.

On iPhone, add the deployed site to the Home Screen, open the Home Screen app, then enable notifications. Browser and operating-system support is required.

## Validation

`npm test` runs the AI action validation tests, pure scheduling/date regression tests, and JavaScript syntax checks across the app and API modules.
