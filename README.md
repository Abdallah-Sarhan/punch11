# Schedule Pal

IMPORTANT CONTEXT — DO NOT SKIP:

This Lovable project is connected to an EXISTING self-managed Supabase project. 

The following tables already exist with Row Level Security (RLS) enabled and 

working policies tested and confirmed:

profiles, work_schedules, schedule_images, shift_templates, 

shift_code_mappings, user_shifts, notification_rules, 

scheduled_notifications, device_tokens, subscriptions, subscription_events.

A storage bucket "schedule-images" also already exists with RLS policies 

for authenticated users to upload/view/delete only their own files under 

a {user_id}/ folder path.

DO NOT create, alter, drop, or modify any of these tables, their columns, 

or their RLS policies. DO NOT create a new storage bucket. Only read the 

existing schema and build the application on top of it.

---

PROJECT GOAL:

Build a production-oriented SaaS Progressive Web App (mobile-first) whose 

purpose is to let employees upload a photo of their work schedule, have it 

analyzed by AI, select their own row in it, review and confirm the detected 

shifts, and receive automatic punch-in/out reminders.

This first build stage covers ONLY: authentication, core navigation, and 

the main dashboard UI. Do NOT implement AI parsing, notifications, or 

Stripe billing yet — those come in later stages.

DESIGN REQUIREMENTS:

- Mobile-first, clean, modern UI

- Full support for both Arabic (RTL) and English (LTR) — add a language 

  toggle in settings, default to Arabic

- Large touch targets, clear visual hierarchy, accessible contrast

- Loading, empty, and error states for every screen

AUTHENTICATION (using Supabase Auth, connected to the existing "profiles" table):

Build these screens and flows:

- Sign Up (email + password) — on success, insert a row into "profiles" 

  with id = auth user id, full_name, timezone (default from browser), 

  preferred_language (default 'ar')

- Login

- Forgot Password / Reset Password

- Email Verification screen (shown after signup until confirmed)

- Protected routes: everything except auth screens requires a logged-in, 

  verified user

- Logout

ONBOARDING (shown once, right after first login):

- Ask for: full name, timezone (auto-detect + manual override), 

  preferred language

- Save these into the existing "profiles" table

- Do not ask about shift types yet — that's a later stage (Shift Templates)

NAVIGATION SHELL:

Bottom tab navigation (mobile) with these sections as placeholders/stubs 

where noted:

1. Home (Dashboard) — build fully, see below

2. My Schedule — placeholder screen with "Coming soon" state

3. Upload — placeholder screen with "Coming soon" state

4. Settings/Profile — build fully, see below

HOME DASHBOARD (build fully, using an empty state since there is no 

shift data yet):

- Greeting with user's name and time of day (Good Morning/Evening/...)

- "Next Shift" card — show an empty state: "No schedule uploaded yet" 

  with a call-to-action button "Upload Schedule" (link to the Upload 

  placeholder for now)

- Quick action button: "Add Shift Manually" (can be a disabled/coming-soon 

  button for this stage)

PROFILE / SETTINGS SCREEN:

- Show and allow editing: full name, timezone, preferred language

- Logout button

- Placeholder sections (visually present, disabled or "coming soon") for: 

  Notification Settings, Shift Templates, Subscription

TECH NOTES:

- Use the existing Supabase connection for all auth and profile data — 

  do not create a separate auth system

- Keep components modular and reusable so later stages (schedule upload, 

  AI parsing, notifications, billing) can be added without rewriting this 

  foundation

- Never expose any Supabase service keys in client-side code

Build only what is described above. Do not attempt to implement upload, 

AI analysis, shift logic, notifications, or payments in this stage.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://punch11.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/67e842aa-5f5b-4562-9c7c-1f9466212e43).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Phone app (`expo/`)

The `expo/` folder is the installable Android and iPhone app. It reads and writes only on the phone — no table, column, storage bucket or RLS policy is created or changed — and it speaks Arabic (RTL) and English.

```sh
cd expo
npm i
npx expo start
```

### Week planner

- Plan any day from the planner: pick a shift, add a second shift on the same day, set that day's start and end, or mark it off, sleeping day or leave.
- Automatic rest-between-shifts (< 11h / overlap) and leave-conflict warnings right inside the planner.
- Export the week or upcoming shifts as a calendar file (`.ics`) with punch reminder alarms (`VALARM`).
- The Today screen shows a 14-day strip so the next working day is always one glance away.
- Custom shifts you create are saved and can be reused on any other day.
- The plan is the single source of truth for everything else in the app: punch alerts, the countdown and wake-up alarms all follow it.

### Saved shift times

- Morning, evening, night, on call, custom, day off, sleeping day and leave come ready to use.
- Each working shift has editable start and end hours, so a 07:00–14:00 morning can become 08:00–15:00 once and stay that way.
- Every punch carries its own alert style: an alarm, a silent notification, or off.
- Any shift can be reset to its default hours and alerts.

### Punch alerts and the countdown

- Four punches per shift: punch in, mid-shift, punch out, and extra time thirty minutes after the end.
- Punch alerts are scheduled ahead of time, so they ring even when the app is closed.
- The countdown opens two minutes before a punch and stays for five minutes of red overdue after it.
- The countdown screen offers opening your attendance app, "I punched", snooze five minutes, and stop. Marking a punch records it in the history.

### Wake-up alarms

- A wake-up alarm follows the shift and skips days off, ringing a chosen number of minutes before the shift starts.
- Custom alarms ring at a time you set, every day.

### Everyday reminders

- Title, optional note, time, and repeat: once, daily, every other day, weekly, or monthly.
- A reminder can ring as an alarm instead of a quiet notification.

### Punch history

- The last 30 days of punches, with all, recorded, and not recorded filters.
- Each punch shows whether it was confirmed or missed.

### Roster import

- Photograph your shift schedule, choose a photo from your library, or pick a PDF to extract shifts through the Shiftly backend API (`src/routes/api/public/schedule-*`), then pick your row, review every day and save the week to the planner (and sync to your account when signed in).
- Paste rows copied from a spreadsheet, read them on the phone, and pick your row; the app preselects the row matching your roster name.
- Review all seven days, change any shift that was read wrong, then save the week to the planner in one step.

### Backup

- The backup screen writes everything the phone saved as one block of text you can keep.
- Pasting that text back restores it, after the app checks it is a Shiftly backup and shows how many days, shifts, reminders and leave periods it holds.

### Work profile and privacy

- Name, role, hospital, unit, roster name, staff number, country, and work time zone, with an option to follow the phone's time zone.
- The profile screen also explains what the app keeps on the phone and what never leaves it, and offers erasing all of the app's data.

### My leave

- Leave balances for annual, saved, and other leave.
- Add a leave period with a date range and a leave type; the number of days is counted from the dates.
- Reminders before the leave starts and before returning to work.

The phone app currently keeps its data on the device. Signing in with the existing account and reading real shifts through `src/routes/api/public/` are tracked in [roadmap.md](roadmap.md).
