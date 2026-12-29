# Roadmap

## Phone app (expo/)
- [x] Installable Android + iPhone app: Today, Schedule, Alerts, Add shift, phone alert tones (Android tone picker), Arabic/English.
- [x] Week planner: assign a shift to any day, keep custom shifts for reuse, start/end per day, 14-day strip on Today.
- [x] Saved shift times: morning, evening, night, on call, custom, day off, sleeping day and leave, with editable hours, per-punch alert style and reset to default.
- [x] Punch alerts: punch in, mid-shift, punch out and extra time, each as an alarm, a silent notification or off.
- [x] Live punch countdown two minutes before a punch and five minutes of red overdue, with open attendance app, I punched, snooze and stop.
- [x] Wake-up alarms that follow the shift and skip days off, plus custom alarms.
- [x] Everyday reminders: title, note, time, repeat (once, daily, every other day, weekly, monthly), date and ring as alarm.
- [x] Punch history for the last 30 days with all / recorded / not recorded filters.
- [x] Work profile on the phone: name, role, hospital, unit, roster name, staff number, country and work time zone, with an in-app privacy note and erase-my-data.
- [x] Roster import by pasting rows from a spreadsheet: pick your row, review the seven days, change any shift, then save the week to the planner.
- [x] Backup text: every saved item written as one block of text, with a summary of what it holds, and a restore that checks the text before replacing what is on the phone.
- [x] My leave: balances, leave periods and add leave with days counted from the dates, plus before-leave and return-to-work reminders.
- [x] Guest mode + optional Google Sign-In in the Me screen via the existing Supabase Auth setup (`expo/lib/google-auth.ts`, `expo/app/me.tsx`).
- [ ] Show and edit the account's real shifts and reminder rules in the phone app through `src/routes/api/public/` operations, replacing the phone-only shifts.
- [x] Roster photo scan screen (`expo/app/scan-roster.tsx`): capture with camera, pick a photo or PDF, extract shifts through `src/routes/api/public/schedule-*` OR read locally via the on-device OCR adapter (`expo/lib/ocr.ts`), match your row, review/edit each day and save to the planner.
- [ ] Native Google ML Kit (Android) / Apple Vision (iOS) module linked into `registerNativeOcrReader` for offline photo OCR in installed native builds.
- [ ] Excel backup and roster sheets (`.xlsx`) as an import and export format, which needs a spreadsheet module.
- [ ] Team roster: the whole team's week from one photo, with row by row review.
- [x] Second shift on the same day (`extraPlans`), wired through Planner, Add shift, Today, Schedule, AlertsSync, backup and `.ics` export.
- [x] Rest-between-shifts (< 11h / overlap) and leave-conflict checks shown in Planner.
- [ ] Missed-punch follow-ups and end-of-day checks.
- [ ] Home-screen widget and live countdowns, which are native platform features.
- [x] Calendar export (`.ics`) of a planned week or upcoming shifts with `VALARM` punch reminders (`expo/lib/ics.ts`, `expo/lib/export-calendar.ts`).
- [ ] Reminders pushed from the web (web push), which needs Upstash/push server infrastructure.
- [ ] Privacy-respecting usage analytics (not wired in this repo; no PostHog key is configured).
- [ ] Before store submission: in-app account deletion, standalone privacy policy page, store listing.
