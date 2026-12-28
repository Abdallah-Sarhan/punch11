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
