# StudyOS function architecture audit

**Status: working audit ledger, not merge approval.**  
Branch: `refactor/production-architecture`

This document records the current module boundaries, named-function inventory, call paths, side effects, and unresolved risks. Anonymous event callbacks are tracked under their owning module. The audit remains open until each callback path, dependency, and browser workflow has been regression-checked.

## Runtime and dependency map

```text
app/index.html
  ├─ auth-bootstrap.js
  ├─ core/account-state.js       (account data loading, migration, local cache, remote upsert)
  ├─ onboarding/clock-search.js
  ├─ onboarding/clock-settings.js
  ├─ planner/scheduling-core.js       (pure functions; loaded before state)
  ├─ core/state-and-render.js         (shared state, storage, render functions)
  ├─ planner/generation-and-views.js  (one canonical planner generator)
  ├─ ai/academic-weapon-client.js     (authenticated API client and actions)
  ├─ planner/deadlines.js
  ├─ planner/holidays.js
  ├─ planner/commitments-form.js
  ├─ navigation/routes.js
  ├─ focus/focus-engine.js
  ├─ focus/pomodoro.js
  ├─ onboarding/settings-modal.js
  ├─ onboarding/first-run.js
  ├─ onboarding/clock-tutorial.js
  ├─ planner/class-schedule.js
  ├─ focus/sound-setup.js
  ├─ focus/spotify.js
  ├─ account/profile.js
  ├─ navigation/sidebar.js
  ├─ planner/pending-and-history.js
  └─ app/bootstrap.js

API
  ├─ _lib/auth.js
  ├─ _lib/ai-validation.js
  ├─ _lib/push-validation.js
  ├─ ai.js
  ├─ config.js
  ├─ reminders.js
  ├─ subscribe.js
  └─ cron.js
```

## Function inventory and call contracts

| Module | Named functions / helpers | Main callers and dependencies | Side effects and audit notes |
|---|---|---|---|
| `core/account-state.js` | `clone`, `studyOSAccountDataReady`, `studyOSPersistAccountState`, `studyOSSaveAccountSettings`, `studyOSDefaultPlannerState` | Loaded immediately after auth bootstrap; app bootstrap awaits `studyOSAccountDataReady`. Uses Supabase `studyos_user_state`, account-specific local cache, and the signed-in user ID. | Loads the authenticated user row, falls back only to that account's cache when offline, asks before importing legacy browser-wide state, preserves legacy keys, and serializes debounced upserts. RLS binds rows to `auth.uid()`. No live user-row write has been verified yet. |
| `core/state-and-render.js` | `# StudyOS function architecture audit

**Status: working audit ledger, not merge approval.**  
Branch: `refactor/production-architecture`

This document records the current module boundaries, named-function inventory, call paths, side effects, and unresolved risks. Anonymous event callbacks are tracked under their owning module. The audit remains open until each callback path, dependency, and browser workflow has been regression-checked.

## Runtime and dependency map

```text
app/index.html
  ├─ auth-bootstrap.js
  ├─ core/account-state.js       (account data loading, migration, local cache, remote upsert)
  ├─ onboarding/clock-search.js
  ├─ onboarding/clock-settings.js
  ├─ planner/scheduling-core.js       (pure functions; loaded before state)
  ├─ core/state-and-render.js         (shared state, storage, render functions)
  ├─ planner/generation-and-views.js  (one canonical planner generator)
  ├─ ai/academic-weapon-client.js     (authenticated API client and actions)
  ├─ planner/deadlines.js
  ├─ planner/holidays.js
  ├─ planner/commitments-form.js
  ├─ navigation/routes.js
  ├─ focus/focus-engine.js
  ├─ focus/pomodoro.js
  ├─ onboarding/settings-modal.js
  ├─ onboarding/first-run.js
  ├─ onboarding/clock-tutorial.js
  ├─ planner/class-schedule.js
  ├─ focus/sound-setup.js
  ├─ focus/spotify.js
  ├─ account/profile.js
  ├─ navigation/sidebar.js
  ├─ planner/pending-and-history.js
  └─ app/bootstrap.js

API
  ├─ _lib/auth.js
  ├─ _lib/ai-validation.js
  ├─ _lib/push-validation.js
  ├─ ai.js
  ├─ config.js
  ├─ reminders.js
  ├─ subscribe.js
  └─ cron.js
```

## Function inventory and call contracts

| Module | Named functions / helpers | Main callers and dependencies | Side effects and audit notes |
|---|---|---|---|
, `zonedParts`, `accountTodayKey`, `greetingForHour`, `updateClockAndGreeting`, `todayKey`, `saveState`, `hydratePlannerState`, `esc`, `iso`, `addDays`, `mins`, `timeStr`, `renderFocusTasks`, `renderPlanner`, `updateCookingExperience`, `removeDeadline`, `removeAvailability`, `removeVacation`, `removeExam`, `removeActivity`, `removeExtra` | Shared by bootstrap, planner generation, AI actions, focus, navigation, and forms. Date arithmetic delegates to `StudyOSSchedulingCore`; account data is hydrated before first render. | Owns normalized planner state. `saveState` writes to the account-scoped persistence client rather than the old shared planner key. |
| `planner/scheduling-core.js` | `parseDate`, `addDays`, `dayOfWeek`, `mergeWindows`, `freeSlices`, `allocateStudySessionsForDay`, `commitmentActiveOnDay`, `isDateUnavailable` | Called by state date helper, generation, and pending-work rescheduler. Also required directly by Node tests. | Pure date and scheduling functions. No DOM, storage, network, or account state. Regression tests cover date boundaries, merged windows, protected intervals, recurring commitments, holidays, insufficient capacity, and overdue work. |
| `planner/generation-and-views.js` | `renderToday`, `buildExamTasks`, `commitmentActiveOnDay`, `protectedIntervals`, `reservedMinutesForDay`, `freeSlices`, `estimateDeadlineMinutes`, `studyWindowsForDay`, `pomodoroSessionMinutes`, `pomodoroBreakMinutes`, `openAvailabilitySetup`, `syncDailyStudyCapacityInput`, `saveDailyStudyCapacity`, `addStudyAvailability`, `plannerConstraintSummary`, `generatePlan`, `isVacation`, `commitmentCancelled`, `commitmentScope`, `renderGeneratedPlan`, `taskToken` | Called by bootstrap, explicit Build action, deadline/class/holiday changes, AI action flow, and rescheduling. Depends on shared state, account timezone, Pomodoro settings, and scheduling core. | Canonical scheduling orchestrator. Mutates plan state, saves, renders, and requests confirmation. One generator and one protected-interval implementation remain. |
| `planner/class-schedule.js` | `openModal`, `closeModal`, `resetForm`, `renderSubjects`, `esc`, `escAttr`, `renderSlots`, `formatTime`, `openTimePicker`, `closePicker`, `renderClock`, `selectClockValue`, `pickerTo24`, `savePickedTime`, `parseScout` | Class/tuition form events; depends on state, `todayKey`, `addDays`, and planner rendering. | Edits recurring and one-off class commitments. The text helper no longer invents AM/PM or a one-hour duration. New recurring slots start with no selected weekday. |
| `planner/commitments-form.js` | local DOM helper and event handlers | Other-commitment form controls. | Saves exact-time or hours-only commitments. Day selection is now explicit rather than defaulting to Monday. |
| `planner/deadlines.js` | `workloadMinutes`, `editDeadline`, `saveDeadline` | Deadline form and inline edit/remove controls. | Validates and mutates deadline state, then saves and requests plan regeneration. Unknown workload estimates are blocked by the planner until supplied. |
| `planner/holidays.js` | `renderHolidayLists`, `bindHoliday` | Holiday form buttons and planner renderer. | Adds scoped closures and Sunday rules. Extracurricular scopes now render together instead of overwriting one another in the same list. |
| `planner/pending-and-history.js` | `window.renderPlannerHistory` plus delegated click callbacks | Called by generated-plan rendering and pending/history controls. Depends on protected intervals, free slices, Pomodoro breaks, daily capacity, and account-local dates. | Reschedules unfinished blocks, keeps pending decisions, and renders history. Rescheduling now checks deadlines, current time, holidays, study windows, protected intervals, other blocks, Pomodoro spacing, and daily capacity. |
| `ai/academic-weapon-client.js` | `estimateDeadlineWithAI`, `addMessage`, `sendChat`, `applyActions`, `prepareExamSubjects`, `buildExamSeason`, `renderReminderSection`, `saveTime`, `syncReminders`, `renderProgress` | Chat UI, deadline estimate, exam builder, reminders/progress routes. Calls authenticated `/api/ai` and `/api/reminders`. | Applies validated planner actions and saves state. No-op responses no longer regenerate the plan; explicit clear-plan actions clear and refresh instead of immediately rebuilding. |
| `focus/focus-engine.js` | `fmt`, `syncFocus`, `setFocus`, `setCustomFocus`, `openFocus`, `closeFocus`, `finishFocusSession`, `startCompletionAlert`, `playCompletionBeep`, `toggleFocus`, `resetFocus`, `focusTasks`, `focusTaskTitle`, `renderFocusPage`, `renderFocusHistory`, `stopSound`, `setStudyOSFocusAudioFile`, `startFocusSound` | Focus modal/page controls, focus task list, sound setup. | Timer state, focus history, localStorage count, audio playback, notifications, and DOM updates. Completion alert no longer loops beeps indefinitely. Local audio object URLs are revoked and sound routing distinguishes local, Spotify, and silence. |
| `focus/pomodoro.js` | `formatPomodoroTime`, `syncPomodoro`, `setPomoMode`, `pomoBeep`, `startPomodoro`, `pausePomodoro`, `togglePomodoro`, `resetPomodoro` | Pomodoro page controls and route entry. Scheduler reads work/break settings. | Owns a separate Pomodoro timer and cycle state. Focus timer and Pomodoro timer are still separate state machines and require a deliberate product decision. |
| `focus/sound-setup.js` | `sync`, `openFocusSoundSetup`, `close`, `begin` | Focus page start and sound setup modal. | Chooses local/Spotify/silent source and delegates local file loading to the focus engine. |
| `focus/spotify.js` | event callback | Spotify link control. | Validates and stores a Spotify URL, then opens it. |
| `navigation/routes.js` | `showSection` | Sidebar/navigation buttons and planner prompts. | Changes active section/page and invokes the relevant renderer. |
| `navigation/sidebar.js` | delegated sidebar callbacks | Sidebar controls. | Persists collapsed state and accessibility labels. |
| `onboarding/clock-search.js` | `setupSearch`, local `render` helper | Country/timezone inputs. | Suggestion rendering and selected-value validation. |
| `onboarding/clock-settings.js` | `saveClockSettings`, `openAuth`, `studyOSApiHeaders`, `enableStudyOSNotifications` | Setup modal, API clients, notification buttons, auth readiness. | Saves account metadata, authenticates API calls, registers service worker, subscribes to Web Push, and signals successful onboarding steps. |
| `onboarding/clock-tutorial.js` | `targetFor`, `ensureLayer`, `position`, `render`, `hideOtherOnboarding`, `openStep`, `finish`, `advanceAfterCountry`, `advanceAfterTimezone`, `startIfNeeded` | Tutorial buttons, clock setup success event, notification success event. | Positions the tutorial overlay and tracks browser-local completion. It now advances only after successful setup events, not fixed network timers. |
| `onboarding/settings-modal.js` | `openSetup` | Clock settings button. | Initializes modal inputs from account settings. |
| `onboarding/first-run.js` | account-ready async flow | Auth readiness and onboarding modal controls. | Loads account metadata and onboarding state. Account clock preferences are copied into the account-scoped cache; the bootstrap owns planner-state hydration. |
| `account/profile.js` | `profileFromUser`, `renderAccount` | Account route and save/sign-out controls. | Reads and updates Supabase user metadata. |
| `api/_lib/ai-validation.js` | `text`, `number`, `date`, `time`, `day`, `match`, `scope`, `cleanAction`, `validateAIResult` | `api/ai.js` and unit tests. | Pure allowlist/schema validation; malformed actions reject the entire AI response. |
| `api/_lib/auth.js` | `authenticate` | AI, reminder, and subscription endpoints. | Verifies Supabase bearer tokens. |
| `api/_lib/push-validation.js` | `isAllowedPushEndpoint`, `isValidPushSubscription` | Subscribe and cron endpoints; unit tests. | Restricts stored/delivered subscriptions to known browser push services and validates keys, reducing SSRF risk. |
| `api/ai.js` | request handler | Academic Weapon client. | Authenticates, rate-limits, calls Groq, uses account timezone, and validates structured responses. Live provider requests remain unverified. |
| `api/config.js` | request handler | Notification setup. | Returns public configuration only. |
| `api/reminders.js` | request handler | Authenticated reminder sync. | Writes account reminder settings to Redis. |
| `api/subscribe.js` | request handler | Authenticated browser push subscription. | Validates push endpoint and keys before Redis storage. |
| `api/cron.js` | request handler | Scheduled workflow. | Reads account reminder settings/subscriptions and sends Web Push. Live delivery remains unverified. |

## Findings fixed in this audit pass

- Removed duplicate planner generator/override layers; retained one canonical `generatePlan`.
- Removed the fake 06:00–23:00 availability fallback.
- Added required daily study capacity and explicit day/time selection for study windows.
- Removed Monday and 8–10 PM defaults that could silently create false availability.
- Added full constraint confirmation, including deadlines, exams, commitments, holidays, Pomodoro settings, daily capacity, and account timezone.
- Merged overlapping/adjacent study windows before allocation.
- Made date arithmetic use UTC calendar operations while interpreting “today” in the account timezone.
- Prevented today's generated or rescheduled sessions from landing in the past.
- Made rescheduling enforce free time, daily capacity, and Pomodoro breaks.
- Prevented short task remainders from starving later eligible work.
- Fixed workload progress to exclude unfinished historical blocks and distinguish completed minutes.
- Fixed recurring class text parsing so it does not invent AM/PM or one-hour durations.
- Fixed AI-created recurring commitments so they have an active date range.
- Fixed holiday list rendering for multiple extracurricular scopes.
- Fixed AI no-op and clear-plan action behavior.
- Added strict AI mode and estimate-only response validation.
- Added authenticated Groq AI configuration and safe environment template.
- Added push endpoint validation on both subscription and delivery paths.
- Corrected reminder idempotency for same-day time changes and timezone clock formatting.
- Replaced tutorial timing guesses with success events.
- Added pure scheduling, date, AI action, push validation, architecture regression, and whole-app JavaScript syntax checks.
- Extracted 27 embedded style blocks into ordered `base.css` and `overrides.css` files around the existing `refinements.css` layer. The HTML document dropped from about 168 KB to about 45.5 KB.
- Removed inline event attributes from static HTML and generated planner/reminder markup; controls now use module-owned or delegated listeners.
- Removed the obsolete planner-tab initializer after confirming there are no planner-tab controls in the current HTML.
- Added regression checks for unique HTML IDs, CSS cascade order, stylesheet integrity, and absence of inline event attributes.

## Blocking or unresolved items

1. **Account-scoped persistence:** a `studyos_user_state` table now stores `state` and `settings`, keyed by `auth.users.id`, with RLS policies for select/insert/update/delete constrained to `auth.uid()`. The client hydrates before first render, uses per-user local cache keys, and offers an explicit import prompt for legacy browser-wide planner data without deleting it. Custom subjects and focus counts are also account-keyed; reminder subscriptions/settings remain server-side Redis keys keyed by authenticated user ID. Unit tests cover two-account isolation, explicit legacy import/decline, and same-account offline fallback. A live authenticated row round-trip still needs verification.
2. **Browser end-to-end verification:** a Playwright smoke suite and GitHub Actions workflow now exercise authenticated startup, account-state upsert, Plan/Focus navigation, and runtime exceptions. The first run failed because the default Ubuntu 26 runner is not supported by the pinned Playwright build; the workflow now uses Ubuntu 24.04. Await the corrected run and expand coverage to deadline/availability forms, scheduling, AI action application, and Focus/Pomodoro interactions.
3. **Live external integrations:** the production Supabase table, migration history, RLS policies, and project security/performance/health checks were inspected. A direct authenticated cross-user write test was not possible without real test accounts; a synthetic UUID correctly failed the auth.users foreign key. Groq requests, deployed API authentication, Redis rate limiting, and actual Web Push delivery still require a deployed endpoint and configured runtime secrets. No deployment was attempted.
4. **Focus/Pomodoro product contract:** Focus and Pomodoro remain separate timer state machines, although the break-duration controls now share the Pomodoro break setting. Both timers can still run simultaneously; decide whether to enforce one active timer authority.
5. **Global coupling and programmatic handlers:** inline event attributes have been removed from static HTML and generated planner/reminder markup. Shared global bindings and some programmatic `.onclick` assignments remain. Convert these to module-owned listeners incrementally; do not remove globals until all callers are traced.
6. **Visual regression check:** CSS was extracted in cascade order, and malformed nested style markers were removed. Playwright checks stylesheet loading but does not yet compare screenshots against the pre-extraction UI.
7. **Upload behavior:** exam timetable/syllabus uploads currently record filenames; they do not parse the file contents. UI copy and expectations must remain explicit until parsing is implemented.
8. **Function callback tracing:** named functions and module-owned handlers are inventoried above. Anonymous callbacks are still grouped by owning module; a callback-by-callback dependency and side-effect ledger remains incomplete. Shared globals and programmatic `.onclick` assignments remain a refactor target.
9. **Runtime smoke tests:** API CommonJS/ESM interop, deployed environment variables, and real service-worker push delivery require runtime tests beyond syntax checks.

## Merge gate

Do not merge to `main` until the account-scoped persistence work is complete, the five review observations are complete, browser-level regressions pass, and all required CI checks pass on the final branch head.


## Callback-level review added after persistence work

| Module | Event entry points | Callback behavior / dependency | Remaining risk |
|---|---|---|---|
| `account/profile.js` | `saveAccount` click; `signOutAccount` click; auth-ready promise | Profile save validates first name, calls `auth.updateUser`, updates in-memory profile and rerenders. Sign-out requires confirmation, calls `auth.signOut`, then navigates to auth. | Browser tests should cover save errors and sign-out state; profile fields live in Auth metadata rather than the planner-state row. |
| `navigation/sidebar.js` | account-ready promise; sidebar toggle click | Waits for account persistence readiness, reads the account-specific collapse key, updates accessibility labels and writes the preference. | Fixed an undefined `sidebarKey` reference discovered during callback tracing. |
| `onboarding/clock-search.js` | country/timezone focus and input; option click; outside click | Ranks suggestions, marks only selected list values valid, dispatches a change event, and closes menus on outside clicks. | Search suggestions are not the source of truth; save handler still validates country, timezone, and date format. |
| `onboarding/clock-tutorial.js` | capture-phase document click/change; resize/scroll; clock-save and notification-success events | Controls a five-step overlay, positions it relative to target controls, and only advances after the corresponding save/success event. | Tutorial completion remains device-local by design. Capture-phase event handling needs browser coverage to ensure it never blocks unrelated controls. |
| `onboarding/settings-modal.js` | clock-settings click; country/timezone change | Initializes inputs from account clock settings and updates timezone/date-format defaults when country changes. | Depends on account hydration before user interaction. |
| `focus/sound-setup.js` | capture-phase click; local file change; Spotify input | Validates Spotify URL, delegates local file handling to Focus engine, persists selected source, then starts the focus timer. | Capture listener uses `stopImmediatePropagation`; browser tests should verify button behavior and no duplicate start. |
| `focus/spotify.js` | Spotify-link click | Validates the URL, saves it to account planner state, and opens Spotify. | Popup behavior depends on browser permissions; no external playback is controlled by StudyOS. |
| `planner/commitments-form.js` | exact/hours mode click; Add Commitment click | Switches field visibility, validates day/date/time or hours, appends commitment, saves, regenerates, and clears form fields. | Form validation and hours-only capacity interactions need browser regression coverage. |
| `planner/deadlines.js` | Add/Save Deadline click; delegated edit action | Converts hours/minutes to workload minutes, validates date/time/workload, inserts or updates the selected deadline, saves, regenerates, and rerenders. | Existing edit mode is index-based; ensure edits remain stable when list ordering changes. |
| `planner/holidays.js` | four Add Day Off clicks; mode changes; Sunday toggle | Factory creates scoped add handlers; date range validation precedes state mutation, save, regeneration, and rerender. | Verify all holiday scopes and overlapping closures in browser-level tests. |

## Account persistence verification notes

- Production migration `20261227214735_create_studyos_user_state` created `public.studyos_user_state` with a primary key and foreign key to `auth.users(id)`.
- RLS is enabled. Four policies exist for authenticated SELECT/INSERT/UPDATE/DELETE; each checks `auth.uid() = user_id`, and UPDATE includes both `USING` and `WITH CHECK`.
- The table is empty at the time of verification. The synthetic UUID write check failed at the foreign key because no corresponding Auth user exists; no production user data was written.
- Supabase project checks report security, performance, and health checks completed. One unrelated security warning remains: leaked-password protection is disabled.
- The client keeps the old global `studyos-state` and `studyos-settings` keys untouched. It offers explicit import only when the current account has no remote row; declining starts that account with its own state.
- Focus count, custom subjects, clock settings, planner state, and sidebar collapse preference now use per-account cache keys. Notification permission and tutorial completion remain device-level settings.

## Current verification boundary

- Node validation suite passed after the account-state unit tests were added.
- Playwright Chromium installation now succeeds on Ubuntu 24.04. The browser smoke job is running; its result must be checked on the final branch head.
- Browser coverage currently checks authenticated startup, account-state upsert, Plan/Focus navigation, stylesheet availability, and uncaught runtime exceptions. It does not yet exercise all planner forms or visual screenshot diffs.
- Live Groq, Redis, API authentication, and actual Web Push delivery are not verified. Do not claim these integrations work until a deployed non-Vercel endpoint with configured runtime secrets is available and tested.
- This ledger remains open: all anonymous callbacks, cross-module global references, and side effects still require a complete dependency walk before merge.


## Additional runtime findings from Chromium

- The first browser run exposed a missing local `$f` helper in the commitments form. It has been restored inside that module.
- Browser execution then exposed `clock-settings.js` using a global `$` before the core state module loads. The module now defines its own DOM lookup helper.
- Focus startup assumed legacy timer display elements always existed. `syncFocus` now guards optional display nodes.
- The browser harness now serves the repository-root service worker as well as the app directory.
- These were real runtime findings, not syntax-only issues. The corrected Playwright run must pass before browser testing can be considered complete.

## Copy simplification pass

- Removed repeated promotional paragraphs from Focus, Pomodoro, planner, Academic Weapon, exam setup, account setup, and progress empty states.
- Shortened planner status messages and setup instructions.
- Removed redundant sidebar sublabels and shortened the five-step clock tutorial.
- Kept operational instructions that prevent scheduling mistakes, clarify notification permissions, or explain file-upload limitations.
- Latest inspected `app/index.html` size: 42,722 bytes, down from approximately 306 KB before the JavaScript/CSS extraction and copy cleanup.


## Cross-module call graph and shared contracts

- **Authentication gate:** `auth-bootstrap.js` creates the Supabase client and resolves `studyOSAuthReady`. `account-state.js`, `first-run.js`, `profile.js`, `clock-settings.js`, and `sidebar.js` consume that promise. `account-state.js` resolves `studyOSAccountDataReady`; both app bootstrap and sidebar wait for it.
- **Planner state writes:** planner forms, AI action application, Focus settings, and pending/history handlers call `saveState()`. It delegates to `studyOSPersistAccountState(state,userSettings)`; the persistence client writes the account cache synchronously and queues a debounced Supabase upsert.
- **Planner rebuild:** deadline, availability, class, commitment, holiday, and AI action flows call `generatePlan()`; it reads shared state plus `StudyOSSchedulingCore`, writes the canonical plan, then delegates rendering to `renderGeneratedPlan()` and `renderPlanner()`.
- **Availability gate:** `generatePlan()` calls `openAvailabilitySetup()` if required inputs are missing. The setup route uses `showSection("availability")`; `addStudyAvailability()` and `saveDailyStudyCapacity()` mutate the same canonical state and clear the confirmation signature.
- **Pending work:** generated-plan rendering calls `window.renderPlannerHistory`; history actions use scheduling-core free-window functions, planner constraints, and Pomodoro work/break durations before calling `saveState()`.
- **Focus/Pomodoro:** app bootstrap calls `syncFocus()` and `syncPomodoro()`. Focus break controls update Pomodoro's break preference; Pomodoro syncs the Focus display. Their countdown state machines remain independent.
- **AI:** chat and deadline-estimate entry points call authenticated `/api/ai`; the server authenticates with `authenticate()`, rate-limits, calls Groq, then validates structured output with `validateAIResult()`. The client applies only allowlisted actions and calls `saveState()`/planner regeneration.
- **Notifications:** setup calls `studyOSApiHeaders()`, `/api/config`, and `/api/subscribe`; reminder sync calls `/api/reminders`; scheduled delivery calls `/api/cron`. These paths share account identity but use server-side Redis storage rather than planner-state JSON.
- **Account metadata:** profile and clock settings use Supabase Auth metadata via `studyOSSaveMetadata`; clock settings are additionally included in the account planner-state row so app bootstrap can hydrate them before rendering.

## Public cross-module exports

`studyOSAuthReady`, `studyOSAuthUser`, `studyOSAccountDataReady`, `studyOSAccountCacheKey`, `studyOSInitialState`, `studyOSInitialSettings`, `studyOSPersistAccountState`, `studyOSSaveAccountSettings`, `studyOSDefaultPlannerState`, `studyOSSaveMetadata`, `studyOSApiHeaders`, `studyOSCurrentState`, `loadStudyOSAccountSubjects`, `renderStudyOSAccount`, `openFocusSoundSetup`, `setStudyOSFocusAudioFile`, `renderPlannerHistory`, and `editDeadline` are deliberate browser-global integration points. Keep their names stable until all imports/callers are migrated to explicit modules.

## Callback inventory counts

The current static scan found DOM listener / programmatic click binding counts by module: account profile 2; AI client 10 total; app bootstrap 3; state/render 2; Focus engine 18; Pomodoro 4; routes 3; sidebar 1; clock search 4; clock settings 4; clock tutorial 8; first-run 1; settings modal 3; class schedule 24 total; commitments form 2 total; deadlines 1; planner generation 3; holidays 6; pending/history 1; sound setup 4; Spotify 1. Pure scheduling and API validation helpers have no DOM listeners. These counts are inventory aids, not proof that each callback has passed interaction testing.


## Browser regression completion (2026-12-28)

- Chromium browser smoke suite passes on branch commit `973a01c44e14181ec68e1042a8de931ebce8dc6b`.
- Covered authenticated startup using a synthetic test session, account-state cache and mocked Supabase upserts, real sidebar navigation to Deadlines and Focus, availability setup route, deadline creation, study-window creation, daily capacity save, Focus sound-choice modal and start/pause/reset, Pomodoro start/pause/reset, stylesheet loading, and uncaught browser exceptions.
- Result: `ok: true`, 3 account-state writes observed, Arial stylesheet computed, and zero uncaught page errors.
- Unit/regression suite on the same commit: 34 passed, 0 failed; JavaScript syntax checks passed.
- Browser tests use a mocked Supabase endpoint. They validate browser UI and client persistence wiring, not live Supabase, Groq, Redis, or Web Push integrations.

### Browser-discovered navigation and availability defects

- The route module originally used `document.querySelectorAll("[data-section]")` both to bind click listeners and to toggle active navigation state.
- `showSection()` also writes `document.body.dataset.section`. Because the body matched that broad selector, it acquired a click listener. Any click inside a planner window then called `showSection("planner")`, which removed the active planner subpage. The route module now scopes both selectors to `button[data-section]`.
- Removed an unconditional `[data-window-panel="availability"]{display:none!important}` rule that hid the availability setup panel.
- The browser regression now asserts that adding a study window leaves the availability page open and that daily capacity remains editable. This caught both issues before merge.


## Live integration audit update (2026-12-28)

### Current branch quality gates

- Current branch head: `ecdc559b7942e12ea46b657c535d6079639641c3`.
- Chromium browser smoke workflow `52179447637`: completed successfully on this exact head.
- Validation workflow `52179447638`: completed successfully on this exact head.
- Both jobs are green. The browser workflow installs Chromium and completes its smoke suite; the validation workflow completes the Node test and syntax-check job.
- These checks establish client/browser behavior and static validation only. They do not establish live API-provider or push-delivery behavior.

### Production Supabase inspection

- Connected project: `studyos-production`, region `ap-south-1`, PostgreSQL 17, status `ACTIVE_HEALTHY`.
- Production migration history contains `20261227214735_create_studyos_user_state`.
- `public.studyos_user_state` exists with columns `user_id uuid` (primary key and FK to `auth.users.id`), `state jsonb`, `settings jsonb`, and `updated_at timestamptz`.
- RLS is enabled. Four policies exist for authenticated SELECT, INSERT, UPDATE, and DELETE. Each policy scopes rows to `auth.uid() = user_id`; UPDATE includes both `USING` and `WITH CHECK`.
- The production table currently contains zero rows. No user planner data was read, changed, or migrated.
- Table-level grants currently include broad privileges for `anon` as well as `authenticated`. RLS blocks anonymous row access under the current policy set, but the `anon` grants are unnecessary and should be narrowed in a separately reviewed permission change. No production grants were changed during this audit.
- Supabase project health/security/performance checks completed. One security warning remains: leaked-password protection is disabled.

### Live-test blockers and runtime risks

- No dedicated test Auth users or test identities were available. No production Auth user was created and no synthetic planner row was inserted. Therefore a real authenticated upsert/read-back and cross-account isolation test remains unverified.
- Browser persistence tests use a mocked Supabase client. They must not be described as a live authenticated Supabase round-trip.
- The app's account-state module reads the remote row, caches by user ID, and writes with `onConflict: "user_id"`. Legacy browser keys are left intact and imported only after explicit user confirmation. Unit tests cover account cache isolation, import/decline, and same-account offline fallback.
- A remote write failure sets `studyOSPersistenceOffline` and resolves the persistence promise as false; the current `saveState()` caller does not await or surface that result. Add a visible sync/error state and retry strategy before treating persistence as production-ready.
- Groq, Upstash Redis rate limiting/reminder storage, authenticated deployed API requests, and Web Push delivery cannot be live-tested from the available connected project tools. Their runtime secrets are not readable through the repository or Supabase database connection. No deployment endpoint or non-Vercel runtime was supplied, and no deployment was attempted.
- `api/ai.js` still contains two hard-coded legacy Vercel origins in its origin allowlist alongside `STUDYOS_APP_ORIGIN`. Replace these with an explicit configured origin policy before a non-Vercel deployment; do not use or access Vercel to do so.
- The CommonJS/ESM interop between `api/ai.js` and `api/_lib/auth.js` / `ai-validation.js` remains unverified in the target serverless runtime.
- The scheduled reminder workflow depends on GitHub Actions secrets `STUDYOS_CRON_SECRET` and `STUDYOS_CRON_URL`; repository secrets cannot be inspected by this audit. VAPID and Redis configuration also remain runtime-only.

### Merge decision

- Do not merge. The latest browser and validation workflows pass, but live authenticated Supabase round-trip/isolation, persistence sync-failure UX, Groq/API runtime, Redis rate limiting, Web Push delivery, visual screenshot regression, and callback-level dependency tracing remain open.
- Branch remains 233 commits ahead of `main`, zero behind, with 46 changed files. Consolidate history and complete the five review observations before requesting merge authorization.
- `main` remains untouched. No deployment or merge was performed.


## Static function and side-effect sweep (2026-12-28)

A fresh source scan covered all 31 JavaScript files under `app/js/` and `api/` at branch head `9940f24b2e0169ba531a8e377c18f40c3be8a1d7`. This is a source-level inventory, not a claim that every callback has been behaviorally tested.

| Module | Named function declarations | Event listener registrations | Timer calls | Storage references | Fetch / Supabase query references |
|---|---:|---:|---:|---:|---:|
| `api/_lib/ai-validation.js` | 2 | 0 | 0 | 0 | 0 |
| `api/_lib/auth.js` | 1 | 0 | 0 | 0 | 1 |
| `api/_lib/push-validation.js` | 2 | 0 | 0 | 0 | 0 |
| `api/ai.js` | 1 | 0 | 0 | 0 | 1 |
| `api/config.js` | 1 | 0 | 0 | 0 | 0 |
| `api/cron.js` | 0 (anonymous export) | 0 | 0 | 0 | 0 |
| `api/reminders.js` | 0 (anonymous export) | 0 | 0 | 0 | 0 |
| `api/subscribe.js` | 0 (anonymous export) | 0 | 0 | 0 | 0 |
| `app/js/account/profile.js` | 2 | 2 | 0 | 0 | 0 |
| `app/js/ai/academic-weapon-client.js` | 10 | 5 | 0 | 1 | 3 |
| `app/js/app/bootstrap.js` | 0 | 3 | 0 | 0 | 0 |
| `app/js/core/account-state.js` | 0 | 0 | 1 | 9 | 2 |
| `app/js/core/auth-bootstrap.js` | 0 | 0 | 2 | 0 | 0 |
| `app/js/core/state-and-render.js` | 18 | 2 | 1 | 0 | 1 |
| `app/js/focus/focus-engine.js` | 18 | 18 | 1 | 2 | 0 |
| `app/js/focus/pomodoro.js` | 8 | 4 | 1 | 0 | 0 |
| `app/js/focus/sound-setup.js` | 4 | 4 | 0 | 0 | 0 |
| `app/js/focus/spotify.js` | 0 | 1 | 0 | 0 | 0 |
| `app/js/navigation/routes.js` | 1 | 3 | 0 | 0 | 0 |
| `app/js/navigation/sidebar.js` | 0 | 1 | 0 | 2 | 0 |
| `app/js/onboarding/clock-search.js` | 1 | 4 | 0 | 0 | 1 |
| `app/js/onboarding/clock-settings.js` | 4 | 4 | 1 | 2 | 3 |
| `app/js/onboarding/clock-tutorial.js` | 10 | 8 | 3 | 2 | 0 |
| `app/js/onboarding/first-run.js` | 0 | 1 | 0 | 0 | 0 |
| `app/js/onboarding/settings-modal.js` | 1 | 3 | 0 | 0 | 0 |
| `app/js/planner/class-schedule.js` | 16 | 9 | 1 | 2 | 0 |
| `app/js/planner/commitments-form.js` | 0 | 1 | 0 | 0 | 0 |
| `app/js/planner/deadlines.js` | 3 | 1 | 0 | 0 | 0 |
| `app/js/planner/generation-and-views.js` | 20 | 3 | 0 | 0 | 0 |
| `app/js/planner/holidays.js` | 3 | 6 | 0 | 0 | 0 |
| `app/js/planner/pending-and-history.js` | 0 | 1 | 0 | 0 | 0 |
| `app/js/planner/scheduling-core.js` | 10 | 0 | 0 | 0 | 0 |

### Callback and coupling conclusions

- Highest event-binding density remains Focus engine (18), class schedule (9), onboarding tutorial (8), and holidays (6). These are the highest-priority callback-by-callback manual review targets.
- Cross-module integration still relies on deliberate `window.*` exports for auth readiness, account state, planner state, Focus controls, history rendering, and deadline editing. Keep these exports until their callers are migrated; deleting them would break module boundaries.
- Planner mutation flows converge on `saveState()`, which delegates to the debounced account persistence function. The persistence promise is currently not awaited or surfaced by `saveState()`; sync failure visibility/retry remains a required fix.
- Focus and Pomodoro retain independent timer state machines. Their shared break preference does not prevent simultaneous active timers. This remains a product-contract decision and regression target.
- API route handlers are a mix of ESM default exports (`ai.js`, `config.js`) and CommonJS exports (`cron.js`, `reminders.js`, `subscribe.js`). Runtime packaging/interop must be exercised in the actual hosting runtime.
- Regex counts do not include anonymous inline callbacks as named functions, nor prove invocation order, dynamic event delegation, or all indirect references. The full callback dependency walk and visual regression remain open.
